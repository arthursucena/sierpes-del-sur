import { useState, type FormEvent } from 'react';

import type { UseWeeklyTableAdminResult } from '../hooks/useWeeklyTableAdmin';
import type { WeeklyTableAdminUpdate } from '../services/weeklyTableAdminService';
import type {
  CreateWeeklyTableInput,
  IsoWeekday,
  WeeklyTable,
  WeeklyTableStatus,
} from '../types/weeklyTable';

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

interface WeeklyTableCreateFormProps {
  creating: boolean;
  onCreate: (
    input: CreateWeeklyTableInput,
  ) => Promise<WeeklyTable | null>;
}

function WeeklyTableCreateForm({
  creating,
  onCreate,
}: WeeklyTableCreateFormProps) {
  const [title, setTitle] = useState('');
  const [system, setSystem] = useState('');
  const [gameMasterName, setGameMasterName] = useState('');
  const [weekday, setWeekday] = useState<IsoWeekday>(1);
  const [startsAt, setStartsAt] = useState('20:00');
  const [locationName, setLocationName] = useState('');
  const [capacityInput, setCapacityInput] = useState('6');
  const [beginnerFriendly, setBeginnerFriendly] = useState(false);
  const [status, setStatus] = useState<WeeklyTableStatus>('open');
  const [created, setCreated] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const capacity = Number(capacityInput);

    if (!Number.isInteger(capacity) || capacity < 1) {
      return;
    }

    setCreated(false);

    const createdTable = await onCreate({
      title,
      system,
      gameMasterName,
      weekday,
      startsAt,
      timeZone: 'America/Argentina/Cordoba',
      ...(locationName.trim()
        ? { locationName: locationName.trim() }
        : {}),
      capacity,
      beginnerFriendly,
      status,
    });

    if (!createdTable) {
      return;
    }

    setTitle('');
    setSystem('');
    setGameMasterName('');
    setWeekday(1);
    setStartsAt('20:00');
    setLocationName('');
    setCapacityInput('6');
    setBeginnerFriendly(false);
    setStatus('open');
    setCreated(true);
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)}>
      <label>
        Título
        <input
          required
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Sistema
        <input
          required
          value={system}
          onChange={(event) => {
            setSystem(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Director/a
        <input
          required
          value={gameMasterName}
          onChange={(event) => {
            setGameMasterName(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Día
        <select
          value={weekday}
          onChange={(event) => {
            const value = Number(event.target.value);

            if (isIsoWeekday(value)) {
              setWeekday(value);
              setCreated(false);
            }
          }}
        >
          {weekdays.map((day) => (
            <option key={day.value} value={day.value}>
              {day.label}
            </option>
          ))}
        </select>
      </label>

      <label>
        Horario
        <input
          required
          type="time"
          value={startsAt}
          onChange={(event) => {
            setStartsAt(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Lugar
        <input
          value={locationName}
          onChange={(event) => {
            setLocationName(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Capacidad
        <input
          required
          inputMode="numeric"
          min={1}
          step={1}
          type="number"
          value={capacityInput}
          onChange={(event) => {
            setCapacityInput(event.target.value);
            setCreated(false);
          }}
        />
      </label>

      <label>
        Estado
        <select
          value={status}
          onChange={(event) => {
            const value = event.target.value;

            if (isWeeklyTableStatus(value)) {
              setStatus(value);
              setCreated(false);
            }
          }}
        >
          <option value="open">Abierta</option>
          <option value="paused">Pausada</option>
        </select>
      </label>

      <label>
        <input
          checked={beginnerFriendly}
          type="checkbox"
          onChange={(event) => {
            setBeginnerFriendly(event.target.checked);
            setCreated(false);
          }}
        />
        Apta para principiantes
      </label>

      <button disabled={creating} type="submit">
        {creating ? 'Creando...' : 'Crear mesa semanal'}
      </button>

      {created && (
        <p role="status">Mesa semanal creada correctamente.</p>
      )}
    </form>
  );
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
  const {
    weeklyTables,
    loading,
    creating,
    savingTableId,
    error,
    createTable,
    saveWeeklyTable,
  } = admin;

  return (
    <section aria-labelledby="weekly-table-admin-heading">
      <h2 id="weekly-table-admin-heading">Mesas semanales</h2>
      <p>Administrá la información publicada y la capacidad de cada mesa.</p>

      <h3>Nueva mesa semanal</h3>
      <WeeklyTableCreateForm
        creating={creating}
        onCreate={createTable}
      />

      <h3>Mesas registradas</h3>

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
