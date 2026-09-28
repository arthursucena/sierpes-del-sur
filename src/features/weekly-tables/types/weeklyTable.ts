export type WeeklyTableStatus = 'open' | 'full' | 'paused';

export interface WeeklyTable {
  id: string;
  title: string;
  system: string;
  gameMasterMemberId?: string;
  gameMasterName: string;
  weekday: number;
  startsAt: string;
  locationName?: string;
  capacity?: number;
  availableSeats?: number;
  beginnerFriendly: boolean;
  status: WeeklyTableStatus;
}
