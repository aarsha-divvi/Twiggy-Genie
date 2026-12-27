import { CITY_CENTROIDS } from './types.js';

/**
 * Delivery ETA model assumptions (documented in ARCHITECTURE.md & README.md):
 * - Straight-line distance computed via Haversine formula.
 * - Urban road factor = 1.35× straight-line distance (Indian metro road network).
 * - Average delivery rider speed = 22 km/h (~2.73 min/km) + 3 min pickup/handoff buffer.
 * - Total ETA = prep_minutes + travel_minutes (rounded up to whole minutes).
 * - Never claim <= 30 min delivery if calculated total_eta_minutes > 30.
 */
const EARTH_RADIUS_KM = 6371;
const ROAD_TORTUOSITY_FACTOR = 1.35;
const AVG_SPEED_KM_PER_HOUR = 22;
const DISPATCH_HANDOFF_BUFFER_MIN = 3;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function estimateTravelMinutes(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): { distanceKm: number; travelMinutes: number } {
  const straightKm = haversineDistanceKm(fromLat, fromLng, toLat, toLng);
  const roadKm = Math.max(0.4, straightKm * ROAD_TORTUOSITY_FACTOR);
  const rawMinutes = (roadKm / AVG_SPEED_KM_PER_HOUR) * 60 + DISPATCH_HANDOFF_BUFFER_MIN;
  return {
    distanceKm: Math.round(roadKm * 100) / 100,
    travelMinutes: Math.max(5, Math.ceil(rawMinutes)),
  };
}

export function calculateDeliveryEta(params: {
  prepMinutes: number;
  restaurantLat: number;
  restaurantLng: number;
  userLat?: number | null;
  userLng?: number | null;
  city?: string | null;
}): {
  prepMinutes: number;
  travelMinutes: number;
  distanceKm: number;
  totalEtaMinutes: number;
} {
  const centroid = (params.city && CITY_CENTROIDS[params.city]) || CITY_CENTROIDS.Bengaluru;
  const userLat = typeof params.userLat === 'number' ? params.userLat : centroid.lat;
  const userLng = typeof params.userLng === 'number' ? params.userLng : centroid.lng;

  const { distanceKm, travelMinutes } = estimateTravelMinutes(
    params.restaurantLat,
    params.restaurantLng,
    userLat,
    userLng,
  );
  const prepMinutes = Math.max(1, Math.ceil(params.prepMinutes));

  return {
    prepMinutes,
    travelMinutes,
    distanceKm,
    totalEtaMinutes: prepMinutes + travelMinutes,
  };
}
