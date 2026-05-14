import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

const SUPABASE_URL =
  Constants.expoConfig?.extra?.supabaseUrl ||
  'https://ubbtouwgccbqowddlgft.supabase.co';

const SUPABASE_ANON_KEY =
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InViYnRvdXdnY2NicW93ZGRsZ2Z0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2MTE2MTUsImV4cCI6MjA5NDE4NzYxNX0.AsA9r_7Lg9UaO48Ln9SlmGkvAQYY5tOi7lATFfcEUpg';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ─── Trip CRUD ────────────────────────────────────────────────────────────────

/** إنشاء رحلة جديدة */
export async function createTrip(tripData) {
  const { data, error } = await supabase
    .from('trips')
    .insert([tripData])
    .select()
    .single();

  if (error) throw error;
  return data;
}

/** جلب كل الرحلات (الأحدث أولاً) */
export async function fetchTrips(limit = 20) {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
}

/** جلب الرحلات النشطة فقط */
export async function fetchActiveTrips() {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .in('status', ['pending', 'accepted', 'in_progress'])
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}

/** تحديث حالة رحلة */
export async function updateTripStatus(tripId, status) {
  const { data, error } = await supabase
    .from('trips')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', tripId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/** حذف رحلة */
export async function deleteTrip(tripId) {
  const { error } = await supabase.from('trips').delete().eq('id', tripId);
  if (error) throw error;
}

/** الاشتراك في تحديثات الرحلات (Realtime) */
export function subscribeToTrips(callback) {
  const channel = supabase
    .channel('trips-changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trips' },
      callback
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}
