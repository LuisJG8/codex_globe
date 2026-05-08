import type { EventItem } from '../types/event';

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();

export const getUpcomingEventsForArea = (
  events: EventItem[],
  city: string,
  country: string,
  now: Date = new Date(),
): EventItem[] => {
  const nowMs = now.getTime();
  const cityKey = normalize(city);
  const countryKey = normalize(country);

  return events
    .filter((eventItem) => {
      const isAreaMatch =
        normalize(eventItem.city) === cityKey && normalize(eventItem.country) === countryKey;

      if (!isAreaMatch) {
        return false;
      }

      return Date.parse(eventItem.startsAt) >= nowMs;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
};
