export const COLORS = {
  // الألوان الأساسية
  background:    '#0f172a',   // كحلي داكن
  surface:       '#1e293b',   // كحلي أفتح
  surfaceLight:  '#334155',   // كحلي فاتح
  border:        '#475569',   // حدود

  // الذهبي
  primary:       '#f59e0b',   // ذهبي
  primaryDark:   '#d97706',   // ذهبي داكن
  primaryLight:  '#fcd34d',   // ذهبي فاتح

  // النصوص
  text:          '#f8fafc',   // أبيض
  textSecondary: '#94a3b8',   // رمادي
  textMuted:     '#64748b',   // رمادي داكن

  // الحالات
  success:       '#10b981',
  warning:       '#f59e0b',
  error:         '#ef4444',
  info:          '#3b82f6',

  // الخريطة
  pickup:        '#22c55e',   // أخضر
  dropoff:       '#ef4444',   // أحمر
  route:         '#f59e0b',   // ذهبي
};

export const FONTS = {
  regular: 'System',
  bold:    'System',
  sizes: {
    xs:   11,
    sm:   13,
    base: 15,
    lg:   17,
    xl:   20,
    '2xl': 24,
    '3xl': 30,
  },
};

export const RADIUS = {
  sm:  8,
  md:  12,
  lg:  16,
  xl:  24,
  full: 9999,
};

export const SHADOW = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 5,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
};

// بغداد كمركز افتراضي
export const BAGHDAD_COORDS = {
  latitude:       33.3152,
  longitude:      44.3661,
  latitudeDelta:  0.05,
  longitudeDelta: 0.05,
};
