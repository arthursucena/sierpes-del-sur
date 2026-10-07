import { useCallback, useEffect, useRef, useState } from 'react';

import {
  listWeeklyTableSessionAttendances,
  recordWeeklyTableAttendance,
  removeWeeklyTableAttendance,
} from '../services/weeklyTableAttendanceAdminService';
import {
  createWeeklyTableSession,
  listWeeklyTableSessions,
} from '../services/weeklyTableSessionAdminService';
import type {
  WeeklyTableSession,
  WeeklyTableSessionAttendance,
} from '../types/weeklyTableAttendance';

type AttendanceActionType = 'materialize' | 'record' | 'remove';

interface AttendanceAction {
  type: AttendanceActionType;
  sessionId?: string;
  memberId?: string;
}

interface WeeklyTableAttendanceAdminState {
  sessions: WeeklyTableSession[];
  selectedSessionId: string | null;
  attendances: WeeklyTableSessionAttendance[];
  loadingSessions: boolean;
  loadingAttendances: boolean;
  activeAction: AttendanceAction | null;
  error: string | null;
}

export interface UseWeeklyTableAttendanceAdminResult
  extends WeeklyTableAttendanceAdminState {
  selectSession: (sessionId: string | null) => Promise<boolean>;
  materializeSession: (
    weeklyTableId: string,
    localDate: string,
  ) => Promise<WeeklyTableSession | null>;
  recordAttendance: (memberId: string) => Promise<boolean>;
  removeAttendance: (memberId: string) => Promise<boolean>;
}

