import ambassadorData from './ambassadors.json';
import type { Ambassador, AmbassadorLink } from '../types/ambassador';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const ensureString = (value: unknown, field: string, index: number): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Ambassador index ${index} has invalid ${field}.`);
  }

  return value;
};

const ensureExternalHttpUrl = (value: unknown, field: string, index: number): string => {
  const url = ensureString(value, field, index);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Ambassador index ${index} has invalid ${field}.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Ambassador index ${index} has invalid ${field}.`);
  }

  return parsed.toString();
};

const ensureNumber = (value: unknown, field: string, index: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Ambassador index ${index} has invalid ${field}.`);
  }

  return value;
};

const ensureLinks = (value: unknown, index: number): AmbassadorLink[] | undefined => {
  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value)) {
    throw new Error(`Ambassador index ${index} has invalid links.`);
  }

  return value.map((link, linkIndex) => {
    if (!isRecord(link)) {
      throw new Error(`Ambassador index ${index} link ${linkIndex} is invalid.`);
    }

    return {
      label: ensureString(link.label, `links[${linkIndex}].label`, index),
      url: ensureExternalHttpUrl(link.url, `links[${linkIndex}].url`, index),
    };
  });
};

const validateAmbassador = (value: unknown, index: number): Ambassador => {
  if (!isRecord(value)) {
    throw new Error(`Ambassador index ${index} is not an object.`);
  }

  const lat = ensureNumber(value.lat, 'lat', index);
  const lng = ensureNumber(value.lng, 'lng', index);

  if (lat < -90 || lat > 90) {
    throw new Error(`Ambassador index ${index} has lat outside -90..90.`);
  }

  if (lng < -180 || lng > 180) {
    throw new Error(`Ambassador index ${index} has lng outside -180..180.`);
  }

  const avatar = value.avatar;
  if (avatar !== undefined && typeof avatar !== 'string') {
    throw new Error(`Ambassador index ${index} has invalid avatar.`);
  }
  const links = ensureLinks(value.links, index);

  const ambassador: Ambassador = {
    id: ensureString(value.id, 'id', index),
    name: ensureString(value.name, 'name', index),
    country: ensureString(value.country, 'country', index),
    city: ensureString(value.city, 'city', index),
    role: ensureString(value.role, 'role', index),
    bio: ensureString(value.bio, 'bio', index),
    lat,
    lng,
  };

  if (links !== undefined) {
    ambassador.links = links;
  }

  if (avatar !== undefined) {
    ambassador.avatar = avatar;
  }

  return ambassador;
};

export const loadAmbassadors = (): Ambassador[] => {
  if (!Array.isArray(ambassadorData)) {
    throw new Error('Ambassador seed data must be an array.');
  }

  return ambassadorData.map((entry, index) => validateAmbassador(entry, index));
};
