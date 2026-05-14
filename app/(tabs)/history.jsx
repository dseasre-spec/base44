import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS, RADIUS } from '../../constants/theme';
import { fetchTrips, updateTripStatus } from '../../lib/supabase';
import TripCard from '../../components/TripCard';

const FILTERS = [
  { id: 'all',         label: 'الكل' },
  { id: 'pending',     label: 'معلقة' },
  { id: 'in_progress', label: 'جارية' },
  { id: 'completed',   label: 'مكتملة' },
  { id: 'cancelled',   label: 'ملغاة' },
];

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const [trips, setTrips]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter]       = useState('all');

  const loadTrips = useCallback(async () => {
    try {
      const data = await fetchTrips(50);
      setTrips(data || []);
    } catch (err) {
      Alert.alert('خطأ', `تعذر جلب الرحلات: ${err.message}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadTrips(); }, []);

  async function handleCancel(tripId) {
    Alert.alert('إلغاء الرحلة', 'هل أنت متأكد؟', [
      { text: 'لا', style: 'cancel' },
      {
        text: 'نعم، ألغِها',
        style: 'destructive',
        onPress: async () => {
          try {
            await updateTripStatus(tripId, 'cancelled');
            setTrips((prev) =>
              prev.map((t) => (t.id === tripId ? { ...t, status: 'cancelled' } : t))
            );
          } catch (err) {
            Alert.alert('خطأ', err.message);
          }
        },
      },
    ]);
  }

  const filtered = filter === 'all' ? trips : trips.filter((t) => t.status === filter);

  // إحصائيات سريعة
  const stats = {
    total:     trips.length,
    completed: trips.filter((t) => t.status === 'completed').length,
    spent:     trips
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + (t.estimated_price || 0), 0),
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>📋 رحلاتي</Text>
        <TouchableOpacity onPress={loadTrips} style={styles.refreshBtn}>
          <Text style={styles.refreshIcon}>🔄</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {trips.length > 0 && (
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.total}</Text>
            <Text style={styles.statLabel}>إجمالي</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.completed}</Text>
            <Text style={styles.statLabel}>مكتملة</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: COLORS.primary, fontSize: FONTS.sizes.sm }]}>
              {stats.spent.toLocaleString('ar-IQ')}
            </Text>
            <Text style={styles.statLabel}>د.ع مصروف</Text>
          </View>
        </View>
      )}

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <FlatList
          data={FILTERS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => {
            const active = filter === item.id;
            const count = item.id === 'all'
              ? trips.length
              : trips.filter((t) => t.status === item.id).length;

            return (
              <TouchableOpacity
                onPress={() => setFilter(item.id)}
                style={[styles.filterBtn, active && styles.filterBtnActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {item.label}
                </Text>
                {count > 0 && (
                  <View style={[styles.filterBadge, active && styles.filterBadgeActive]}>
                    <Text style={[styles.filterBadgeText, active && styles.filterBadgeTextActive]}>
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Trips List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TripCard trip={item} onCancel={handleCancel} />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); loadTrips(); }}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <Text style={styles.emptyText}>جار التحميل...</Text>
            ) : (
              <>
                <Text style={styles.emptyIcon}>🚖</Text>
                <Text style={styles.emptyText}>لا توجد رحلات بعد</Text>
                <Text style={styles.emptySubText}>ابدأ رحلتك الأولى من الخريطة</Text>
              </>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: FONTS.sizes['2xl'],
    fontWeight: '800',
    color: COLORS.text,
  },
  refreshBtn: {
    padding: 8,
  },
  refreshIcon: {
    fontSize: 20,
  },

  // ── إحصائيات ──
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statValue: {
    fontSize: FONTS.sizes.xl,
    fontWeight: '800',
    color: COLORS.text,
  },
  statLabel: {
    fontSize: FONTS.sizes.xs,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // ── الفلاتر ──
  filterContainer: {
    marginBottom: 12,
  },
  filterList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterBtnActive: {
    backgroundColor: `${COLORS.primary}20`,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: FONTS.sizes.sm,
    fontWeight: '600',
  },
  filterTextActive: {
    color: COLORS.primary,
  },
  filterBadge: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  filterBadgeActive: {
    backgroundColor: COLORS.primary,
  },
  filterBadgeText: {
    color: COLORS.textMuted,
    fontSize: FONTS.sizes.xs,
    fontWeight: '700',
  },
  filterBadgeTextActive: {
    color: COLORS.background,
  },

  // ── القائمة ──
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 60,
    marginBottom: 8,
  },
  emptyText: {
    color: COLORS.text,
    fontSize: FONTS.sizes.lg,
    fontWeight: '700',
  },
  emptySubText: {
    color: COLORS.textMuted,
    fontSize: FONTS.sizes.sm,
  },
});
