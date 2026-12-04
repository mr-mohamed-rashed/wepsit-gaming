-- Full Account Persistence: Unlocked Items/Skins, Equipped Skins & Friends List
-- Run this once in Supabase Dashboard -> SQL Editor

-- 1. Extend profiles with equipped_items & ensure unlocked_emotes exists
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS unlocked_emotes TEXT[] NOT NULL DEFAULT '{}'::TEXT[];

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS equipped_items JSONB NOT NULL DEFAULT '{}'::JSONB;

-- 2. Persistent Friends Table (Cross-Device per Account)
CREATE TABLE IF NOT EXISTS public.friendships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  friend_id TEXT NOT NULL,
  friend_name TEXT NOT NULL,
  friend_avatar TEXT DEFAULT ''::TEXT,
  status TEXT NOT NULL DEFAULT 'accepted',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_friendships_user
  ON public.friendships (user_id, created_at DESC);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read friendships" ON public.friendships;
CREATE POLICY "Public read friendships"
  ON public.friendships FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public manage friendships" ON public.friendships;
CREATE POLICY "Public manage friendships"
  ON public.friendships FOR ALL
  USING (true)
  WITH CHECK (true);
