import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, FONTS, RADIUS, SHADOW } from '../constants/theme';
import { STATUS_LABELS, VEHICLE_TYPES, formatDate } from '../utils/helpers';

export default function TripCard({ trip, onCancel }) {
  const status = STATUS_LABELS[trip.status] || STATUS_LABELS.pending;
  const vehicle = VEHICLE_TYPES[trip.vehicle_type] || VEHICLE_TYPES.economy;
  const canCancel = trip.status === 'pending';

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.badge, { backgroundColor: `${status.color}20` }]}>
          <Text style={styles.badgeIcon}>{status.icon}</Text>
          <Text style={[styles.badgeText, { color: status.color }]}>
            {status.label}
          </Text>
        </View>
        <Text style={styles.date}>{formatDate(trip.created_at)}</Text>
      </View>

      {/* Route */}
      <View style={styles.route}>
        <View style={styles.routeRow}>
          <Text style={styles.routeIcon}>🟢</Text>
          <Text style={styles.routeText} numberOfLines={1}>
            {trip.pickup_address}
          </Text>
        </View>
        <View style={styles.routeLine} />
        <View style={styles.routeRow}>
          <Text style={styles.routeIcon}>🔴</Text>
          <Text style={styles.routeText} numberOfLines={1}>
            {trip.dropoff_address}
          </Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <Text style={styles.vehicle}>
            {vehicle.icon} {vehicle.label}
          </Text>
          {trip.distance_km && (
            <Text style={styles.distance}>
              {trip.distance_km.toFixed(1)} كم
            </Text>
          )}
        </View>
        <View style={styles.footerRight}>
          <Text style={styles.price}>
            {(trip.estimated_price || 0).toLocaleString('ar-IQ')} د.ع
          </Text>
          {canCancel && (
            <TouchableOpacity
              onPress={() => onCancel(trip.id)}
              style={styles.cancelBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelText}>إلغاء</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  badgeIcon: { fontSize: 13 },
  badgeText: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '700',
  },
  date: {
    fontSize: FONTS.sizes.xs,
    color: COLORS.textMuted,
  },
  route: {
    marginBottom: 14,
    gap: 0,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeIcon: { fontSize: 12 },
  routeText: {
    flex: 1,
    fontSize: FONTS.sizes.sm,
    color: COLORS.text,
    textAlign: 'right',
  },
  routeLine: {
    width: 1.5,
    height: 14,
    backgroundColor: COLORS.border,
    marginLeft: 5,
    marginVertical: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerLeft: { gap: 2 },
  footerRight: { alignItems: 'flex-end', gap: 6 },
  vehicle: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  distance: {
    fontSize: FONTS.sizes.xs,
    color: COLORS.textMuted,
  },
  price: {
    fontSize: FONTS.sizes.lg,
    fontWeight: '800',
    color: COLORS.primary,
  },
  cancelBtn: {
    backgroundColor: `${COLORS.error}20`,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: `${COLORS.error}40`,
  },
  cancelText: {
    color: COLORS.error,
    fontSize: FONTS.sizes.sm,
    fontWeight: '700',
  },
});
