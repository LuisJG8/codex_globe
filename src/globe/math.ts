import { MathUtils, Vector3 } from 'three';

export const latLngToVector3 = (lat: number, lng: number, radius: number, target: Vector3): Vector3 => {
  const latRad = MathUtils.degToRad(lat);
  const lngRad = MathUtils.degToRad(lng);

  const cosLat = Math.cos(latRad);
  const x = radius * cosLat * Math.cos(lngRad);
  const y = radius * Math.sin(latRad);
  const z = -radius * cosLat * Math.sin(lngRad);

  return target.set(x, y, z);
};

export const easeInOutCubic = (t: number): number => {
  if (t < 0.5) {
    return 4 * t * t * t;
  }

  return 1 - Math.pow(-2 * t + 2, 3) / 2;
};
