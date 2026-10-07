export type WeeklyTableSessionStatus = 'scheduled' | 'cancelled';

export interface WeeklyTableSession {
  id: string;
  weeklyTableId: string;
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  status: WeeklyTableSessionStatus;
}

export type WeeklyTableAttendanceSource = 'manual' | 'rfid';

export interface WeeklyTableAttendanceSessionSnapshot {
  localDate: string;
  title: string;
  system: string;
  gameMasterName: string;
  startsAt: string;
  timeZone: string;
  locationName?: string;
}

export interface WeeklyTableAttendance {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
  subjectSnapshot: WeeklyTableAttendanceSessionSnapshot;
}

export interface WeeklyTableSessionAttendance {
  sessionId: string;
  weeklyTableId: string;
  memberId: string;
  source: WeeklyTableAttendanceSource;
}
