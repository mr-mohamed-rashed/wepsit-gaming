-- Unified Real-Time Game & Voice Rooms Table
-- Run this entire script once in Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.game_rooms (
  id TEXT PRIMARY KEY,
  game_key TEXT NOT NULL DEFAULT 'ludo',
  name TEXT NOT NULL,
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  host_avatar TEXT DEFAULT ''::TEXT,
  stake INTEGER NOT NULL DEFAULT 50,
  max_players INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'waiting',
  current_players INTEGER NOT NULL DEFAULT 1,
  is_open BOOLEAN NOT NULL DEFAULT true,
  room_level INTEGER NOT NULL DEFAULT 1,
  room_xp INTEGER NOT NULL DEFAULT 0,
  room_matches INTEGER NOT NULL DEFAULT 0,
  banned_ids TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  background_id TEXT DEFAULT 'royal_gold'::TEXT,
  announcement TEXT DEFAULT ''::TEXT,
  game_meta JSONB DEFAULT '{}'::JSONB,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Indexes for fast cross-device lobby queries
CREATE INDEX IF NOT EXISTS idx_game_rooms_game_updated
  ON public.game_rooms (game_key, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_game_rooms_open_updated
  ON public.game_rooms (is_open, updated_at DESC);

-- Enable Row Level Security (RLS) with open read/write for rooms & guests
ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read game_rooms" ON public.game_rooms;
CREATE POLICY "Public read game_rooms"
  ON public.game_rooms FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public manage game_rooms" ON public.game_rooms;
CREATE POLICY "Public manage game_rooms"
  ON public.game_rooms FOR ALL
  USING (true)
  WITH CHECK (true);

-- Enable Realtime Postgres Changes for instant cross-device room updates
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;
