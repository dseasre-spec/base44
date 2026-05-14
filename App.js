/**
 * تكسي العراق - App.js
 * Expo Snack compatible — كل شيء في ملف واحد
 *
 * الحزم المطلوبة (أضفها في Snack أو package.json):
 *   react-native-maps
 *   expo-location
 *   @supabase/supabase-js  ← اختياري، نستخدم fetch مباشرة هنا
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, Alert, ActivityIndicator, Animated,
  Dimensions, ScrollView, KeyboardAvoidingView,
  Platform, StatusBar, RefreshControl,
} from 'react-native';
import MapView, { Marker, Polyline, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';

// ─────────────────────────────────────────────────────────────────────────────
// ⚙️  SUPABASE CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const SUPABASE_URL  = 'https://ubbtouwgccbqowddlgft.supabase.co';
const SUPABASE_KEY  = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InViYnRvdXdnY2NicW93ZGRsZ2Z0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2MTE2MTUsImV4cCI6MjA5NDE4NzYxNX0.AsA9r_7Lg9UaO48Ln9SlmGkvAQYY5tOi7lATFfcEUpg';
const HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SUPABASE_KEY,
  'Authorization': `Bearer ${SUPABASE_KEY}`,
  'Prefer': 'return=representation',
};

// ─────────────────────────────────────────────────────────────────────────────
// 🎨  THEME
// ─────────────────────────────────────────────────────────────────────────────
const C = {
  bg:          '#0f172a',
  surface:     '#1e293b',
  surfaceLight:'#334155',
  border:      '#475569',
  primary:     '#f59e0b',
  primaryDark: '#d97706',
  primaryLight:'#fcd34d',
  text:        '#f8fafc',
  textSec:     '#94a3b8',
  textMuted:   '#64748b',
  success:     '#10b981',
  error:       '#ef4444',
  info:        '#3b82f6',
  pickup:      '#22c55e',
  dropoff:     '#ef4444',
};

// ─────────────────────────────────────────────────────────────────────────────
// 📐  UTILS
// ─────────────────────────────────────────────────────────────────────────────
const BAGHDAD = { latitude: 33.3152, longitude: 44.3661, latitudeDelta: 0.05, longitudeDelta: 0.05 };
const { height: SH } = Dimensions.get('window');

function calcDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const VEHICLES = {
  economy: { label: 'اقتصادي', icon: '🚗', multiplier: 1.0, wait: '3-5 د' },
  comfort: { label: 'مريح',    icon: '🚙', multiplier: 1.5, wait: '5-8 د' },
  premium: { label: 'بريميوم', icon: '🏎️', multiplier: 2.5, wait: '8-12 د' },
};

function calcPrice(km, type = 'economy') {
  const base  = km * 1500 + 3000;
  const final = Math.round(base * (VEHICLES[type]?.multiplier ?? 1));
  return { final, formatted: `${final.toLocaleString('ar-IQ')} د.ع` };
}

const STATUS = {
  pending:     { label: 'انتظار',  color: '#f59e0b', icon: '⏳' },
  accepted:    { label: 'مقبولة',  color: '#3b82f6', icon: '✅' },
  in_progress: { label: 'جارية',   color: '#8b5cf6', icon: '🚗' },
  completed:   { label: 'مكتملة',  color: '#10b981', icon: '✔️' },
  cancelled:   { label: 'ملغاة',   color: '#ef4444', icon: '✖️' },
};

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('ar-IQ', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

// ─────────────────────────────────────────────────────────────────────────────
// 🌐  SUPABASE HELPERS (fetch مباشرة)
// ─────────────────────────────────────────────────────────────────────────────
async function dbCreateTrip(trip) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/trips`, {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify(trip),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'فشل إنشاء الرحلة');
  return Array.isArray(data) ? data[0] : data;
}

async function dbFetchTrips(limit = 30) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/trips?select=*&order=created_at.desc&limit=${limit}`,
    { headers: HEADERS }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'فشل جلب الرحلات');
  return data;
}

async function dbUpdateStatus(id, status) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/trips?id=eq.${id}`,
    {
      method: 'PATCH',
      headers: HEADERS,
      body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
    }
  );
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.message || 'فشل تحديث الحالة');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 🗺️  NOMINATIM
// ─────────────────────────────────────────────────────────────────────────────
let lastCall = 0;
async function waitThrottle() {
  const gap = Date.now() - lastCall;
  if (gap < 1100) await new Promise(r => setTimeout(r, 1100 - gap));
  lastCall = Date.now();
}

async function searchLocation(q) {
  if (!q || q.length < 2) return [];
  await waitThrottle();
  try {
    const p = new URLSearchParams({ format: 'json', q: `${q} العراق`, limit: '5', countrycodes: 'iq', 'accept-language': 'ar' });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${p}`, {
      headers: { 'User-Agent': 'TaxiIraqApp/1.0' },
    });
    const data = await res.json();
    return data.map(i => ({ id: i.place_id, name: i.display_name, lat: +i.lat, lng: +i.lon }));
  } catch { return []; }
}

async function reverseGeocode(lat, lng) {
  await waitThrottle();
  try {
    const p = new URLSearchParams({ format: 'json', lat, lon: lng, 'accept-language': 'ar', zoom: '16' });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${p}`, {
      headers: { 'User-Agent': 'TaxiIraqApp/1.0' },
    });
    const data = await res.json();
    if (data.error) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    return (data.display_name?.split(',').slice(0, 3).join('،')) || data.display_name;
  } catch { return `${lat.toFixed(4)}, ${lng.toFixed(4)}`; }
}

// ─────────────────────────────────────────────────────────────────────────────
// 🔍  LocationInput Component
// ─────────────────────────────────────────────────────────────────────────────
function LocationInput({ label, color, value, onSelect, placeholder }) {
  const [query, setQuery]       = useState(value || '');
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [open, setOpen]         = useState(false);

  useEffect(() => { setQuery(value || ''); }, [value]);

  const doSearch = useCallback(debounce(async (q) => {
    if (q.length < 2) { setResults([]); return; }
    setLoading(true);
    const r = await searchLocation(q);
    setResults(r); setLoading(false); setOpen(true);
  }, 500), []);

  function onChange(t) { setQuery(t); doSearch(t); }

  function pick(item) {
    setQuery(item.name.split('،')[0]);
    setResults([]); setOpen(false);
    onSelect(item);
  }

  function clear() { setQuery(''); setResults([]); setOpen(false); onSelect(null); }

  return (
    <View style={{ zIndex: 10 }}>
      {/* label */}
      <View style={s.row}>
        <View style={[s.dot, { backgroundColor: color }]} />
        <Text style={s.inputLabel}>{label}</Text>
      </View>
      {/* input */}
      <View style={s.inputBox}>
        <TextInput
          style={s.input} value={query} onChangeText={onChange}
          placeholder={placeholder} placeholderTextColor={C.textMuted}
          returnKeyType="search" textAlign="right"
        />
        {loading
          ? <ActivityIndicator size="small" color={C.primary} style={{ marginRight: 8 }} />
          : query.length > 0
            ? <TouchableOpacity onPress={clear} style={{ padding: 8 }}>
                <Text style={{ color: C.textMuted }}>✕</Text>
              </TouchableOpacity>
            : null
        }
      </View>
      {/* dropdown */}
      {open && results.length > 0 && (
        <View style={s.dropdown}>
          {results.map((item, idx) => (
            <React.Fragment key={item.id}>
              <TouchableOpacity style={s.resultRow} onPress={() => pick(item)}>
                <Text style={{ fontSize: 14 }}>📍</Text>
                <Text style={s.resultText} numberOfLines={2}>{item.name}</Text>
              </TouchableOpacity>
              {idx < results.length - 1 && <View style={s.sep} />}
            </React.Fragment>
          ))}
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 🚗  VehicleSelector Component
// ─────────────────────────────────────────────────────────────────────────────
function VehicleSelector({ selected, onSelect, km }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingVertical: 4 }}>
      {Object.entries(VEHICLES).map(([id, v]) => {
        const active = selected === id;
        const price  = km ? calcPrice(km, id) : null;
        return (
          <TouchableOpacity key={id} onPress={() => onSelect(id)}
            style={[s.vCard, active && s.vCardActive]} activeOpacity={0.8}>
            <Text style={{ fontSize: 26 }}>{v.icon}</Text>
            <Text style={[s.vLabel, active && { color: C.primary }]}>{v.label}</Text>
            {price && <Text style={[s.vPrice, active && { color: C.primaryLight }]}>{price.formatted}</Text>}
            <Text style={s.vWait}>{v.wait}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 🃏  TripCard Component
// ─────────────────────────────────────────────────────────────────────────────
function TripCard({ trip, onCancel }) {
  const st = STATUS[trip.status] || STATUS.pending;
  const v  = VEHICLES[trip.vehicle_type] || VEHICLES.economy;
  return (
    <View style={s.card}>
      {/* header */}
      <View style={[s.row, { justifyContent: 'space-between', marginBottom: 12 }]}>
        <View style={[s.badge, { backgroundColor: st.color + '22' }]}>
          <Text style={{ fontSize: 13 }}>{st.icon}</Text>
          <Text style={[s.badgeTxt, { color: st.color }]}>{st.label}</Text>
        </View>
        <Text style={{ color: C.textMuted, fontSize: 11 }}>{fmtDate(trip.created_at)}</Text>
      </View>
      {/* route */}
      <View style={{ marginBottom: 12, gap: 4 }}>
        <View style={s.row}>
          <Text style={{ fontSize: 11 }}>🟢</Text>
          <Text style={s.routeTxt} numberOfLines={1}>{trip.pickup_address}</Text>
        </View>
        <View style={{ width: 1.5, height: 12, backgroundColor: C.border, marginLeft: 4 }} />
        <View style={s.row}>
          <Text style={{ fontSize: 11 }}>🔴</Text>
          <Text style={s.routeTxt} numberOfLines={1}>{trip.dropoff_address}</Text>
        </View>
      </View>
      {/* footer */}
      <View style={[s.row, { justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10 }]}>
        <View>
          <Text style={{ color: C.textSec, fontSize: 13, fontWeight: '600' }}>{v.icon} {v.label}</Text>
          {trip.distance_km && <Text style={{ color: C.textMuted, fontSize: 11 }}>{(+trip.distance_km).toFixed(1)} كم</Text>}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={{ color: C.primary, fontSize: 17, fontWeight: '800' }}>
            {(trip.estimated_price || 0).toLocaleString('ar-IQ')} د.ع
          </Text>
          {trip.status === 'pending' && (
            <TouchableOpacity onPress={() => onCancel(trip.id)}
              style={{ backgroundColor: C.error + '22', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: C.error + '44' }}>
              <Text style={{ color: C.error, fontSize: 13, fontWeight: '700' }}>إلغاء</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 🗺️  HomeScreen
// ─────────────────────────────────────────────────────────────────────────────
function HomeScreen() {
  const mapRef = useRef(null);
  const [pickup,   setPickup]   = useState(null);
  const [dropoff,  setDropoff]  = useState(null);
  const [vehicle,  setVehicle]  = useState('economy');
  const [selecting, setSelecting] = useState(null); // 'pickup' | 'dropoff'
  const [booking,  setBooking]  = useState(false);
  const [distance, setDistance] = useState(null);

  const PANEL_MIN = 230;
  const PANEL_MAX = SH * 0.66;
  const panelH    = useRef(new Animated.Value(PANEL_MIN)).current;
  const [open, setOpen] = useState(false);

  function togglePanel(toOpen) {
    Animated.spring(panelH, {
      toValue: toOpen ? PANEL_MAX : PANEL_MIN,
      useNativeDriver: false, tension: 60, friction: 10,
    }).start();
    setOpen(toOpen);
  }

  // موقع المستخدم عند الفتح
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = loc.coords;
      const region = { latitude, longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 };
      mapRef.current?.animateToRegion(region, 800);
      const addr = await reverseGeocode(latitude, longitude);
      setPickup({ lat: latitude, lng: longitude, name: addr });
    })();
  }, []);

  // حساب المسافة
  useEffect(() => {
    if (pickup && dropoff) {
      setDistance(calcDistance(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng));
    } else {
      setDistance(null);
    }
  }, [pickup, dropoff]);

  // fit الخريطة
  useEffect(() => {
    if (pickup && dropoff && mapRef.current) {
      mapRef.current.fitToCoordinates(
        [{ latitude: pickup.lat,  longitude: pickup.lng  },
         { latitude: dropoff.lat, longitude: dropoff.lng }],
        { edgePadding: { top: 80, right: 60, bottom: PANEL_MIN + 40, left: 60 }, animated: true }
      );
    }
  }, [pickup, dropoff]);

  async function onMapPress(e) {
    if (!selecting) return;
    const { latitude, longitude } = e.nativeEvent.coordinate;
    const addr = await reverseGeocode(latitude, longitude);
    const pt   = { lat: latitude, lng: longitude, name: addr };
    if (selecting === 'pickup')  setPickup(pt);
    else                         setDropoff(pt);
    setSelecting(null);
  }

  async function book() {
    if (!pickup || !dropoff) return Alert.alert('تنبيه', 'حدد نقطة الانطلاق والوجهة أولاً');
    const price = calcPrice(distance, vehicle);
    setBooking(true);
    try {
      const trip = await dbCreateTrip({
        pickup_address:  pickup.name,
        pickup_lat:      pickup.lat,
        pickup_lng:      pickup.lng,
        dropoff_address: dropoff.name,
        dropoff_lat:     dropoff.lat,
        dropoff_lng:     dropoff.lng,
        status:          'pending',
        estimated_price: price.final,
        distance_km:     +distance.toFixed(2),
        vehicle_type:    vehicle,
      });
      Alert.alert('✅ تم الحجز!',
        `السعر: ${price.formatted}\nالمسافة: ${distance.toFixed(1)} كم`,
        [{ text: 'حسناً', onPress: () => { setPickup(null); setDropoff(null); setDistance(null); } }]
      );
    } catch (err) {
      Alert.alert('خطأ', err.message);
    } finally {
      setBooking(false);
    }
  }

  const price = distance ? calcPrice(distance, vehicle) : null;

  return (
    <View style={{ flex: 1 }}>
      {/* ── خريطة ── */}
      <MapView ref={mapRef} style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT} initialRegion={BAGHDAD}
        onPress={onMapPress} showsUserLocation mapType="none">
        <UrlTile urlTemplate="https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"
          maximumZ={19} flipY={false} />
        {pickup  && <Marker coordinate={{ latitude: pickup.lat,  longitude: pickup.lng  }} pinColor={C.pickup}  title="الانطلاق" />}
        {dropoff && <Marker coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }} pinColor={C.dropoff} title="الوجهة" />}
        {pickup && dropoff && (
          <Polyline
            coordinates={[{ latitude: pickup.lat, longitude: pickup.lng },
                          { latitude: dropoff.lat, longitude: dropoff.lng }]}
            strokeColor={C.primary} strokeWidth={3} lineDashPattern={[8, 4]} />
        )}
      </MapView>

      {/* ── شريط التحديد ── */}
      {selecting && (
        <View style={s.selectBanner}>
          <Text style={{ color: C.bg, fontWeight: '700', flex: 1, fontSize: 13 }}>
            {selecting === 'pickup' ? '📍 انقر لاختيار نقطة الانطلاق' : '🏁 انقر لاختيار الوجهة'}
          </Text>
          <TouchableOpacity onPress={() => setSelecting(null)}
            style={{ backgroundColor: '#00000030', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
            <Text style={{ color: C.bg, fontWeight: '700', fontSize: 13 }}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── زر موقعي ── */}
      <TouchableOpacity
        style={[s.myLocBtn, { bottom: PANEL_MIN + 16 }]}
        onPress={async () => {
          const loc = await Location.getCurrentPositionAsync({});
          mapRef.current?.animateToRegion({
            latitude: loc.coords.latitude, longitude: loc.coords.longitude,
            latitudeDelta: 0.02, longitudeDelta: 0.02,
          }, 600);
        }}>
        <Text style={{ fontSize: 20 }}>📍</Text>
      </TouchableOpacity>

      {/* ── البانل ── */}
      <Animated.View style={[s.panel, { height: panelH }]}>
        {/* Handle */}
        <TouchableOpacity style={s.handleArea} onPress={() => togglePanel(!open)} activeOpacity={0.8}>
          <View style={s.handle} />
          <Text style={s.panelTitle}>🚖 احجز رحلتك</Text>
        </TouchableOpacity>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.panelBody} showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">

            {/* الانطلاق */}
            <View style={{ zIndex: 20 }}>
              <LocationInput label="نقطة الانطلاق" color={C.pickup}
                value={pickup?.name} placeholder="ابحث أو انقر الخريطة..."
                onSelect={p => p ? setPickup(p) : setPickup(null)} />
              <TouchableOpacity onPress={() => { setSelecting('pickup'); togglePanel(false); }}
                style={s.fromMapBtn}>
                <Text style={{ color: C.primary, fontSize: 13, fontWeight: '600' }}>📌 من الخريطة</Text>
              </TouchableOpacity>
            </View>

            {/* الوجهة */}
            <View style={{ zIndex: 10, marginTop: 14 }}>
              <LocationInput label="الوجهة" color={C.dropoff}
                value={dropoff?.name} placeholder="إلى أين؟"
                onSelect={p => p ? setDropoff(p) : setDropoff(null)} />
              <TouchableOpacity onPress={() => { setSelecting('dropoff'); togglePanel(false); }}
                style={s.fromMapBtn}>
                <Text style={{ color: C.primary, fontSize: 13, fontWeight: '600' }}>📌 من الخريطة</Text>
              </TouchableOpacity>
            </View>

            {/* السيارة + السعر + الحجز */}
            {pickup && dropoff && (
              <>
                <View style={[s.row, { justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }]}>
                  <Text style={{ color: C.textSec, fontWeight: '700', fontSize: 13 }}>نوع السيارة</Text>
                  {distance && <Text style={{ color: C.primary, fontWeight: '700', fontSize: 13 }}>📏 {distance.toFixed(1)} كم</Text>}
                </View>

                <View style={{ marginHorizontal: -16 }}>
                  <VehicleSelector selected={vehicle} onSelect={setVehicle} km={distance} />
                </View>

                {price && (
                  <View style={s.priceBadge}>
                    <Text style={{ color: C.textSec, fontSize: 13, fontWeight: '600' }}>السعر المقدر</Text>
                    <Text style={{ color: C.primary, fontSize: 20, fontWeight: '800' }}>{price.formatted}</Text>
                  </View>
                )}

                <TouchableOpacity style={[s.bookBtn, booking && { opacity: 0.6 }]}
                  onPress={book} disabled={booking} activeOpacity={0.85}>
                  {booking
                    ? <ActivityIndicator color={C.bg} />
                    : <Text style={{ color: C.bg, fontWeight: '800', fontSize: 17 }}>🚖 احجز الآن</Text>}
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 📋  HistoryScreen
// ─────────────────────────────────────────────────────────────────────────────
const FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'pending', label: 'معلقة' },
  { id: 'in_progress', label: 'جارية' },
  { id: 'completed', label: 'مكتملة' },
  { id: 'cancelled', label: 'ملغاة' },
];

function HistoryScreen() {
  const [trips,     setTrips]     = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [filter,    setFilter]    = useState('all');

  async function load() {
    try {
      const data = await dbFetchTrips(50);
      setTrips(data || []);
    } catch (e) {
      Alert.alert('خطأ', e.message);
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function cancel(id) {
    Alert.alert('إلغاء الرحلة', 'هل أنت متأكد؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'نعم', style: 'destructive', onPress: async () => {
        try {
          await dbUpdateStatus(id, 'cancelled');
          setTrips(p => p.map(t => t.id === id ? { ...t, status: 'cancelled' } : t));
        } catch (e) { Alert.alert('خطأ', e.message); }
      }},
    ]);
  }

  const filtered = filter === 'all' ? trips : trips.filter(t => t.status === filter);
  const completed = trips.filter(t => t.status === 'completed');
  const spent = completed.reduce((s, t) => s + (t.estimated_price || 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* header */}
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }]}>
        <Text style={{ fontSize: 22, fontWeight: '800', color: C.text }}>📋 رحلاتي</Text>
        <TouchableOpacity onPress={() => { setRefreshing(true); load(); }} style={{ padding: 8 }}>
          <Text style={{ fontSize: 18 }}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* stats */}
      {trips.length > 0 && (
        <View style={[s.row, { gap: 10, paddingHorizontal: 20, marginBottom: 14 }]}>
          {[
            { v: trips.length,      l: 'إجمالي' },
            { v: completed.length,  l: 'مكتملة' },
            { v: spent.toLocaleString('ar-IQ'), l: 'د.ع مصروف' },
          ].map((item, i) => (
            <View key={i} style={s.statCard}>
              <Text style={[s.statVal, i === 2 && { fontSize: 13, color: C.primary }]}>{item.v}</Text>
              <Text style={s.statLbl}>{item.l}</Text>
            </View>
          ))}
        </View>
      )}

      {/* filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, marginBottom: 12 }}>
        {FILTERS.map(f => {
          const active = filter === f.id;
          const count  = f.id === 'all' ? trips.length : trips.filter(t => t.status === f.id).length;
          return (
            <TouchableOpacity key={f.id} onPress={() => setFilter(f.id)}
              style={[s.filterBtn, active && s.filterBtnActive]}>
              <Text style={[{ color: C.textSec, fontSize: 13, fontWeight: '600' }, active && { color: C.primary }]}>{f.label}</Text>
              {count > 0 && (
                <View style={{ backgroundColor: active ? C.primary : C.surfaceLight, borderRadius: 99, paddingHorizontal: 6, paddingVertical: 1, minWidth: 20, alignItems: 'center' }}>
                  <Text style={{ color: active ? C.bg : C.textMuted, fontSize: 11, fontWeight: '700' }}>{count}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* list */}
      <FlatList data={filtered} keyExtractor={i => i.id}
        renderItem={({ item }) => <TripCard trip={item} onCancel={cancel} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(); }}
          tintColor={C.primary} colors={[C.primary]} />}
        ListEmptyComponent={
          <View style={{ flex: 1, alignItems: 'center', paddingTop: 80, gap: 8 }}>
            {loading
              ? <ActivityIndicator size="large" color={C.primary} />
              : <>
                  <Text style={{ fontSize: 56 }}>🚖</Text>
                  <Text style={{ color: C.text, fontSize: 17, fontWeight: '700' }}>لا توجد رحلات بعد</Text>
                  <Text style={{ color: C.textMuted, fontSize: 13 }}>ابدأ رحلتك الأولى من الخريطة</Text>
                </>
            }
          </View>
        }
      />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 🏠  App (Bottom Tabs بدون React Navigation)
// ─────────────────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'home',    label: 'الخريطة', icon: '🗺️' },
  { id: 'history', label: 'رحلاتي',  icon: '📋' },
];

