export interface RoomWallpaper {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  image: string;
  icon: string;
  tagAr: string;
  tagEn: string;
  themeGradient: string;
  borderGlow: string;
  textColor: string;
}

export const ROOM_WALLPAPERS: RoomWallpaper[] = [
  {
    id: 'royal_gold',
    nameAr: '🏰 قصر السلاطين والمجلس الملكي (VIP)',
    nameEn: 'Royal Sultan Palace & Majlis',
    descAr: 'فخامة المخمل الأحمر والزخارف الذهبية الملكية مع كراسي الشيوخ والقهوة العربية',
    descEn: 'Luxury crimson velvet with golden royal borders and authentic majlis seating',
    image: '/board_skin_pharaonic.jpg',
    icon: '👑',
    tagAr: 'VIP ملكي',
    tagEn: 'Royal VIP',
    themeGradient: 'from-amber-950/90 via-red-950/80 to-slate-950',
    borderGlow: 'border-amber-400/80 shadow-[0_0_35px_rgba(245,158,11,0.4)]',
    textColor: 'text-amber-300',
  },
  {
    id: 'pharaonic',
    nameAr: '🏺 معبد الفراعنة والكنوز الذهبية',
    nameEn: 'Pharaonic Dynasty & Golden Treasures',
    descAr: 'نقوش الأهرامات ومفتاح الحياة ونهر النيل الخالد تحت بريق الذهب المصري القديم',
    descEn: 'Pyramids, hieroglyphics, sacred ankh, and eternal gold of ancient Egypt',
    image: '/board_skin_pharaonic.jpg',
    icon: '🏺',
    tagAr: 'أساطير فرعونية',
    tagEn: 'Pharaonic',
    themeGradient: 'from-amber-900/90 via-yellow-950/80 to-slate-950',
    borderGlow: 'border-yellow-400/80 shadow-[0_0_35px_rgba(234,179,8,0.4)]',
    textColor: 'text-yellow-300',
  },
  {
    id: 'cosmic',
    nameAr: '🌌 مجرة الكواكب والنيون السيبراني',
    nameEn: 'Cosmic Galaxy & Cyber Nebula',
    descAr: 'سماء الفضاء المظلمة مع سدم النجوم وكواكب بركانية وأضواء النيون الساحرة',
    descEn: 'Deep outer space, cosmic nebulae, glowing celestial rings and neon pulses',
    image: '/board_skin_cosmic.jpg',
    icon: '🪐',
    tagAr: 'خيال علمي وفضاء',
    tagEn: 'Cosmic Cyber',
    themeGradient: 'from-purple-950/90 via-indigo-950/80 to-slate-950',
    borderGlow: 'border-purple-400/80 shadow-[0_0_35px_rgba(168,85,247,0.4)]',
    textColor: 'text-purple-300',
  },
  {
    id: 'underwater',
    nameAr: '🌊 أعماق أطلانطس والمحيط الغارق',
    nameEn: 'Deep Atlantis Oceanic Abyss',
    descAr: 'عالم الشعب المرجانية والغواصات والبلورات المائية مع هدوء أمواج البحر',
    descEn: 'Coral reefs, ancient submerged palaces, glowing aquatic orbs and serene deep blues',
    image: '/board_skin_underwater.jpg',
    icon: '🔱',
    tagAr: 'أعماق البحار',
    tagEn: 'Deep Atlantis',
    themeGradient: 'from-cyan-950/90 via-blue-950/80 to-slate-950',
    borderGlow: 'border-cyan-400/80 shadow-[0_0_35px_rgba(6,182,212,0.4)]',
    textColor: 'text-cyan-300',
  },
  {
    id: 'traditional_cafe',
    nameAr: '☕ مقهى الحارة والقهوة البلدي',
    nameEn: 'Authentic Oriental Ahwa Cafe',
    descAr: 'أجواء الشاي بالنعناع وشيشة العجمي وطاولات الزهر الخشبية وصوت أم كلثوم',
    descEn: 'Warm lanterns, mint tea, wooden backgammon tables and vintage oriental melodies',
    image: '/iron_strike_ahwa.png',
    icon: '☕',
    tagAr: 'أجواء القهوة الشعبية',
    tagEn: 'Oriental Ahwa',
    themeGradient: 'from-amber-950/90 via-stone-900/80 to-slate-950',
    borderGlow: 'border-orange-400/80 shadow-[0_0_35px_rgba(249,115,22,0.4)]',
    textColor: 'text-orange-300',
  },
  {
    id: 'ice_kingdom',
    nameAr: '❄️ مملكة الجليد والبلورات الزرقاء',
    nameEn: 'Frost Crystal Ice Citadel',
    descAr: 'قلعة الصقيع والرياح القطبية مع أحجار الياقوت الأزرق وجليد لا يذوب',
    descEn: 'Glacial sapphire throne, frostbound runes, and sparkling eternal icicles',
    image: '/board_skin_ice.jpg',
    icon: '❄️',
    tagAr: 'صقيع وجليد',
    tagEn: 'Frozen Realm',
    themeGradient: 'from-sky-950/90 via-blue-950/80 to-slate-950',
    borderGlow: 'border-sky-400/80 shadow-[0_0_35px_rgba(56,189,248,0.4)]',
    textColor: 'text-sky-300',
  },
  {
    id: 'ancient_temple',
    nameAr: '🏛️ حلبة أساطير التاريخ والفرسان',
    nameEn: 'Ancient Chronicles Arena',
    descAr: 'أعمدة المرمر الرومانية ودروع الفرسان ومدرجات التشجيع الحماسية',
    descEn: 'Colosseum marble pillars, champion shields, and legendary warrior spirits',
    image: '/board_skin_ancient.jpg',
    icon: '⚔️',
    tagAr: 'معارك وبطولات',
    tagEn: 'Historical Arena',
    themeGradient: 'from-stone-900/90 via-zinc-950/80 to-slate-950',
    borderGlow: 'border-amber-300/80 shadow-[0_0_35px_rgba(252,211,77,0.4)]',
    textColor: 'text-amber-200',
  },
  {
    id: 'cyber_arena',
    nameAr: '⚡ صالة النيون والسايبر المستقبلية',
    nameEn: 'Cyberpunk Neon Battleground',
    descAr: 'أضواء الليزر المتوهجة وشاشات الهولوجرام وأصوات التحدي الإلكترونية السريعة',
    descEn: 'Holographic interfaces, laser grids, synthwave pulses and hyper-speed action',
    image: '/iron_strike_cyber_stage.png',
    icon: '⚡',
    tagAr: 'نيون وسايبر',
    tagEn: 'Cyber Arena',
    themeGradient: 'from-emerald-950/90 via-slate-950/80 to-black',
    borderGlow: 'border-emerald-400/80 shadow-[0_0_35px_rgba(52,211,153,0.4)]',
    textColor: 'text-emerald-300',
  },
];

export function getRoomWallpaper(id?: string): RoomWallpaper {
  return ROOM_WALLPAPERS.find((w) => w.id === id) || ROOM_WALLPAPERS[0];
}
