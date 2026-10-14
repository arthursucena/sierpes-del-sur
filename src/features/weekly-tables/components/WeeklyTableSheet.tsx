import { tableDescriptionFields } from '../utils/tableDescription';
import type { ReactNode } from 'react';
import type { WeeklyTable } from '../types/weeklyTable';
import { getAvailableSeats, isWeeklyTableFull } from '../utils/reservationAvailability';
import { formatWeeklyTableSchedule } from '../utils/weeklyTableSchedule';

export function WeeklyTableSheet({
  table: weeklyTable,
  children,
}: {
  table: WeeklyTable;
  children?: ReactNode;
}) {
  const availableSeats = getAvailableSeats(weeklyTable.capacity, weeklyTable.confirmedCount);
  const full = isWeeklyTableFull(weeklyTable.capacity, weeklyTable.confirmedCount);
  return (
    <article className="weekly-card">
      <div className="weekly-card__top">
        <div className="weekly-card__identity">
          <span className="weekly-card__index">SIERPES / MESA SEMANAL</span>

        </div>
        <span className={full ? 'weekly-card__availability is-full' : 'weekly-card__availability'}>
          {full
            ? 'Mesa completa'
            : `${availableSeats} ${availableSeats === 1 ? 'lugar disponible' : 'lugares disponibles'}`}
        </span>
      </div>
      <div className="weekly-card__body">
        <p className="weekly-card__system">{weeklyTable.system}</p>
        <h3 className="weekly-card__title">{weeklyTable.title}</h3>

        <dl className="weekly-card__details">
          <div>
            <dt>Director/a</dt>
            <dd>{weeklyTable.gameMasterName}</dd>
          </div>

          <div>
            <dt>Horario</dt>
            <dd>{formatWeeklyTableSchedule(weeklyTable.weekday, weeklyTable.startsAt)}</dd>
          </div>

          {weeklyTable.locationName && (
            <div>
              <dt>Lugar</dt>
              <dd>{weeklyTable.locationName}</dd>
            </div>
          )}

          <div>
            <dt>Modalidad</dt>
            <dd>Reserva con confirmación</dd>
          </div>

          <div>
            <dt>Principiantes</dt>
            <dd>{weeklyTable.beginnerFriendly ? 'Bienvenidos' : 'Experiencia recomendada'}</dd>
          </div>
        </dl>

        {weeklyTable.synopsis && <p className="weekly-card__synopsis">{weeklyTable.synopsis}</p>}
        {tableDescriptionFields.some(({ key }) => key !== 'synopsis' && weeklyTable[key]) && (
          <details className="weekly-card__experience">
            <summary>Cómo es jugar esta mesa</summary>
            <dl>
              {tableDescriptionFields.filter(({ key }) => key !== 'synopsis' && weeklyTable[key]).map(({ key, label }) => (
                <div key={key}><dt>{label}</dt><dd>{weeklyTable[key]}</dd></div>
              ))}
            </dl>
          </details>
        )}
        {children}
      </div>
    </article>
  );
}