export function useWeeklyTableAttendanceAdmin():
  UseWeeklyTableAttendanceAdminResult {
  const [sessions, setSessions] = useState<WeeklyTableSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const [attendances, setAttendances] = useState<
    WeeklyTableSessionAttendance[]
  >([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingAttendances, setLoadingAttendances] = useState(false);
  const [activeAction, setActiveAction] = useState<AttendanceAction | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const actionInFlightRef = useRef(false);
  const selectionRequestRef = useRef(0);

  const loadSessions = useCallback(async (): Promise<WeeklyTableSession[]> => {
    const records = await listWeeklyTableSessions();

    setSessions(records);

    return records;
  }, []);

  const selectSession = useCallback(
    async (sessionId: string | null): Promise<boolean> => {
      const normalizedSessionId = sessionId?.trim() || null;
      const requestId = selectionRequestRef.current + 1;
      selectionRequestRef.current = requestId;

      setSelectedSessionId(normalizedSessionId);
      setAttendances([]);
      setError(null);

      if (!normalizedSessionId) {
        setLoadingAttendances(false);
        return true;
      }

      setLoadingAttendances(true);

      try {
        const records =
          await listWeeklyTableSessionAttendances(normalizedSessionId);

        if (selectionRequestRef.current !== requestId) {
          return false;
        }

        setAttendances(records);
        return true;
      } catch (loadError: unknown) {
        console.error('Error loading weekly table attendances:', loadError);

        if (selectionRequestRef.current === requestId) {
          setAttendances([]);
          setError('No pudimos cargar las asistencias de la sesión.');
        }

        return false;
      } finally {
        if (selectionRequestRef.current === requestId) {
          setLoadingAttendances(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const requestId = selectionRequestRef.current + 1;
    selectionRequestRef.current = requestId;

    async function restoreSessions() {
      try {
        const records = await listWeeklyTableSessions();

        if (!active || selectionRequestRef.current !== requestId) {
          return;
        }

        setSessions(records);
        setError(null);

        if (records.length === 0) {
          setSelectedSessionId(null);
          setAttendances([]);
          return;
        }

        const restoredSession = records[records.length - 1];

        setSelectedSessionId(restoredSession.id);
        setLoadingAttendances(true);

        const attendanceRecords =
          await listWeeklyTableSessionAttendances(restoredSession.id);

        if (!active || selectionRequestRef.current !== requestId) {
          return;
        }

        setAttendances(attendanceRecords);
      } catch (loadError: unknown) {
        console.error(
          'Error restoring weekly table attendance administration:',
          loadError,
        );

        if (active && selectionRequestRef.current === requestId) {
          setError(
            'No pudimos reconstruir las sesiones y asistencias.',
          );
        }
      } finally {
        if (active && selectionRequestRef.current === requestId) {
          setLoadingSessions(false);
          setLoadingAttendances(false);
        }
      }
    }

    void restoreSessions();

    return () => {
      active = false;
    };
  }, []);

  const refreshSelectedAttendances = useCallback(
    async (sessionId: string): Promise<boolean> => {
      const records = await listWeeklyTableSessionAttendances(sessionId);

      if (
        selectedSessionId !== sessionId ||
        selectionRequestRef.current < 1
      ) {
        return false;
      }

      setAttendances(records);
      return true;
    },
    [selectedSessionId],
  );

  const materializeSession = useCallback(
    async (
      weeklyTableId: string,
      localDate: string,
    ): Promise<WeeklyTableSession | null> => {
      if (actionInFlightRef.current) {
        return null;
      }

      actionInFlightRef.current = true;
      setActiveAction({ type: 'materialize' });
      setError(null);

      let result;

      try {
        result = await createWeeklyTableSession(
          weeklyTableId,
          localDate,
        );
      } catch (materializeError: unknown) {
        console.error(
          'Error materializing weekly table session:',
          materializeError,
        );
        setError('No pudimos preparar la sesión de la mesa.');
        actionInFlightRef.current = false;
        setActiveAction(null);
        return null;
      }

      try {
        const records = await loadSessions();
        const authoritativeSession = records.find(
          (session) => session.id === result.session.id,
        );

        if (!authoritativeSession) {
          throw new Error('Materialized session could not be reloaded');
        }

        const selected = await selectSession(authoritativeSession.id);

        if (!selected) {
          setError(
            'La sesión quedó guardada, pero no pudimos actualizar sus asistencias.',
          );
        }

        return authoritativeSession;
      } catch (refreshError: unknown) {
        console.error(
          'Error refreshing materialized weekly table session:',
          refreshError,
        );
        setError(
          'La sesión quedó guardada, pero no pudimos actualizar la vista.',
        );
        return result.session;
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [loadSessions, selectSession],
  );

  const recordAttendance = useCallback(
    async (memberId: string): Promise<boolean> => {
      const sessionId = selectedSessionId;

      if (!sessionId || actionInFlightRef.current) {
        return false;
      }

      actionInFlightRef.current = true;
      setActiveAction({
        type: 'record',
        sessionId,
        memberId,
      });
      setError(null);

      try {
        await recordWeeklyTableAttendance(sessionId, memberId);
      } catch (recordError: unknown) {
        console.error('Error recording weekly table attendance:', recordError);
        setError('No pudimos registrar la asistencia.');
        actionInFlightRef.current = false;
        setActiveAction(null);
        return false;
      }

      try {
        const refreshed = await refreshSelectedAttendances(sessionId);

        if (!refreshed) {
          setError(
            'La asistencia quedó registrada, pero la vista cambió antes de actualizarse.',
          );
        }

        return refreshed;
      } catch (refreshError: unknown) {
        console.error(
          'Error refreshing recorded weekly table attendance:',
          refreshError,
        );
        setError(
          'La asistencia quedó registrada, pero no pudimos actualizar la vista.',
        );
        return false;
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [refreshSelectedAttendances, selectedSessionId],
  );

  const removeAttendance = useCallback(
    async (memberId: string): Promise<boolean> => {
      const sessionId = selectedSessionId;

      if (!sessionId || actionInFlightRef.current) {
        return false;
      }

      actionInFlightRef.current = true;
      setActiveAction({
        type: 'remove',
        sessionId,
        memberId,
      });
      setError(null);

      try {
        await removeWeeklyTableAttendance(sessionId, memberId);
      } catch (removeError: unknown) {
        console.error('Error removing weekly table attendance:', removeError);
        setError('No pudimos corregir la asistencia.');
        actionInFlightRef.current = false;
        setActiveAction(null);
        return false;
      }

      try {
        const refreshed = await refreshSelectedAttendances(sessionId);

        if (!refreshed) {
          setError(
            'La corrección quedó guardada, pero la vista cambió antes de actualizarse.',
          );
        }

        return refreshed;
      } catch (refreshError: unknown) {
        console.error(
          'Error refreshing removed weekly table attendance:',
          refreshError,
        );
        setError(
          'La corrección quedó guardada, pero no pudimos actualizar la vista.',
        );
        return false;
      } finally {
        actionInFlightRef.current = false;
        setActiveAction(null);
      }
    },
    [refreshSelectedAttendances, selectedSessionId],
  );

  return {
    sessions,
    selectedSessionId,
    attendances,
    loadingSessions,
    loadingAttendances,
    activeAction,
    error,
    selectSession,
    materializeSession,
    recordAttendance,
    removeAttendance,
  };
}
