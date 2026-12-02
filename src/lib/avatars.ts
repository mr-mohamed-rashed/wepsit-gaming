/**
 * Central realistic avatar & persona resolver.
 * Replaces legacy DiceBear `bottts` robot avatars with locally hosted,
 * AI-generated photorealistic portraits in `/public/avatars/`.
 */

export const REALISTIC_AVATARS: readonly string[] = [
  '/avatars/avatar_1.jpg',
  '/avatars/avatar_2.jpg',
  '/avatars/avatar_3.jpg',
  '/avatars/avatar_4.jpg',
  '/avatars/avatar_5.jpg',
  '/avatars/avatar_6.jpg',
  '/avatars/avatar_7.jpg',
  '/avatars/avatar_8.jpg',
];

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Returns a realistic avatar URL.
 * Automatically upgrades any legacy `dicebear.com/.../bottts` robot URL
 * to a deterministic realistic portrait.
 */
export function getPlayerAvatar(seed?: string | null, explicitUrl?: string | null): string {
  if (
    explicitUrl &&
    explicitUrl.trim().length > 0 &&
    !explicitUrl.includes('dicebear.com/7.x/bottts') &&
    !explicitUrl.includes('dicebear.com/6.x/bottts')
  ) {
    return explicitUrl;
  }
  const normalized = (seed || 'player').trim().toLowerCase();
  const idx = hashSeed(normalized) % REALISTIC_AVATARS.length;
  return REALISTIC_AVATARS[idx];
}

export interface RealisticPersona {
  name: string;
  flag: string;
  country: string;
  avatar: string;
  wins: number;
}

export const REALISTIC_PERSONAS: RealisticPersona[] = [
  { name: 'كريم_المنصورة', flag: '🇪🇬', country: 'مصر', avatar: '/avatars/avatar_1.jpg', wins: 84 },
  { name: 'سلطان_الرياض', flag: '🇸🇦', country: 'السعودية', avatar: '/avatars/avatar_2.jpg', wins: 112 },
  { name: 'ليان_دبي', flag: '🇦🇪', country: 'الإمارات', avatar: '/avatars/avatar_3.jpg', wins: 140 },
  { name: 'زياد_إسكندرية', flag: '🇪🇬', country: 'مصر', avatar: '/avatars/avatar_4.jpg', wins: 67 },
  { name: 'نورا_جدة', flag: '🇸🇦', country: 'السعودية', avatar: '/avatars/avatar_5.jpg', wins: 95 },
  { name: 'طارق_القاهرة', flag: '🇪🇬', country: 'مصر', avatar: '/avatars/avatar_6.jpg', wins: 128 },
  { name: 'ياسين_الرباط', flag: '🇲🇦', country: 'المغرب', avatar: '/avatars/avatar_7.jpg', wins: 105 },
  { name: 'سلمى_الكويت', flag: '🇰🇼', country: 'الكويت', avatar: '/avatars/avatar_8.jpg', wins: 73 },
];
