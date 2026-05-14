import { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Keyboard,
} from 'react-native';
import { COLORS, FONTS, RADIUS, SHADOW } from '../constants/theme';
import { searchLocation } from '../services/nominatim';

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export default function LocationInput({ label, value, onSelect, color, placeholder }) {
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const doSearch = useCallback(
    debounce(async (q) => {
      if (q.length < 2) { setResults([]); return; }
      setLoading(true);
      const res = await searchLocation(q);
      setResults(res);
      setLoading(false);
      setShowResults(true);
    }, 500),
    []
  );

  function handleChange(text) {
    setQuery(text);
    doSearch(text);
  }

  function handleSelect(item) {
    setQuery(item.name.split('،')[0]);
    setResults([]);
    setShowResults(false);
    Keyboard.dismiss();
    onSelect(item);
  }

  function handleClear() {
    setQuery('');
    setResults([]);
    setShowResults(false);
    onSelect(null);
  }

  return (
    <View style={styles.wrapper}>
      {/* Label */}
      <View style={styles.labelRow}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.label}>{label}</Text>
      </View>

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={handleChange}
          placeholder={placeholder || 'ابحث عن موقع...'}
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="search"
          textAlign="right"
        />
        {loading && <ActivityIndicator size="small" color={COLORS.primary} style={styles.loader} />}
        {query.length > 0 && !loading && (
          <TouchableOpacity onPress={handleClear} style={styles.clearBtn}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Results */}
      {showResults && results.length > 0 && (
        <View style={styles.dropdown}>
          <FlatList
            data={results}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.resultItem}
                onPress={() => handleSelect(item)}
              >
                <Text style={styles.resultIcon}>📍</Text>
                <Text style={styles.resultText} numberOfLines={2}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            keyboardShouldPersistTaps="always"
            scrollEnabled={false}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    zIndex: 10,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    justifyContent: 'flex-end',
  },
  label: {
    fontSize: FONTS.sizes.sm,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 46,
    color: COLORS.text,
    fontSize: FONTS.sizes.base,
    textAlignVertical: 'center',
  },
  loader: {
    padding: 4,
  },
  clearBtn: {
    padding: 6,
  },
  clearText: {
    color: COLORS.textMuted,
    fontSize: FONTS.sizes.sm,
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 4,
    zIndex: 999,
    ...SHADOW.lg,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    gap: 8,
  },
  resultIcon: {
    fontSize: 16,
    marginTop: 1,
  },
  resultText: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONTS.sizes.sm,
    textAlign: 'right',
    lineHeight: 20,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 12,
  },
});
