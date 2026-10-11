import {
  addDoc,
  collection,
  getDocs,
  query,
  where,
  type DocumentData,
  type DocumentSnapshot,
  doc,
  updateDoc,
} from 'firebase/firestore';

import { firestore } from '../../../services/firebase/firestore';
import type { CreateEventInput, Event, EventStatus } from '../types/event';
import { DEFAULT_EVENT_TIME_ZONE } from '../utils/eventDateTime';

function isEventStatus(value: unknown): value is EventStatus {
  return (
    value === 'draft' || value === 'published' || value === 'cancelled' || value === 'completed'
  );
}

function parseEvent(snapshot: DocumentSnapshot<DocumentData>): Event {
  if (!snapshot.exists()) {
    throw new Error('Event document does not exist');
  }

  const data = snapshot.data();

  if (typeof data.title !== 'string') {
    throw new Error(`Invalid event title: ${typeof data.title}`);
  }

  if (typeof data.slug !== 'string') {
    throw new Error(`Invalid event slug: ${typeof data.slug}`);
  }

  if (typeof data.summary !== 'string') {
    throw new Error(`Invalid event summary: ${typeof data.summary}`);
  }

  if (typeof data.startsAt !== 'string') {
    throw new Error(`Invalid event startsAt: ${typeof data.startsAt}`);
  }

  if (typeof data.timeZone !== 'string' || !data.timeZone.trim()) {
    throw new Error(`Invalid event timeZone: ${String(data.timeZone)}`);
  }

  if (!isEventStatus(data.status)) {
    throw new Error(`Invalid event status: ${String(data.status)}`);
  }

  if (typeof data.isFlagship !== 'boolean') {
    throw new Error(`Invalid event isFlagship: ${typeof data.isFlagship}`);
  }

  if (data.description !== undefined && typeof data.description !== 'string') {
    throw new Error(`Invalid event description: ${typeof data.description}`);
  }

  if (data.endsAt !== undefined && typeof data.endsAt !== 'string') {
    throw new Error(`Invalid event endsAt: ${typeof data.endsAt}`);
  }

  if (data.locationName !== undefined && typeof data.locationName !== 'string') {
    throw new Error(`Invalid event locationName: ${typeof data.locationName}`);
  }

  if (data.address !== undefined && typeof data.address !== 'string') {
    throw new Error(`Invalid event address: ${typeof data.address}`);
  }

  if (data.coverImageUrl !== undefined && typeof data.coverImageUrl !== 'string') {
    throw new Error(`Invalid event coverImageUrl: ${typeof data.coverImageUrl}`);
  }

  return {
    id: snapshot.id,
    title: data.title,
    slug: data.slug,
    summary: data.summary,
    startsAt: data.startsAt,
    timeZone: data.timeZone,
    status: data.status,
    isFlagship: data.isFlagship,
    ...(typeof data.description === 'string' ? { description: data.description } : {}),
    ...(typeof data.endsAt === 'string' ? { endsAt: data.endsAt } : {}),
    ...(typeof data.locationName === 'string' ? { locationName: data.locationName } : {}),
    ...(typeof data.address === 'string' ? { address: data.address } : {}),
    ...(typeof data.coverImageUrl === 'string' ? { coverImageUrl: data.coverImageUrl } : {}),
  };
}

function optionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export async function getPublishedEvents(): Promise<Event[]> {
  const reference = query(collection(firestore, 'events'), where('status', '==', 'published'));
  const snapshot = await getDocs(reference);

  return snapshot.docs.map(parseEvent);
}

export async function getEvents(): Promise<Event[]> {
  const snapshot = await getDocs(collection(firestore, 'events'));

  return snapshot.docs.map(parseEvent);
}

export async function createEvent(input: CreateEventInput): Promise<string> {
  const eventData = {
    title: input.title.trim(),
    slug: input.slug.trim().toLowerCase(),
    summary: input.summary.trim(),
    startsAt: input.startsAt,
    timeZone: input.timeZone || DEFAULT_EVENT_TIME_ZONE,
    status: input.status,
    isFlagship: input.isFlagship,
    ...(optionalText(input.description) !== undefined
      ? { description: optionalText(input.description) }
      : {}),
    ...(optionalText(input.endsAt) !== undefined ? { endsAt: optionalText(input.endsAt) } : {}),
    ...(optionalText(input.locationName) !== undefined
      ? { locationName: optionalText(input.locationName) }
      : {}),
    ...(optionalText(input.address) !== undefined ? { address: optionalText(input.address) } : {}),
    ...(optionalText(input.coverImageUrl) !== undefined
      ? { coverImageUrl: optionalText(input.coverImageUrl) }
      : {}),
  };

  const reference = await addDoc(collection(firestore, 'events'), eventData);

  return reference.id;
}


export async function updateEvent(
  eventId: string,
  input: CreateEventInput,
): Promise<void> {
  const eventData = {
    title: input.title.trim(),
    summary: input.summary.trim(),
    startsAt: input.startsAt,
    timeZone: input.timeZone || DEFAULT_EVENT_TIME_ZONE,
    status: input.status,
    isFlagship: input.isFlagship,
    description: optionalText(input.description) ?? '',
    endsAt: optionalText(input.endsAt) ?? '',
    locationName: optionalText(input.locationName) ?? '',
    address: optionalText(input.address) ?? '',
    coverImageUrl: optionalText(input.coverImageUrl) ?? '',
  };

  if (!eventId.trim() || !eventData.title || !eventData.summary || !eventData.startsAt) {
    throw new Error('Invalid event update.');
  }

  await updateDoc(doc(firestore, 'events', eventId), eventData);
}
