import { normalizeSearchText } from '../../../utils/searchText';
import type { WeeklyTable } from '../types/weeklyTable';
import { isWeeklyTableFull } from './reservationAvailability';
export interface WeeklyTableFilters {
  search: string;
  system: string;
  beginnersOnly: boolean;
  seatsOnly: boolean;
}
export function filterWeeklyTables(
  tables: WeeklyTable[],
  filters: WeeklyTableFilters,
): WeeklyTable[] {
  const term = normalizeSearchText(filters.search);
  return tables.filter(
    (table) =>
      (!filters.system || table.system === filters.system) &&
      (!filters.beginnersOnly || table.beginnerFriendly) &&
      (!filters.seatsOnly || !isWeeklyTableFull(table.capacity, table.confirmedCount)) &&
      normalizeSearchText(`${table.title} ${table.system} ${table.gameMasterName}`).includes(term),
  );
}
