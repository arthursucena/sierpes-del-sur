import { describe, expect, it } from 'vitest';
import { filterWeeklyTables } from '../src/features/weekly-tables/utils/filterWeeklyTables';
import type { WeeklyTable } from '../src/features/weekly-tables/types/weeklyTable';
const base: WeeklyTable = {
  id: 'open',
  title: 'El bosque',
  system: 'Dungeons & Dragons',
  gameMasterName: 'José',
  weekday: 5,
  startsAt: '19:00',
  timeZone: 'America/Argentina/Cordoba',
  capacity: 5,
  confirmedCount: 4,
  beginnerFriendly: true,
  status: 'open',
};
const tables = [
  base,
  { ...base, id: 'full', confirmedCount: 5, beginnerFriendly: false, system: 'Call of Cthulhu' },
];
const filters = { search: '', system: '', beginnersOnly: false, seatsOnly: false };
describe('table discovery', () => {
  it('matches accented names without requiring accents', () => {
    expect(filterWeeklyTables(tables, { ...filters, search: ' JOSE ' })).toHaveLength(2);
  });
  it('combines system, beginner and available-seat filters', () => {
    expect(
      filterWeeklyTables(tables, {
        ...filters,
        system: 'Dungeons & Dragons',
        beginnersOnly: true,
        seatsOnly: true,
      }).map((t) => t.id),
    ).toEqual(['open']);
  });
  it('keeps full tables discoverable until the user asks for available seats', () => {
    expect(filterWeeklyTables(tables, filters)).toHaveLength(2);
    expect(filterWeeklyTables(tables, { ...filters, seatsOnly: true })).toHaveLength(1);
  });
  it('returns an empty result for an incompatible combination without modifying the source', () => {
    expect(
      filterWeeklyTables(tables, { ...filters, system: 'Call of Cthulhu', beginnersOnly: true }),
    ).toEqual([]);
    expect(tables[1].confirmedCount).toBe(5);
  });
});
