import { useState, type FormEvent } from 'react';

import type { UseWeeklyTableAdminResult } from '../hooks/useWeeklyTableAdmin';
import type { WeeklyTableAdminUpdate } from '../services/weeklyTableAdminService';
import type { IsoWeekday, WeeklyTable, WeeklyTableStatus } from '../types/weeklyTable';

const weekdays: Array<{
  value: IsoWeekday;
  label: string;
}> = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 7, label: 'Domingo' },
];

function isIsoWeekday(value: number): value is IsoWeekday {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

function isWeeklyTableStatus(value: string): value is WeeklyTableStatus {
  return value === 'open' || value === 'paused';
}

function toUpdate(table: WeeklyTable): WeeklyTableAdminUpdate {
  return {
    title: table.title,
    system: table.system,
    gameMasterName: table.gameMasterName,
    weekday: table.weekday,
    startsAt: table.startsAt,
    timeZone: table.timeZone,
    ...(table.locationName ? { locationName: table.locationName } : {}),
    capacity: table.capacity,
    beginnerFriendly: table.beginnerFriendly,
    status: table.status,
  };
}

interface WeeklyTableEditorProps {
  table: WeeklyTable;
  saving: boolean;
  onSave: (weeklyTableId: string, update: WeeklyTableAdminUpdate) => Promise<WeeklyTable | null>;
}

function WeeklyTableEditor({ table, saving, onSave }: WeeklyTableEditorProps) {
  const [draft, setDraft] = useState<WeeklyTableAdminUpdate>(() => toUpdate(table));
  const [capacityInput, setCapacityInput] = useState(() => String(table.capacity));
  const [saved, setSaved] = useState(false);

  function updateField<K extends keyof WeeklyTableAdminUpdate>(
    field: K,
    value: WeeklyTableAdminUpdate[K],
  ) {
    setDraft((current) => ({
      ...current,
      [field]: value,
    }));
    setSaved(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const capacity = Number(capacityInput);

    if (!Number.isInteger(capacity) || capacity < 1 || capacity < table.confirmedCount) {
      return;
    }

    const savedTable = await onSave(table.id, {
      ...draft,
      capacity,
    });

    if (!savedTable) {
      setSaved(false);
      return;
    }

    setDraft(toUpdate(savedTable));
    setCapacityInput(String(savedTable.capacity));
    setSaved(true);
  }

  return (
    <article>
      <h3>{table.title}</h3>

      <p>
        Ocupación: {table.confirmedCount} / {table.capacity}
      </p>

      <form onSubmit={(event) => void handleSubmit(event)}>
        <label>
          Título
          <input
            required
            value={draft.title}
            onChange={(event) => updateField('title', event.target.value)}
          />
        </label>

        <label>
          Sistema
          <input
            required
            value={draft.system}
            onChange={(event) => updateField('system', event.target.value)}
          />
        </label>

        <label>
          Director/a
          <input
            required
            value={draft.gameMasterName}
            onChange={(event) => updateField('gameMasterName', event.target.value)}
          />
        </label>

        <label>
          Día
          <select
            value={draft.weekday}
            onChange={(event) => {
              const weekday = Number(event.target.value);

              if (isIsoWeekday(weekday)) {
                updateField('weekday', weekday);
              }
            }}
          >
            {weekdays.map((weekday) => (
              <option key={weekday.value} value={weekday.value}>
                {weekday.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Horario
          <input
            required
            type="time"
            value={draft.startsAt}
            onChange={(event) => updateField('startsAt', event.target.value)}
          />
        </label>

        <label>
          Lugar
          <input
            value={draft.locationName ?? ''}
            onChange={(event) => updateField('locationName', event.target.value || undefined)}
          />
        </label>

        <label>
          Capacidad
          <input
            required
            inputMode="numeric"
            min={Math.max(1, table.confirmedCount)}
            step={1}
            type="number"
            value={capacityInput}
            onChange={(event) => {
              setCapacityInput(event.target.value);
              setSaved(false);
            }}
          />
        </label>

        <label>
          Estado
          <select
            value={draft.status}
            onChange={(event) => {
              const status = event.target.value;

              if (isWeeklyTableStatus(status)) {
                updateField('status', status);
              }
            }}
          >
            <option value="open">Abierta</option>
            <option value="paused">Pausada</option>
          </select>
        </label>

        <label>
          <input
            checked={draft.beginnerFriendly}
            type="checkbox"
            onChange={(event) => updateField('beginnerFriendly', event.target.checked)}
          />
          Apta para principiantes
        </label>

        <button disabled={saving} type="submit">
          {saving ? 'Guardando...' : 'Guardar cambios'}
        </button>

        {saved && <p role="status">Cambios guardados.</p>}
      </form>
    </article>
  );
}

interface WeeklyTableAdminSectionProps {
  admin: UseWeeklyTableAdminResult;
}

export function WeeklyTableAdminSection({ admin }: WeeklyTableAdminSectionProps) {
  const { weeklyTables, loading, savingTableId, error, saveWeeklyTable } = admin;

  return (
    <section aria-labelledby="weekly-table-admin-heading">
      <h2 id="weekly-table-admin-heading">Mesas semanales</h2>
      <p>Administrá la información publicada y la capacidad de cada mesa.</p>

      {loading && <p>Cargando mesas...</p>}

      {!loading && error && <p className="form-error">{error}</p>}

      {!loading && !error && weeklyTables.length === 0 && (
        <p>No hay mesas semanales registradas.</p>
      )}

      {!loading &&
        weeklyTables.map((table) => (
          <WeeklyTableEditor
            key={table.id}
            table={table}
            saving={savingTableId !== null}
            onSave={saveWeeklyTable}
          />
        ))}
    </section>
  );
}
