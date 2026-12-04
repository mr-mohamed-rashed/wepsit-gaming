import { isRealSupabaseConfigured, supabaseClient } from './supabase';
import { getPlayerAvatar } from './avatars';

export interface SyncedFriend {
  id: string;
  name: string;
  avatar: string;
  status: 'online' | 'offline';
  blocked: boolean;
}

export async function fetchFriendsFromSupabase(userId: string): Promise<SyncedFriend[] | null> {
  if (!isRealSupabaseConfigured || !supabaseClient) return null;
  try {
    const { data, error } = await supabaseClient
      .from('friendships')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !Array.isArray(data)) return null;
    return data.map((row: any) => ({
      id: String(row.friend_id || row.id),
      name: String(row.friend_name || 'Player'),
      avatar: getPlayerAvatar(row.friend_name, row.friend_avatar),
      status: 'online',
      blocked: row.status === 'blocked',
    }));
  } catch {
    return null;
  }
}

export async function saveFriendToSupabase(userId: string, friend: SyncedFriend): Promise<void> {
  if (!isRealSupabaseConfigured || !supabaseClient) return;
  try {
    await supabaseClient.from('friendships').upsert({
      id: `${userId}__${friend.id}`,
      user_id: userId,
      friend_id: friend.id,
      friend_name: friend.name,
      friend_avatar: friend.avatar,
      status: friend.blocked ? 'blocked' : 'accepted',
    });
  } catch {
    // Fallback to localStorage handled by caller
  }
}
