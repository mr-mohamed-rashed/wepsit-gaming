-- Dedicated Invites & Rooms Tables for Direct Match/Room Joining
-- Run this script once in Supabase Dashboard -> SQL Editor

-- 1. Dedicated Invites Table (maps short invite codes like N4C8M to exact game + room + host)
CREATE TABLE IF NOT EXISTS public.game_invites (
  code TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  game_key TEXT NOT NULL DEFAULT 'ludo',
  room_name TEXT NOT NULL DEFAULT 'غرفة لعب',
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  host_avatar TEXT DEFAULT ''::TEXT,
  stake INTEGER NOT NULL DEFAULT 50,
  max_players INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (timezone('utc'::text, now()) + interval '12 hours') NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_invites_room_id ON public.game_invites (room_id);
CREATE INDEX IF NOT EXISTS idx_game_invites_created_at ON public.game_invites (created_at DESC);

ALTER TABLE public.game_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read game_invites" ON public.game_invites;
CREATE POLICY "Public read game_invites"
  ON public.game_invites FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public manage game_invites" ON public.game_invites;
CREATE POLICY "Public manage game_invites"
  ON public.game_invites FOR ALL
  USING (true)
  WITH CHECK (true);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.game_invites;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- 2. Ensure ludo_rooms exists with all needed columns for direct invite joins
CREATE TABLE IF NOT EXISTS public.ludo_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  host_avatar TEXT DEFAULT ''::TEXT,
  stake INTEGER NOT NULL DEFAULT 50,
  max_players INTEGER NOT NULL DEFAULT 4,
  pieces_count INTEGER NOT NULL DEFAULT 4,
  win_rule TEXT NOT NULL DEFAULT 'all',
  status TEXT NOT NULL DEFAULT 'waiting',
  current_players INTEGER NOT NULL DEFAULT 1,
  is_open BOOLEAN NOT NULL DEFAULT true,
  room_level INTEGER NOT NULL DEFAULT 1,
  room_xp INTEGER NOT NULL DEFAULT 0,
  room_matches INTEGER NOT NULL DEFAULT 0,
  banned_ids TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  background_id TEXT DEFAULT 'classic'::TEXT,
  announcement TEXT DEFAULT ''::TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS background_id TEXT DEFAULT 'classic'::TEXT;
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS announcement TEXT DEFAULT ''::TEXT;
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS pieces_count INTEGER NOT NULL DEFAULT 4;
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS win_rule TEXT NOT NULL DEFAULT 'all';
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'waiting';
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS current_players INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS is_open BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.ludo_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read ludo_rooms" ON public.ludo_rooms;
CREATE POLICY "Public read ludo_rooms"
  ON public.ludo_rooms FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public manage ludo_rooms" ON public.ludo_rooms;
CREATE POLICY "Public manage ludo_rooms"
  ON public.ludo_rooms FOR ALL
  USING (true)
  WITH CHECK (true);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.ludo_rooms;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- 3. Ensure game_rooms exists for all games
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
