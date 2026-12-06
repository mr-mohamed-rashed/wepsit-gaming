'use client';

import { useState, useEffect, useRef } from 'react';
import { Profile } from '@/lib/supabase';
import { joinQuickMatchQueue, buildInvitePayload, saveInviteToServer } from '@/lib/rooms';
import InviteCardModal, { InviteCardData } from './InviteCardModal';

export type QuickMatchGameKey = 'billiards' | 'cyber-arena' | 'fighter';

export interface QuickMatchConfig {
  gameKey: QuickMatchGameKey;
  mode: 'random' | 'invite' | 'bot';
  roomId: string;
  stake: number;
  isHost: boolean;
  opponentName?: string;
  opponentAvatar?: string;
  subMode?: '8-ball' | 'snooker';
}

interface QuickMatchModalProps {
  gameKey: QuickMatchGameKey;
  profile: Profile;
  lang?: 'ar' | 'en';
  onClose: () => void;
  onStartMatch: (config: QuickMatchConfig) => void;
  addToast: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

const GAME_META: Record<QuickMatchGameKey, { icon: string; titleAr: string; titleEn: string; descAr: string; descEn: string }> = {
  billiards: {
    icon: '🎱',
    titleAr: 'كيو ماستر — بلياردو & سنوكر',
    titleEn: 'Cue Master — 8-Ball & Snooker',
    descAr: 'تحدي مباشر 1 ضد 1 — ابحث عن خصم عشوائي أونلاين أو ادعُ صديقاً بكود الطاولة',
    descEn: 'Direct 1v1 duel — find a random online opponent or invite a friend with a room code',
  },
  'cyber-arena': {
    icon: '⚡',
    titleAr: 'حلبة السايبر (Cyber Arena)',
    titleEn: 'Cyber Arena',
    descAr: 'مبارزة سريعة 1 ضد 1 — دخول عشوائي فوري أو تحدي صديق بدعوة خاصة',
    descEn: 'Fast-paced 1v1 arena duel — random matchmaking or private friend invite',
  },
  fighter: {
    icon: '🥊',
    titleAr: 'ضربة الحديد (Iron Strike)',
    titleEn: 'Iron Strike',
    descAr: 'قتال أركيد 1 ضد 1 — تحدَّ لاعباً عشوائياً أو ادعُ صديقك للمواجهة',
    descEn: '1v1 arcade fighting — challenge a random opponent or invite a friend',
  },
};

export default function QuickMatchModal({
  gameKey,
  profile,
  lang = 'ar',
  onClose,
  onStartMatch,
  addToast,
}: QuickMatchModalProps) {
  const [tab, setTab] = useState<'random' | 'invite'>('random');
  const [inviteCardData, setInviteCardData] = useState<InviteCardData | null>(null);
  const [stake, setStake] = useState<number>(100);
  const [billiardsMode, setBilliardsMode] = useState<'8-ball' | 'snooker'>('8-ball');
  const [isSearching, setIsSearching] = useState(false);
  const [searchSeconds, setSearchSeconds] = useState(0);
  const [inviteCode, setInviteCode] = useState(() => {
    const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `${gameKey.slice(0, 3).toUpperCase()}-${rand}`;
  });
  const [joinCode, setJoinCode] = useState('');
  const queueCancelRef = useRef<(() => void) | null>(null);

  const meta = GAME_META[gameKey];

  useEffect(() => {
    return () => {
      queueCancelRef.current?.();
      queueCancelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isSearching) {
      setSearchSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setSearchSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isSearching]);

  const handleStartRandom = () => {
    if (profile.gold_coins < stake) {
      addToast(
        lang === 'ar' ? 'رصيدك غير كافٍ لهذا الرهان!' : 'Insufficient coins for this stake!',
        'error'
      );
      return;
    }

    setIsSearching(true);
    const { cancel } = joinQuickMatchQueue({
      gameKey,
      stake,
      self: {
        id: profile.id,
        username: profile.username,
        avatar: profile.avatar_url || '/laugh_emote.png',
      },
      onStatusChange: (status) => {
        if (status === 'offline') {
          // Realtime unavailable — start vs AI fallback cleanly
          setIsSearching(false);
          onStartMatch({
            gameKey,
            mode: 'bot',
            roomId: `solo-${gameKey}-${Date.now()}`,
            stake,
            isHost: true,
            subMode: gameKey === 'billiards' ? billiardsMode : undefined,
          });
        }
      },
      onMatched: (match) => {
        setIsSearching(false);
        addToast(
          lang === 'ar'
            ? `⚡ تم العثور على خصم: ${match.opponent.username}!`
            : `⚡ Opponent found: ${match.opponent.username}!`,
          'success'
        );
        onStartMatch({
          gameKey,
          mode: 'random',
          roomId: match.roomId,
          stake,
          isHost: match.isHost,
          opponentName: match.opponent.username,
          opponentAvatar: match.opponent.avatar,
          subMode: gameKey === 'billiards' ? billiardsMode : undefined,
        });
      },
    });
    queueCancelRef.current = cancel;
  };

  const handleCancelSearch = () => {
    queueCancelRef.current?.();
    queueCancelRef.current = null;
    setIsSearching(false);
  };

  const handlePlayVsBotNow = () => {
    handleCancelSearch();
    onStartMatch({
      gameKey,
      mode: 'bot',
      roomId: `bot-${gameKey}-${Date.now()}`,
      stake,
      isHost: true,
      subMode: gameKey === 'billiards' ? billiardsMode : undefined,
    });
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      addToast(
        lang === 'ar' ? `📋 تم نسخ كود الدعوة: ${inviteCode}` : `📋 Invite code copied: ${inviteCode}`,
        'success'
      );
    } catch {
      addToast(inviteCode, 'success');
    }
  };

  const handleStartHostInvite = () => {
    if (profile.gold_coins < stake) {
      addToast(
        lang === 'ar' ? 'رصيدك غير كافٍ لهذا الرهان!' : 'Insufficient coins for this stake!',
        'error'
      );
      return;
    }
    onStartMatch({
      gameKey,
      mode: 'invite',
      roomId: `inv-${inviteCode.trim().toUpperCase()}`,
      stake,
      isHost: true,
      subMode: gameKey === 'billiards' ? billiardsMode : undefined,
    });
  };

  const handleJoinFriendInvite = () => {
    const clean = joinCode.trim().toUpperCase();
    if (!clean) {
      addToast(lang === 'ar' ? 'أدخل كود الدعوة أولاً!' : 'Enter invite code first!', 'warning');
      return;
    }
    if (profile.gold_coins < stake) {
      addToast(
        lang === 'ar' ? 'رصيدك غير كافٍ لهذا الرهان!' : 'Insufficient coins for this stake!',
        'error'
      );
      return;
    }
    onStartMatch({
      gameKey,
      mode: 'invite',
      roomId: `inv-${clean}`,
      stake,
      isHost: false,
      subMode: gameKey === 'billiards' ? billiardsMode : undefined,
    });
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={() => {
        if (!isSearching) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-cyan-500/50 shadow-[0_0_50px_rgba(6,182,212,0.25)] p-5 sm:p-6 text-white space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-2xl shadow-lg">
              {meta.icon}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white">
                {lang === 'ar' ? meta.titleAr : meta.titleEn}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar' ? meta.descAr : meta.descEn}
              </p>
            </div>
          </div>
          {!isSearching && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* Mode Tabs: Random vs Invite */}
        <div className="grid grid-cols-2 gap-2 bg-slate-900/90 p-1 rounded-2xl border border-slate-800">
          <button
            type="button"
            disabled={isSearching}
            onClick={() => setTab('random')}
            className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              tab === 'random'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🎲 {lang === 'ar' ? 'لعب عشوائي (Random)' : 'Random Match'}
          </button>
          <button
            type="button"
            disabled={isSearching}
            onClick={() => setTab('invite')}
            className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              tab === 'invite'
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🤝 {lang === 'ar' ? 'دعوة صديق (Invite)' : 'Invite Friend'}
          </button>
        </div>

        {/* Billiards Sub-mode */}
        {gameKey === 'billiards' && (
          <div className="flex items-center justify-between gap-2 bg-slate-900/70 px-3 py-2 rounded-xl border border-slate-800">
            <span className="text-xs font-bold text-slate-300">
              {lang === 'ar' ? 'نوع الطاولة:' : 'Table Mode:'}
            </span>
            <div className="flex gap-1.5">
              {(['8-ball', 'snooker'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isSearching}
                  onClick={() => setBilliardsMode(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-black border cursor-pointer transition-all ${
                    billiardsMode === m
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  {m === '8-ball' ? '8-Ball Pool' : 'Snooker'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stake Selection */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>🪙 {lang === 'ar' ? 'قيمة الرهان:' : 'Match Stake:'}</span>
            <span className="text-amber-300">
              {lang === 'ar' ? `رصيدك: ${profile.gold_coins}` : `Balance: ${profile.gold_coins}`}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[50, 100, 250, 500, 1000].map((s) => (
              <button
                key={s}
                type="button"
                disabled={isSearching}
                onClick={() => setStake(s)}
                className={`py-1.5 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                  stake === s
                    ? 'bg-amber-500 border-amber-300 text-slate-950 shadow-md'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {s >= 1000 ? '1K' : s}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        {tab === 'random' ? (
          isSearching ? (
            <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/40 text-center space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full border-4 border-cyan-400 border-t-transparent animate-spin" />
              <div className="text-sm font-black text-cyan-300">
                {lang === 'ar'
                  ? `جاري البحث عن خصم أونلاين... (${searchSeconds}ث)`
                  : `Searching for online opponent... (${searchSeconds}s)`}
              </div>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'يتم البحث عن لاعب بنفس الرهان عبر السيرفر، أو يمكنك اللعب ضد الكمبيوتر فوراً.'
                  : 'Matching with a player at the same stake, or jump into a quick bot match.'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handlePlayVsBotNow}
                  className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  🎮 {lang === 'ar' ? 'العب ضد الكمبيوتر الآن' : 'Play vs AI Now'}
                </button>
                <button
                  type="button"
                  onClick={handleCancelSearch}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleStartRandom}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black text-sm shadow-[0_0_25px_rgba(6,182,212,0.35)] cursor-pointer transition-all active:scale-98"
              >
                ⚡ {lang === 'ar' ? `ابحث عن خصم عشوائي (${stake} 🪙)` : `Find Random Opponent (${stake} 🪙)`}
              </button>
              <button
                type="button"
                onClick={handlePlayVsBotNow}
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-all"
              >
                🎮 {lang === 'ar' ? 'لعب تدريبي سريع ضد الكمبيوتر' : 'Quick Practice vs AI'}
              </button>
            </div>
          )
        ) : (
          <div className="space-y-3 pt-1">
            {/* Create & Share Code */}
            <div className="p-3 rounded-2xl bg-slate-900/80 border border-amber-500/30 space-y-2">
              <div className="text-xs font-black text-amber-300">
                {lang === 'ar' ? '1. أنشئ طاولة وابعث الكود لصاحبك:' : '1. Create table & share code:'}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-slate-700 font-mono text-sm font-black text-center text-white tracking-widest">
                  {inviteCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 cursor-pointer"
                >
                  📋 {lang === 'ar' ? 'نسخ' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window === 'undefined') return;
                    const roomName = lang === 'ar' ? `طاولة ${profile.username}` : `${profile.username}'s Table`;
                    void saveInviteToServer({
                      code: inviteCode,
                      roomId: inviteCode,
                      gameKey,
                      roomName,
                      hostId: profile.id,
                      hostName: profile.username,
                      hostAvatar: profile.avatar_url || '',
                      stake,
                      maxPlayers: 2,
                    });
                    const payload = buildInvitePayload({
                      origin: window.location.origin,
                      roomId: inviteCode,
                      gameKey,
                      roomName,
                      hostName: profile.username,
                      hostAvatar: profile.avatar_url || '',
                      stake,
                      lang,
                    });
                    setInviteCardData(payload);
                  }}
                  className="px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-xs font-bold text-emerald-300 cursor-pointer"
                  title={lang === 'ar' ? 'بطاقة الدعوة والمشاركة' : 'Invite Card & Share'}
                >
                  📤 {lang === 'ar' ? 'دعوة' : 'Share'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleStartHostInvite}
                className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs cursor-pointer"
              >
                🚀 {lang === 'ar' ? 'افتح طاولة الدعوة وانتظر صديقك' : 'Open Invite Table'}
              </button>
            </div>

            {/* Join Friend Code */}
            <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="text-xs font-black text-slate-300">
                {lang === 'ar' ? '2. أو أدخل كود صديقك للانضمام فوراً:' : '2. Or enter friend code to join:'}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={lang === 'ar' ? 'مثال: BIL-7X9K2' : 'e.g. BIL-7X9K2'}
                  className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-slate-700 focus:border-cyan-400 outline-none font-mono text-xs text-white uppercase"
                />
                <button
                  type="button"
                  onClick={handleJoinFriendInvite}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'انضمام' : 'Join'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {inviteCardData && (
        <InviteCardModal
          invite={inviteCardData}
          lang={lang}
          onClose={() => setInviteCardData(null)}
          onToast={addToast}
        />
      )}
    </div>
  );
}
