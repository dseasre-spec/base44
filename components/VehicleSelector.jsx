import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { COLORS, FONTS, RADIUS, SHADOW } from '../constants/theme';
import { VEHICLE_TYPES, calculatePrice } from '../utils/helpers';

export default function VehicleSelector({ selected, onSelect, distanceKm }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {Object.values(VEHICLE_TYPES).map((v) => {
        const isActive = selected === v.id;
        const price = distanceKm ? calculatePrice(distanceKm, v.id) : null;

        return (
          <TouchableOpacity
            key={v.id}
            onPress={() => onSelect(v.id)}
            style={[styles.card, isActive && styles.cardActive]}
            activeOpacity={0.8}
          >
            <Text style={styles.icon}>{v.icon}</Text>
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {v.label}
            </Text>
            {price && (
              <Text style={[styles.price, isActive && styles.priceActive]}>
                {price.formatted}
              </Text>
            )}
            <Text style={styles.wait}>{v.waitTime}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    gap: 10,
    paddingVertical: 4,
  },
  card: {
    width: 110,
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.lg,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 2,
    borderColor: 'transparent',
    ...SHADOW.sm,
  },
  cardActive: {
    borderColor: COLORS.primary,
    backgroundColor: `${COLORS.primary}15`,
  },
  icon: {
    fontSize: 28,
  },
  label: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  labelActive: {
    color: COLORS.primary,
  },
  price: {
    fontSize: FONTS.sizes.sm,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  priceActive: {
    color: COLORS.primaryLight,
  },
  wait: {
    fontSize: FONTS.sizes.xs,
    color: COLORS.textMuted,
  },
});