export default function App() {
  const [tab, setTab] = useState('home');

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* الشاشات */}
      <View style={{ flex: 1 }}>
        {tab === 'home'    && <HomeScreen />}
        {tab === 'history' && <HistoryScreen />}
      </View>

      {/* Bottom Nav */}
      <View style={s.bottomNav}>
        {TABS.map(t => {
          const active = tab === t.id;
          return (
            <TouchableOpacity key={t.id} onPress={() => setTab(t.id)}
              style={[s.tabBtn, active && s.tabBtnActive]} activeOpacity={0.8}>
              <Text style={{ fontSize: 22 }}>{t.icon}</Text>
              <Text style={[s.tabLabel, active && { color: C.primary }]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 💅  STYLES
// ─────────────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  // LocationInput
  dot:        { width: 10, height: 10, borderRadius: 5 },
  inputLabel: { color: C.textSec, fontSize: 13, fontWeight: '600' },
  inputBox:   { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surfaceLight, borderRadius: 12, paddingHorizontal: 12 },
  input:      { flex: 1, height: 46, color: C.text, fontSize: 15 },
  dropdown:   {
    position: 'absolute', top: '100%', left: 0, right: 0,
    backgroundColor: C.surface, borderRadius: 12, borderWidth: 1,
    borderColor: C.border, marginTop: 4, zIndex: 999,
    shadowColor: '#000', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 10,
  },
  resultRow:  { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 8 },
  resultText: { flex: 1, color: C.text, fontSize: 13, textAlign: 'right', lineHeight: 20 },
  sep:        { height: 1, backgroundColor: C.border, marginHorizontal: 12 },

  // VehicleSelector
  vCard:      { width: 108, backgroundColor: C.surfaceLight, borderRadius: 14, padding: 12, alignItems: 'center', gap: 4, borderWidth: 2, borderColor: 'transparent' },
  vCardActive:{ borderColor: C.primary, backgroundColor: C.primary + '18' },
  vLabel:     { fontSize: 13, fontWeight: '700', color: C.textSec },
  vPrice:     { fontSize: 12, fontWeight: '800', color: C.text, textAlign: 'center' },
  vWait:      { fontSize: 11, color: C.textMuted },

  // TripCard
  card:       { backgroundColor: C.surface, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  badge:      { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeTxt:   { fontSize: 13, fontWeight: '700' },
  routeTxt:   { flex: 1, fontSize: 13, color: C.text, textAlign: 'right' },

  // Stats
  statCard:   { flex: 1, backgroundColor: C.surface, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  statVal:    { fontSize: 20, fontWeight: '800', color: C.text },
  statLbl:    { fontSize: 11, color: C.textMuted, marginTop: 2 },

  // Filter
  filterBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.surface, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: C.border },
  filterBtnActive:{ backgroundColor: C.primary + '20', borderColor: C.primary },

  // Home Panel
  selectBanner: {
    position: 'absolute', top: 54, left: 16, right: 16,
    backgroundColor: C.primary, borderRadius: 14,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 8,
  },
  myLocBtn: {
    position: 'absolute', right: 16,
    width: 48, height: 48, backgroundColor: C.surface,
    borderRadius: 99, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  panel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: C.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 12,
  },
  handleArea: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  handle:     { width: 40, height: 4, backgroundColor: C.border, borderRadius: 99, marginBottom: 8 },
  panelTitle: { fontSize: 17, fontWeight: '800', color: C.text },
  panelBody:  { paddingHorizontal: 16, paddingBottom: 32 },
  fromMapBtn: { alignSelf: 'flex-end', paddingHorizontal: 8, paddingVertical: 4 },
  priceBadge: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.primary + '18', borderRadius: 14, padding: 16, marginTop: 16,
    borderWidth: 1, borderColor: C.primary + '30',
  },
  bookBtn: {
    backgroundColor: C.primary, borderRadius: 14, height: 54,
    alignItems: 'center', justifyContent: 'center', marginTop: 14,
    shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
  },

  // Bottom Nav
  bottomNav: {
    flexDirection: 'row', backgroundColor: C.surface,
    borderTopWidth: 1, borderTopColor: C.border,
    paddingBottom: Platform.OS === 'ios' ? 20 : 8, paddingTop: 8,
  },
  tabBtn:       { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, gap: 2, borderRadius: 12, marginHorizontal: 8 },
  tabBtnActive: { backgroundColor: C.primary + '18' },
  tabLabel:     { fontSize: 11, color: C.textMuted, fontWeight: '500' },
});
