import type { WeeklyTable } from '../types/weeklyTable';

export const tableDescriptionFields = [
  {
    key: 'synopsis',
    label: 'La aventura',
    limit: 1200,
    hint: 'Premisa de la historia, sin spoilers.',
  },
  {
    key: 'tone',
    label: 'Tono de la mesa',
    limit: 300,
    hint: 'Por ejemplo: investigación, terror o interpretación.',
  },
  {
    key: 'commitment',
    label: 'Duración y compromiso',
    limit: 500,
    hint: 'Sesión avulsa o campaña; duración de cada sesión y frecuencia.',
  },
  {
    key: 'requirements',
    label: 'Qué necesitás para jugar',
    limit: 600,
    hint: 'Reglas, personaje y materiales necesarios.',
  },
  {
    key: 'ageGuidance',
    label: 'Edad recomendada',
    limit: 200,
    hint: 'Indicar únicamente la condición confirmada por el club.',
  },
  {
    key: 'safetyAgreements',
    label: 'Temas y acuerdos de convivencia',
    limit: 1000,
    hint: 'Temas sensibles, límites y herramientas acordadas para esta mesa.',
  },
] as const;

export type TableDescription = Pick<WeeklyTable, (typeof tableDescriptionFields)[number]['key']>;

export function normalizeTableDescription(value: TableDescription): TableDescription {
  return Object.fromEntries(
    tableDescriptionFields.map(({ key, limit }) => {
      const text = value[key] ?? '';
      if (typeof text !== 'string' || text.trim().length > limit) {
        throw new Error(`Invalid table description: ${key}`);
      }
      return [key, text.trim()];
    }),
  );
}
