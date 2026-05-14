const BASE_URL = 'https://nominatim.openstreetmap.org';
const HEADERS = {
  'Accept-Language': 'ar',
  'User-Agent': 'TaxiIraqApp/1.0',
};

let lastRequestTime = 0;

/** تأخير بسيط لضمان عدم تجاوز حد Nominatim (طلب/ثانية) */
async function throttle() {
  const now = Date.now();
  const diff = now - lastRequestTime;
  if (diff < 1100) {
    await new Promise((r) => setTimeout(r, 1100 - diff));
  }
  lastRequestTime = Date.now();
}

/**
 * البحث الأمامي: نص → إحداثيات
 * @param {string} query
 * @returns {Array<{display_name, lat, lon, place_id}>}
 */
export async function searchLocation(query) {
  if (!query || query.trim().length < 2) return [];

  await throttle();

  const params = new URLSearchParams({
    format: 'json',
    q: `${query} العراق`,
    limit: '5',
    countrycodes: 'iq',
    'accept-language': 'ar',
  });

  try {
    const res = await fetch(`${BASE_URL}/search?${params}`, {
      headers: HEADERS,
    });
    if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
    const data = await res.json();

    return data.map((item) => ({
      id: item.place_id,
      name: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch (err) {
    console.error('searchLocation error:', err);
    return [];
  }
}

/**
 * البحث العكسي: إحداثيات → نص
 * @param {number} lat
 * @param {number} lng
 * @returns {string} العنوان
 */
export async function reverseGeocode(lat, lng) {
  await throttle();

  const params = new URLSearchParams({
    format: 'json',
    lat: lat.toString(),
    lon: lng.toString(),
    'accept-language': 'ar',
    zoom: '16',
  });

  try {
    const res = await fetch(`${BASE_URL}/reverse?${params}`, {
      headers: HEADERS,
    });
    if (!res.ok) throw new Error(`Nominatim error: ${res.status}`);
    const data = await res.json();

    if (data.error) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

    // نختصر العنوان: نأخذ أول جزأين فقط
    const parts = data.display_name?.split(',') || [];
    return parts.slice(0, 3).join('،') || data.display_name;
  } catch (err) {
    console.error('reverseGeocode error:', err);
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}
