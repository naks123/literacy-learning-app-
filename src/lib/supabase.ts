import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** True when both public Supabase env vars are set. The app works offline without them. */
export const isSupabaseConfigured = url.length > 0 && anonKey.length > 0;

// During static web rendering there is no window, so sessions are not persisted there.
const canStore = typeof window !== 'undefined';

/** Shared client, or null when Supabase is not configured. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { storage: canStore ? AsyncStorage : undefined, persistSession: canStore, autoRefreshToken: canStore, detectSessionInUrl: canStore },
    })
  : null;

/** Lightweight reachability check against the auth service. */
export async function checkSupabaseConnection(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } });
    return res.ok;
  } catch {
    return false;
  }
}
