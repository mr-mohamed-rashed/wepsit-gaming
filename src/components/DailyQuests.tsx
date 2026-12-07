'use client';

import { useEffect, useState } from 'react';
import {
  claimDailyLogin,
  completeDailyMatchQuest,
  claimCustomDailyQuest,
  recordDailyQuestProgress,
} from '@/app/actions/economyActions';
import { Profile, DailyQuest } from '@/lib/supabase';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function getQuestTimestamp(unlocked: string[], prefix: 'dq_claim' | 'dq_prog', questId: string): number {
  const tagPrefix = `${prefix}:${questId}:`;
  let latest = 0;
  for (const item of unlocked) {
    if (item.startsWith(tagPrefix)) {
      const ts = Number(item.slice(tagPrefix.length));
      if (Number.isFinite(ts) && ts > latest) {
        latest = ts;
      }
    }
  }
  return latest;
}

function formatRemainingTime(remainingMs: number, lang: 'ar' | 'en'): string {
  const clamped = Math.max(60 * 1000, remainingMs);
  const hours = Math.floor(clamped / (60 * 60 * 1000));
  const minutes = Math.ceil((clamped % (60 * 60 * 1000)) / (60 * 1000));
  if (lang === 'ar') {
    if (hours > 0 && minutes > 0 && hours < 24) {
      return `${hours} س ${minutes} د`;
    }
    if (hours > 0) {
      return `${hours} ساعة`;
    }
    return `${minutes} دقيقة`;
  }
  if (hours > 0 && minutes > 0 && hours < 24) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}

interface DailyQuestsProps {
  profile: Profile;
  dailyQuest: DailyQuest;
  onUpdate: (updatedProfile: Profile, updatedQuest: DailyQuest) => void;
  addToast: (message: string, type: 'success' | 'error' | 'warning') => void;
  lang?: 'ar' | 'en';
}

interface ExtraQuestDef {
  id: string;
  icon: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  requirementAr: string;
  requirementEn: string;
  reward: number;
  hasInviteShare?: boolean;
}

const EXTRA_QUESTS: ExtraQuestDef[] = [
  {
    id: 'invite_friends',
    icon: '🤝',
    titleAr: 'دعوة الأصدقاء للمنصة',
    titleEn: 'Invite Friends to Platform',
    descAr: 'انسخ رابط دعوتك وشاركه مع صديق واحصل على مكافأة كبرى',
    descEn: 'Share your invite link with a friend and claim a big bonus',
    requirementAr: 'شارك رابط الدعوة أولاً',
    requirementEn: 'Share invite link first',
    reward: 400,
    hasInviteShare: true,
  },
  {
    id: 'play_with_friends',
    icon: '👥',
    titleAr: 'اللعب مع الأصدقاء',
    titleEn: 'Play with Friends',
    descAr: 'ادخل غرفة مع صديق أو شارك كود طاولة اللعب',
    descEn: 'Play a match in a friend room or share a room code',
    requirementAr: 'ادخل غرفة أو شارك كود طاولة أولاً',
    requirementEn: 'Join a room or share code first',
    reward: 300,
  },
  {
    id: 'domino_ludo_challenge',
    icon: '🀄',
    titleAr: 'تحدي الدومينو ولودو اسبارك',
    titleEn: 'Dominoes & Ludo Sparks Challenge',
    descAr: 'العب جولة في الدومينو أو لودو اسبارك اليوم',
    descEn: 'Play a round in Dominoes or Ludo Sparks today',
    requirementAr: 'العب جولة دومينو أو لودو أولاً',
    requirementEn: 'Play Dominoes or Ludo first',
    reward: 200,
  },
  {
    id: 'arena_victory',
    icon: '🏆',
    titleAr: 'انتصار الصالة الذهبي',
    titleEn: 'Golden Arena Victory',
    descAr: 'حقق فوزاً في أي لعبة داخل المنصة',
    descEn: 'Win any match on the platform today',
    requirementAr: 'حقق فوزاً في أي لعبة أولاً',
    requirementEn: 'Win a match first',
    reward: 350,
  },
];

