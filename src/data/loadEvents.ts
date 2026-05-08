import eventData from './events.json';
import type { EventItem } from '../types/event';

const ISO_DATE_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const ensureString = (value: unknown, field: string, index: number): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Event index ${index} has invalid ${field}.`);
  }

  return value;
};

const ensureExternalHttpUrl = (value: unknown, field: string, index: number): string => {
  const url = ensureString(value, field, index);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Event index ${index} has invalid ${field}.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Event index ${index} has invalid ${field}.`);
  }

  return parsed.toString();
};

const ensureStartsAt = (value: unknown, index: number): string => {
  const startsAt = ensureString(value, 'startsAt', index);

  if (!ISO_DATE_WITH_TZ.test(startsAt) || Number.isNaN(Date.parse(startsAt))) {
    throw new Error(`Event index ${index} has invalid startsAt.`);
  }

  return startsAt;
};

const validateEvent = (value: unknown, index: number): EventItem => {
  if (!isRecord(value)) {
    throw new Error(`Event index ${index} is not an object.`);
  }

  const eventItem: EventItem = {
    id: ensureString(value.id, 'id', index),
    title: ensureString(value.title, 'title', index),
    city: ensureString(value.city, 'city', index),
    country: ensureString(value.country, 'country', index),
    venue: ensureString(value.venue, 'venue', index),
    startsAt: ensureStartsAt(value.startsAt, index),
  };

  if (value.url !== undefined) {
    eventItem.url = ensureExternalHttpUrl(value.url, 'url', index);
  }

  return eventItem;
};

export const loadEvents = (): EventItem[] => {
  if (!Array.isArray(eventData)) {
    throw new Error('Event seed data must be an array.');
  }

  return eventData.map((entry, index) => validateEvent(entry, index));
};
