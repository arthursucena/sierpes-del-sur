export type WeeklyTableStatus = 'open' | 'paused';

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
  confirmedCount: number;
  beginnerFriendly: boolean;
  status: WeeklyTableStatus;
}

export type CreateWeeklyTableInput = Omit<WeeklyTable, 'id' | 'confirmedCount'>;