export default function DailyQuests({
  profile,
  dailyQuest,
  onUpdate,
  addToast,
  lang = 'ar',
}: DailyQuestsProps) {
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [loadingQuest, setLoadingQuest] = useState(false);
  const [loadingExtraId, setLoadingExtraId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const unlockedList = profile.unlocked_emotes || [];

  const loginDiffMs = nowMs - new Date(dailyQuest.last_login_claim).getTime();
  const loginAvailable = loginDiffMs >= TWENTY_FOUR_HOURS_MS;
  const loginRemainingMs = Math.max(0, TWENTY_FOUR_HOURS_MS - loginDiffMs);

  const matchLastClaim = getQuestTimestamp(unlockedList, 'dq_claim', 'daily_match');
  const matchProg = getQuestTimestamp(unlockedList, 'dq_prog', 'daily_match');
  const matchOnCooldown = matchLastClaim > 0 && nowMs - matchLastClaim < TWENTY_FOUR_HOURS_MS;
  const matchRemainingMs = Math.max(0, TWENTY_FOUR_HOURS_MS - (nowMs - matchLastClaim));
  const matchCompleted = !matchOnCooldown && matchProg > matchLastClaim && nowMs - matchProg < TWENTY_FOUR_HOURS_MS;

  const handleClaimLogin = async () => {
    setLoadingLogin(true);
    try {
      const res = await claimDailyLogin(profile.id);
      if (res.success && res.data) {
        addToast(res.message, 'success');
        onUpdate(res.data, { ...dailyQuest, last_login_claim: new Date().toISOString() });
      } else {
        addToast(res.message, 'warning');
      }
    } catch (err: any) {
      addToast(err.message || (lang === 'ar' ? 'فشلت عملية المطالبة.' : 'Claim failed.'), 'error');
    } finally {
      setLoadingLogin(false);
    }
  };

  const handleCompleteMatchQuest = async () => {
    setLoadingQuest(true);
    try {
      const res = await completeDailyMatchQuest(profile.id);
      if (res.success && res.data) {
        addToast(res.message, 'success');
        onUpdate(res.data, {
          ...dailyQuest,
          matches_played_today: dailyQuest.matches_played_today + 1,
        });
      } else {
        addToast(res.message, 'warning');
      }
    } catch (err: any) {
      addToast(err.message || (lang === 'ar' ? 'فشل إكمال المهمة.' : 'Failed to complete quest.'), 'error');
    } finally {
      setLoadingQuest(false);
    }
  };

  const markInviteCompleted = async () => {
    const res = await recordDailyQuestProgress(profile.id, ['invite_friends']);
    if (res.success && res.data) {
      onUpdate(res.data, dailyQuest);
    }
  };

  const handleShareInvite = async () => {
    if (typeof window === 'undefined') return;
    const inviteUrl = `${window.location.origin}/?ref=${encodeURIComponent(profile.id)}`;
    const text =
      lang === 'ar'
        ? `🎮 تعال العب معايا على منصة MYTHIC GAMES PORTAL! دومينو ولودو اسبارك وألعاب تحدي أونلاين:\n${inviteUrl}`
        : `🎮 Join me on MYTHIC GAMES PORTAL!\n${inviteUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'MYTHIC GAMES PORTAL', text, url: inviteUrl });
        await markInviteCompleted();
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      await markInviteCompleted();
      addToast(
        lang === 'ar' ? '✅ تم نسخ رابط دعوتك للأصدقاء!' : '✅ Invite link copied!',
        'success'
      );
    } catch {
      addToast(inviteUrl, 'success');
    }
  };

  const handleClaimExtra = async (q: ExtraQuestDef) => {
    setLoadingExtraId(q.id);
    try {
      const res = await claimCustomDailyQuest(
        profile.id,
        q.id,
        q.reward,
        lang === 'ar' ? q.titleAr : q.titleEn
      );
      if (res.success && res.data) {
        addToast(res.message, 'success');
        onUpdate(res.data, dailyQuest);
      } else {
        addToast(res.message, 'warning');
      }
    } catch (err: any) {
      addToast(err.message || (lang === 'ar' ? 'حدث خطأ.' : 'Error'), 'error');
    } finally {
      setLoadingExtraId(null);
    }
  };

  return (
    <section className="bg-white/[0.02] backdrop-blur-lg rounded-2xl p-4 sm:p-6 border border-amber-500/20 shadow-[0_0_15px_rgba(251,191,36,0.15)] space-y-4 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[150px] bg-amber-500/10 rounded-full blur-[80px] pointer-events-none" />

      <h3 className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400 flex items-center gap-2 relative z-10">
        <span>🎯</span>
        <span>{lang === 'ar' ? 'المهام اليومية والمكافآت الكبرى' : 'Daily Quests & Big Rewards'}</span>
      </h3>

      {/* 1. Daily Login Check-in (+250) */}
      <div className="bg-black/40 backdrop-blur-md rounded-xl p-4 border border-amber-500/35 relative z-10">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h4 className="font-bold text-slate-100 text-sm">
              🎁 {lang === 'ar' ? 'تسجيل الحضور اليومي' : 'Daily Check-in Reward'}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar' ? 'احصل على +250 عملة ذهبية مجاناً كل 24 ساعة' : 'Claim +250 gold coins every 24h'}
            </p>
          </div>
          <span className="text-sm text-amber-400 font-mono font-black">+250 🪙</span>
        </div>

        <button
          onClick={handleClaimLogin}
          disabled={!loginAvailable || loadingLogin}
          className={`w-full py-2.5 rounded-lg text-xs font-black transition-all flex items-center justify-center ${
            loginAvailable
              ? 'cursor-pointer bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-500 hover:to-orange-400 active:scale-95 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.4)]'
              : 'bg-black/50 text-slate-500 border border-slate-700/50 cursor-not-allowed'
          }`}
        >
          {loadingLogin ? (
            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
          ) : loginAvailable ? (
            lang === 'ar' ? '🎁 استلام مكافأة الحضور (+250 🪙)' : '🎁 Claim +250 🪙'
          ) : (
            lang === 'ar'
              ? `⏱️ تم الاستلام (تتجدد بعد ${formatRemainingTime(loginRemainingMs, lang)})`
              : `⏱️ Claimed (${formatRemainingTime(loginRemainingMs, lang)})`
          )}
        </button>
      </div>

      {/* 2. Daily Match Quest (+150) */}
      <div className="bg-black/40 backdrop-blur-md rounded-xl p-4 border border-indigo-500/30 relative z-10">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h4 className="font-bold text-slate-100 text-sm">
              ⚔️ {lang === 'ar' ? 'مهمة لعب مباراة يومية' : 'Daily Match Quest'}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar' ? 'العب مباراة يومياً للحصول على +150 عملة' : 'Play a match for +150 coins'}
            </p>
          </div>
          <span className="text-sm text-amber-400 font-mono font-black">+150 🪙</span>
        </div>

        <button
          onClick={handleCompleteMatchQuest}
          disabled={!matchCompleted || loadingQuest}
          className={`w-full mt-2 py-2.5 rounded-lg text-xs font-black transition-all flex items-center justify-center ${
            matchCompleted
              ? 'cursor-pointer bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-95 text-white shadow-[0_0_15px_rgba(99,102,241,0.4)]'
              : matchOnCooldown
              ? 'bg-black/50 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
              : 'bg-black/50 text-slate-400 border border-slate-700/60 cursor-not-allowed'
          }`}
        >
          {loadingQuest ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : matchOnCooldown ? (
            lang === 'ar'
              ? `⏱️ تم الاستلام (تتجدد بعد ${formatRemainingTime(matchRemainingMs, lang)})`
              : `⏱️ Claimed (${formatRemainingTime(matchRemainingMs, lang)})`
          ) : matchCompleted ? (
            lang === 'ar' ? '⚔️ استلام مكافأة المباراة (+150 🪙)' : '⚔️ Claim +150 🪙'
          ) : (
            lang === 'ar' ? '🔒 العب مباراة كاملة أولاً' : '🔒 Play a full match first'
          )}
        </button>
      </div>

      {/* 3..6 Extra Quests: Stacked vertically */}
      <div className="flex flex-col gap-3 relative z-10">
        {EXTRA_QUESTS.map((q) => {
          const lastClaim = getQuestTimestamp(unlockedList, 'dq_claim', q.id);
          const prog = getQuestTimestamp(unlockedList, 'dq_prog', q.id);
          const isOnCooldown = lastClaim > 0 && nowMs - lastClaim < TWENTY_FOUR_HOURS_MS;
          const remainingMs = Math.max(0, TWENTY_FOUR_HOURS_MS - (nowMs - lastClaim));
          const isCompleted = !isOnCooldown && prog > lastClaim && nowMs - prog < TWENTY_FOUR_HOURS_MS;
          const isBusy = loadingExtraId === q.id;
          return (
            <div
              key={q.id}
              className="bg-black/40 backdrop-blur-md rounded-xl p-4 border border-amber-500/25 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                    <span>{q.icon}</span>
                    <span>{lang === 'ar' ? q.titleAr : q.titleEn}</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {lang === 'ar' ? q.descAr : q.descEn}
                  </p>
                </div>
                <span className="text-xs sm:text-sm text-amber-400 font-mono font-black shrink-0">
                  +{q.reward} 🪙
                </span>
              </div>

              <div className="flex items-center gap-2">
                {q.hasInviteShare && (
                  <button
                    type="button"
                    onClick={() => void handleShareInvite()}
                    className="px-3 py-2 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/50 text-emerald-200 text-[11px] font-black cursor-pointer transition shrink-0"
                  >
                    📤 {lang === 'ar' ? 'مشاركة الرابط' : 'Share Link'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!isCompleted || isBusy}
                  onClick={() => void handleClaimExtra(q)}
                  className={`flex-1 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center ${
                    isCompleted
                      ? 'cursor-pointer bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 active:scale-95'
                      : isOnCooldown
                      ? 'bg-black/50 text-emerald-400 border border-emerald-500/30 cursor-not-allowed'
                      : 'bg-black/50 text-slate-400 border border-slate-700/60 cursor-not-allowed'
                  }`}
                >
                  {isBusy ? (
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  ) : isOnCooldown ? (
                    lang === 'ar'
                      ? `⏱️ تم الاستلام (تتجدد بعد ${formatRemainingTime(remainingMs, lang)})`
                      : `⏱️ Claimed (${formatRemainingTime(remainingMs, lang)})`
                  ) : isCompleted ? (
                    lang === 'ar' ? `🎁 استلام +${q.reward} 🪙` : `🎁 Claim +${q.reward} 🪙`
                  ) : (
                    lang === 'ar' ? `🔒 ${q.requirementAr}` : `🔒 ${q.requirementEn}`
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
