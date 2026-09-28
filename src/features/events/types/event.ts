export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export interface Event {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description?: string;
  startsAt: string;
  endsAt?: string;
  timeZone: string;
  locationName?: string;
  address?: string;
  coverImageUrl?: string;
  status: EventStatus;
  isFlagship: boolean;
}

export type CreateEventInput = Omit<Event, 'id'>;
