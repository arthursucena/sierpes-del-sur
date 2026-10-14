import { describe, expect, it } from 'vitest';
import { normalizeTableDescription } from '../src/features/weekly-tables/utils/tableDescription';
import { validateTableDescription } from '../functions/src/weeklyTables/updateWeeklyTable';

describe('public table descriptions', () => {
  it('normalizes text and preserves explicit clearing', () => {
    expect(normalizeTableDescription({ synopsis: ' Una investigación. ', tone: '' }))
      .toMatchObject({ synopsis: 'Una investigación.', tone: '' });
    expect(validateTableDescription({ synopsis: ' Historia ', tone: '' }))
      .toEqual({ synopsis: 'Historia', tone: '' });
  });
  it('supports existing tables without descriptions', () => {
    expect(validateTableDescription({ title: 'Una mesa' })).toEqual({});
    expect(normalizeTableDescription({}).synopsis).toBe('');
  });
  it('rejects oversized and malformed fields on both sides', () => {
    expect(() => normalizeTableDescription({ synopsis: 'a'.repeat(1201) })).toThrow();
    expect(() => validateTableDescription({ synopsis: 'a'.repeat(1201) })).toThrow();
    expect(() => validateTableDescription({ requirements: ['reglas'] })).toThrow();
    expect(() => validateTableDescription({ safetyAgreements: null })).toThrow();
  });
});
