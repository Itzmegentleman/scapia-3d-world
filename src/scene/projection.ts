export const CENTER_LAT = 21.5;
export const CENTER_LON = 79.5;
export const COS_CENTER = Math.cos((CENTER_LAT * Math.PI) / 180);
export const MAP_SCALE = 1.15;
export const LAND_HEIGHT = 0.52;

export function latLonToXZ(lat: number, lon: number): [number, number] {
  const x = (lon - CENTER_LON) * COS_CENTER * MAP_SCALE;
  const z = -(lat - CENTER_LAT) * MAP_SCALE;
  return [x, z];
}

export interface GatewayPortal {
  destination: string;
  shortLabel: string;
  direction: string;
  lat: number;
  lon: number;
}

export const GATEWAY_PORTALS: GatewayPortal[] = [
  { destination: 'Dubai', shortLabel: 'Dubai', direction: 'W', lat: 20.6, lon: 61.5 },
  { destination: 'London', shortLabel: 'London', direction: 'NW', lat: 27.6, lon: 65.2 },
  { destination: 'Tokyo', shortLabel: 'Tokyo', direction: 'NE', lat: 28.4, lon: 99.6 },
  { destination: 'Bangkok', shortLabel: 'Bangkok', direction: 'E', lat: 15.8, lon: 96.4 },
  { destination: 'Kuala Lumpur', shortLabel: 'Kuala Lumpur', direction: 'SE', lat: 9.8, lon: 95.8 },
  { destination: 'Singapore', shortLabel: 'Singapore', direction: 'SE', lat: 6.4, lon: 93.4 },
  { destination: 'Bali (Denpasar)', shortLabel: 'Bali', direction: 'SE', lat: 3.4, lon: 98.2 },
  { destination: 'Maldives (Malé)', shortLabel: 'Malé', direction: 'SW', lat: 5.4, lon: 72.4 },
];

const PORTAL_BY_DEST = new Map<string, GatewayPortal>(
  GATEWAY_PORTALS.map((p) => [p.destination, p])
);

export function getDestinationXZ(
  destination: string,
  destLat: number,
  destLon: number
): [number, number] {
  const portal = PORTAL_BY_DEST.get(destination);
  if (portal) {
    return latLonToXZ(portal.lat, portal.lon);
  }
  return latLonToXZ(destLat, destLon);
}
