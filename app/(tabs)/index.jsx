import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import MapView, { Marker, Polyline, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { COLORS, FONTS, RADIUS, SHADOW, BAGHDAD_COORDS } from '../../constants/theme';
import { reverseGeocode } from '../../services/nominatim';
import { calculateDistance, calculatePrice, VEHICLE_TYPES } from '../../utils/helpers';
import { createTrip } from '../../lib/supabase';
import LocationInput from '../../components/LocationInput';
import VehicleSelector from '../../components/VehicleSelector';

const { height: SCREEN_H } = Dimensions.get('window');
const PANEL_MIN = 220;
const PANEL_MAX = SCREEN_H * 0.65;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);

  // الإحداثيات
  const [pickup, setPickup]   = useState(null);
  const [dropoff, setDropoff] = useState(null);

  // الخريطة
  const [region, setRegion] = useState(BAGHDAD_COORDS);
  const [selectingType, setSelectingType] = useState(null); // 'pickup' | 'dropoff' | null

  // الحساب
  const [distance, setDistance]     = useState(null);
  const [vehicleType, setVehicleType] = useState('economy');

  // الـ UI
  const [loading, setLoading]   = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelAnim = useRef(new Animated.Value(PANEL_MIN)).current;

  // ─── طلب الموقع الحالي ────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = loc.coords;

      // نمرر مركز الخريطة لموقع المستخدم
      const newRegion = {
        latitude,
        longitude,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      };
      setRegion(newRegion);
      mapRef.current?.animateToRegion(newRegion, 800);

      // نجلب العنوان للـ pickup تلقائياً
      const address = await reverseGeocode(latitude, longitude);
      setPickup({ lat: latitude, lng: longitude, name: address });
    })();
  }, []);

  // ─── حساب المسافة عند تغيير النقاط ──────────────────────────────────────
  useEffect(() => {
    if (pickup && dropoff) {
      const d = calculateDistance(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng);
      setDistance(d);
    } else {
      setDistance(null);
    }
  }, [pickup, dropoff]);

  // ─── فتح/إغلاق البانل ───────────────────────────────────────────────────
  function togglePanel(open) {
    Animated.spring(panelAnim, {
      toValue: open ? PANEL_MAX : PANEL_MIN,
      useNativeDriver: false,
      tension: 60,
      friction: 10,
    }).start();
    setPanelOpen(open);
  }

  // ─── النقر على الخريطة ──────────────────────────────────────────────────
  async function handleMapPress(e) {
    if (!selectingType) return;

    const { latitude, longitude } = e.nativeEvent.coordinate;
    const address = await reverseGeocode(latitude, longitude);
    const point = { lat: latitude, lng: longitude, name: address };

    if (selectingType === 'pickup') {
      setPickup(point);
    } else {
      setDropoff(point);
    }

    setSelectingType(null);
  }

  // ─── إطار الخريطة على النقطتين ──────────────────────────────────────────
  function fitMap() {
    if (!pickup || !dropoff || !mapRef.current) return;
    mapRef.current.fitToCoordinates(
      [
        { latitude: pickup.lat, longitude: pickup.lng },
        { latitude: dropoff.lat, longitude: dropoff.lng },
      ],
      { edgePadding: { top: 80, right: 60, bottom: PANEL_MIN + 40, left: 60 }, animated: true }
    );
  }
  useEffect(() => { fitMap(); }, [pickup, dropoff]);

  // ─── حجز الرحلة ─────────────────────────────────────────────────────────
  async function handleBookTrip() {
    if (!pickup || !dropoff) {
      Alert.alert('تنبيه', 'يرجى تحديد نقطة الانطلاق والوجهة');
      return;
    }

    const priceInfo = calculatePrice(distance, vehicleType);

    setLoading(true);
    try {
      const trip = await createTrip({
        pickup_address:  pickup.name,
        pickup_lat:      pickup.lat,
        pickup_lng:      pickup.lng,
        dropoff_address: dropoff.name,
        dropoff_lat:     dropoff.lat,
        dropoff_lng:     dropoff.lng,
        status:          'pending',
        estimated_price: priceInfo.final,
        distance_km:     parseFloat(distance.toFixed(2)),
        vehicle_type:    vehicleType,
      });

      Alert.alert(
        '✅ تم الحجز بنجاح!',
        `رحلة رقم: ${trip.id.slice(0, 8)}\nالسعر: ${priceInfo.formatted}\nالمسافة: ${distance.toFixed(1)} كم`,
        [{ text: 'حسناً', onPress: () => { setPickup(null); setDropoff(null); } }]
      );
    } catch (err) {
      Alert.alert('خطأ', `فشل إنشاء الرحلة: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const priceInfo = distance ? calculatePrice(distance, vehicleType) : null;

  return (
    <View style={styles.root}>
      {/* ── الخريطة ── */}
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={region}
        onPress={handleMapPress}
        showsUserLocation
        showsMyLocationButton={false}
        mapType="none"
      >
        {/* OSM Tiles - CartoDB Positron */}
        <UrlTile
          urlTemplate="https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"
          maximumZ={19}
          flipY={false}
        />

        {pickup && (
          <Marker
            coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
            title="نقطة الانطلاق"
            pinColor={COLORS.pickup}
          />
        )}

        {dropoff && (
          <Marker
            coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }}
            title="الوجهة"
            pinColor={COLORS.dropoff}
          />
        )}

        {pickup && dropoff && (
          <Polyline
            coordinates={[
              { latitude: pickup.lat, longitude: pickup.lng },
              { latitude: dropoff.lat, longitude: dropoff.lng },
            ]}
            strokeColor={COLORS.route}
            strokeWidth={3}
            lineDashPattern={[8, 4]}
          />
        )}
      </MapView>

      {/* ── شريط اختيار النقطة ── */}
      {selectingType && (
        <View style={[styles.selectingBanner, { top: insets.top + 12 }]}>
          <Text style={styles.selectingText}>
            {selectingType === 'pickup' ? '📍 انقر لاختيار نقطة الانطلاق' : '🏁 انقر لاختيار الوجهة'}
          </Text>
          <TouchableOpacity onPress={() => setSelectingType(null)} style={styles.cancelSelect}>
            <Text style={styles.cancelSelectText}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── زر موقعي ── */}
      <TouchableOpacity
        style={[styles.myLocationBtn, { bottom: PANEL_MIN + 20 }]}
        onPress={async () => {
          const loc = await Location.getCurrentPositionAsync({});
          mapRef.current?.animateToRegion({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          }, 600);
        }}
      >
        <Text style={styles.myLocationIcon}>📍</Text>
      </TouchableOpacity>

      {/* ── البانل السفلي ── */}
      <Animated.View style={[styles.panel, { height: panelAnim }]}>
        <LinearGradient
          colors={[COLORS.surface, COLORS.background]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
        />

        {/* Handle */}
        <TouchableOpacity
          style={styles.handleArea}
          onPress={() => togglePanel(!panelOpen)}
          activeOpacity={0.7}
        >
          <View style={styles.handle} />
          <Text style={styles.panelTitle}>
            {selectingType ? '⏳ جار التحديد...' : '🚖 احجز رحلتك'}
          </Text>
        </TouchableOpacity>

        <ScrollView
          contentContainerStyle={styles.panelContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={panelOpen}
        >
          {/* نقطة الانطلاق */}
          <View style={[styles.locationBlock, { zIndex: 20 }]}>
            <LocationInput
              label="نقطة الانطلاق"
              value={pickup?.name}
              color={COLORS.pickup}
              placeholder="ابحث أو انقر على الخريطة..."
              onSelect={(item) => item ? setPickup(item) : setPickup(null)}
            />
            <TouchableOpacity
              style={styles.mapPinBtn}
              onPress={() => { setSelectingType('pickup'); togglePanel(false); }}
            >
              <Text style={styles.mapPinText}>📌 من الخريطة</Text>
            </TouchableOpacity>
          </View>

          {/* الوجهة */}
          <View style={[styles.locationBlock, { zIndex: 10, marginTop: 14 }]}>
            <LocationInput
              label="الوجهة"
              value={dropoff?.name}
              color={COLORS.dropoff}
              placeholder="ابحث عن وجهتك..."
              onSelect={(item) => item ? setDropoff(item) : setDropoff(null)}
            />
            <TouchableOpacity
              style={styles.mapPinBtn}
              onPress={() => { setSelectingType('dropoff'); togglePanel(false); }}
            >
              <Text style={styles.mapPinText}>📌 من الخريطة</Text>
            </TouchableOpacity>
          </View>

          {/* نوع السيارة */}
          {pickup && dropoff && (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>اختر نوع السيارة</Text>
                {distance && (
                  <Text style={styles.distanceBadge}>
                    📏 {distance.toFixed(1)} كم
                  </Text>
                )}
              </View>

              <View style={styles.vehicleWrapper}>
                <VehicleSelector
                  selected={vehicleType}
                  onSelect={setVehicleType}
                  distanceKm={distance}
                />
              </View>

              {/* ملخص السعر */}
              {priceInfo && (
                <View style={styles.priceSummary}>
                  <Text style={styles.priceLabel}>السعر المقدر</Text>
                  <Text style={styles.priceValue}>{priceInfo.formatted}</Text>
                </View>
              )}

              {/* زر الحجز */}
              <TouchableOpacity
                style={[styles.bookBtn, loading && styles.bookBtnDisabled]}
                onPress={handleBookTrip}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.background} />
                ) : (
                  <Text style={styles.bookBtnText}>🚖 احجز الآن</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  // ── شريط التحديد ──
  selectingBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...SHADOW.lg,
  },
  selectingText: {
    color: COLORS.background,
    fontWeight: '700',
    fontSize: FONTS.sizes.sm,
    flex: 1,
  },
  cancelSelect: {
    backgroundColor: `${COLORS.background}30`,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  cancelSelectText: {
    color: COLORS.background,
    fontWeight: '700',
    fontSize: FONTS.sizes.sm,
  },

  // ── زر موقعي ──
  myLocationBtn: {
    position: 'absolute',
    right: 16,
    width: 48,
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.md,
  },
  myLocationIcon: { fontSize: 22 },

  // ── البانل ──
  panel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
    ...SHADOW.lg,
  },
  handleArea: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 8,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.full,
    marginBottom: 8,
  },
  panelTitle: {
    fontSize: FONTS.sizes.lg,
    fontWeight: '800',
    color: COLORS.text,
  },
  panelContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },

  // ── الأقسام ──
  locationBlock: {
    gap: 6,
  },
  mapPinBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  mapPinText: {
    color: COLORS.primary,
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontWeight: '700',
    fontSize: FONTS.sizes.sm,
  },
  distanceBadge: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: FONTS.sizes.sm,
  },
  vehicleWrapper: {
    marginHorizontal: -16,
  },

  // ── السعر ──
  priceSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: `${COLORS.primary}15`,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginTop: 16,
    borderWidth: 1,
    borderColor: `${COLORS.primary}30`,
  },
  priceLabel: {
    color: COLORS.textSecondary,
    fontWeight: '600',
    fontSize: FONTS.sizes.sm,
  },
  priceValue: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: FONTS.sizes.xl,
  },

  // ── زر الحجز ──
  bookBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    ...SHADOW.md,
  },
  bookBtnDisabled: {
    opacity: 0.6,
  },
  bookBtnText: {
    color: COLORS.background,
    fontWeight: '800',
    fontSize: FONTS.sizes.lg,
  },
});
