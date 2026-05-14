// ─── Haversine Distance ───────────────────────────────────────────────────────

/**
 * يحسب المسافة بالكيلومتر بين نقطتين جغرافيتين
 */
export function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ─── Pricing ──────────────────────────────────────────────────────────────────

const BASE_FARE = 3000;      // دينار ثابت
const PRICE_PER_KM = 1500;  // دينار / كيلومتر

export const VEHICLE_TYPES = {
  economy: {
    id: 'economy',
    label: 'اقتصادي',
    icon: '🚗',
    multiplier: 1.0,
    description: 'سيارة عادية',
    waitTime: '3-5 دقائق',
  },
  comfort: {
    id: 'comfort',
    label: 'مريح',
    icon: '🚙',
    multiplier: 1.5,
    description: 'سيارة فاخرة',
    waitTime: '5-8 دقائق',
  },
  premium: {
    id: 'premium',
    label: 'بريميوم',
    icon: '🏎️',
    multiplier: 2.5,
    description: 'سيارة VIP',
    waitTime: '8-12 دقائق',
  },
};

/**
 * يحسب السعر المقدر بحسب المسافة ونوع السيارة
 * @param {number} distanceKm
 * @param {'economy'|'comfort'|'premium'} vehicleType
 * @returns {{ base: number, final: number, formatted: string }}
 */
export function calculatePrice(distanceKm, vehicleType = 'economy') {
  const base = distanceKm * PRICE_PER_KM + BASE_FARE;
  const multiplier = VEHICLE_TYPES[vehicleType]?.multiplier ?? 1.0;
  const final = Math.round(base * multiplier);

  return {
    base: Math.round(base),
    final,
    formatted: `${final.toLocaleString('ar-IQ')} د.ع`,
  };
}

// ─── Status Helpers ───────────────────────────────────────────────────────────

export const STATUS_LABELS = {
  pending:     { label: 'بانتظار السائق', color: '#f59e0b', icon: '⏳' },
  accepted:    { label: 'تم القبول',       color: '#3b82f6', icon: '✅' },
  in_progress: { label: 'في الطريق',       color: '#8b5cf6', icon: '🚗' },
  completed:   { label: 'مكتملة',          color: '#10b981', icon: '✔️' },
  cancelled:   { label: 'ملغاة',           color: '#ef4444', icon: '✖️' },
};

export function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString('ar-IQ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
