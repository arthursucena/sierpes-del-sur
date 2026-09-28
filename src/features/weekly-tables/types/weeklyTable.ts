export type WeeklyTableStatus = 'open' | 'full' | 'paused';

export interface WeeklyTable {
  id: string;
  title: string;
  system: string;
  gameMasterMemberId?: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  capacity: number;
  beginnerFriendly: boolean;
  status: WeeklyTableStatus;
}

export type CreateWeeklyTableInput = Omit<WeeklyTable, 'id'>;
