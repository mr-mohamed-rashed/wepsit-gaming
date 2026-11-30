/**
 * 🔌 Room System — Room Client
 *
 * Single Supabase client for the entire room system.
 * Replaces the duplicate getLudoSupabaseClient() — now uses the shared supabaseClient.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseClient, isRealSupabaseConfigured } from '../supabase';

/**
 * Returns the shared Supabase client for room operations.
 * Returns null if Supabase is not configured.
 */
export function getRoomClient(): SupabaseClient | null {
  if (!isRealSupabaseConfigured || !supabaseClient) return null;
  return supabaseClient;
}

/**
 * Check if the room system's realtime features are available.
 */
export function isRealtimeConfigured(): boolean {
  return getRoomClient() !== null;
}
