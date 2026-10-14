export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type WeeklyTableStatus = 'open' | 'paused';

export interface WeeklyTable {
  id: string;
  title: string;
  system: string;
  gameMasterMemberId?: string;
  gameMasterName: string;
  weekday: IsoWeekday;
  startsAt: string;
  timeZone: string;
  locationName?: string;
  synopsis?: string;
  tone?: string;
  commitment?: string;
  requirements?: string;
  ageGuidance?: string;
  safetyAgreements?: string;
  capacity: number;
  confirmedCount: number;
  beginnerFriendly: boolean;
  status: WeeklyTableStatus;
}

export type CreateWeeklyTableInput = Omit<WeeklyTable, 'id' | 'confirmedCount'>;
