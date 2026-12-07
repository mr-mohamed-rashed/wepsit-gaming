import { getProfile, getDailyQuest, updateProfile, updateDailyQuest } from '@/lib/supabaseServer';
import { Profile, DailyQuest, isRealSupabaseConfigured, supabaseAdmin, supabaseClient } from '@/lib/supabase';
import { ActionResponse } from './gameActions';

/**
 * Server Action: claimDailyLogin()
 * Checks if 24 hours have passed since 'last_login_claim'.
 * If yes, rewards user with +50 gold_coins and updates the timestamp.
 */
export async function claimDailyLogin(userId: string): Promise<ActionResponse> {
  try {
    const client = supabaseAdmin || supabaseClient;

    // 1. Try secure Postgres RPC function first (handles atomic update and bypasses RLS securely)
    if (isRealSupabaseConfigured && client) {
      try {
        const { data: rpcData, error: rpcError } = await client.rpc('claim_daily_bonus', {
          p_user_id: userId,
        });

        if (!rpcError && rpcData) {
          if (rpcData.success) {
            const updatedProfile = await getProfile(userId);
            return {
              success: true,
              message: rpcData.message || 'تم الحصول على مكافأة الدخول اليومي! حصلت على +50 عملة ذهبية! 🎉',
              data: updatedProfile,
            };
          } else {
            return {
              success: false,
              message: rpcData.message || 'المكافأة اليومية غير متاحة بعد.',
            };
          }
        }
      } catch (rpcErr) {
        // Fallback to standard flow if RPC is not installed in database yet
        console.warn('[claimDailyLogin] RPC fallback:', rpcErr);
      }
    }

    // 2. Standard server-action flow
    const dailyQuest = await getDailyQuest(userId);
    const lastClaimDate = new Date(dailyQuest.last_login_claim);
    const now = new Date();

    const diffMs = now.getTime() - lastClaimDate.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours < 24) {
      const remainingHours = Math.ceil(24 - diffHours);
      return {
        success: false,
        message: `المكافأة اليومية غير متاحة بعد. يرجى الانتظار ${remainingHours} ساعة.`,
      };
    }

    const profile = await getProfile(userId);

    const updatedProfile: Profile = {
      ...profile,
      gold_coins: profile.gold_coins + 250,
    };

    const updatedQuest: DailyQuest = {
      ...dailyQuest,
      last_login_claim: now.toISOString(),
    };

    await updateProfile(updatedProfile);
    await updateDailyQuest(updatedQuest);

    return {
      success: true,
      message: 'تم الحصول على مكافأة الدخول اليومي! حصلت على +250 عملة ذهبية! 🎉',
      data: updatedProfile,
    };
  } catch (err: any) {
    console.error('[claimDailyLogin Error]:', err);
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء معالجة المطالبة بمكافأة الدخول.',
    };
  }
}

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

function clearQuestStamps(unlocked: string[], prefix: 'dq_claim' | 'dq_prog', questId: string): string[] {
  const tagPrefix = `${prefix}:${questId}:`;
  const legacyPrefix = `dq_${questId}_`;
  return unlocked.filter((item) => !item.startsWith(tagPrefix) && !item.startsWith(legacyPrefix));
}

function setQuestTimestamp(
  unlocked: string[],
  prefix: 'dq_claim' | 'dq_prog',
  questId: string,
  ts: number
): string[] {
  const cleaned = clearQuestStamps(unlocked, prefix, questId);
  return [...cleaned, `${prefix}:${questId}:${ts}`];
}

function formatRemainingCooldownAr(remainingMs: number): string {
  if (remainingMs >= 60 * 60 * 1000) {
    const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
    return `${hours} ساعة`;
  }
  const minutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)));
  return `${minutes} دقيقة`;
}

/**
 * Server Action: recordDailyQuestProgress()
 * Marks one or more daily quests as completed for the current 24-hour cycle
 * so the player can claim their rewards.
 */
export async function recordDailyQuestProgress(
  userId: string,
  questIds: string[]
): Promise<ActionResponse> {
  try {
    if (!userId || questIds.length === 0) {
      return { success: false, message: 'No quest IDs provided.' };
    }

    const profile = await getProfile(userId);
    const now = Date.now();
    let unlocked = [...(profile.unlocked_emotes || [])];
    let changed = false;

    for (const questId of questIds) {
      const lastClaim = getQuestTimestamp(unlocked, 'dq_claim', questId);
      // Do not record progress while the quest is still on its 24h cooldown
      if (lastClaim > 0 && now - lastClaim < TWENTY_FOUR_HOURS_MS) {
        continue;
      }

      const existingProg = getQuestTimestamp(unlocked, 'dq_prog', questId);
      const alreadyCompletedInCycle =
        existingProg > lastClaim && now - existingProg < TWENTY_FOUR_HOURS_MS;

      if (!alreadyCompletedInCycle) {
        unlocked = setQuestTimestamp(unlocked, 'dq_prog', questId, now);
        changed = true;
      }
    }

    if (!changed) {
      return { success: true, message: 'Progress already recorded.', data: profile };
    }

    const updatedProfile: Profile = {
      ...profile,
      unlocked_emotes: unlocked,
    };

    await updateProfile(updatedProfile);

    return {
      success: true,
      message: 'تم تسجيل تقدم المهمة بنجاح!',
      data: updatedProfile,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء تسجيل تقدم المهمة.',
    };
  }
}

/**
 * Server Action: completeDailyMatchQuest()
 * Rewards users with +150 gold_coins for completing the daily objective of playing a match.
 * Requires actual match completion and renews every 24 hours.
 */
export async function completeDailyMatchQuest(userId: string): Promise<ActionResponse> {
  try {
    const profile = await getProfile(userId);
    const unlocked = profile.unlocked_emotes || [];
    const now = Date.now();

    const lastClaim = getQuestTimestamp(unlocked, 'dq_claim', 'daily_match');
    if (lastClaim > 0 && now - lastClaim < TWENTY_FOUR_HOURS_MS) {
      const remainingText = formatRemainingCooldownAr(TWENTY_FOUR_HOURS_MS - (now - lastClaim));
      return {
        success: false,
        message: `تم استلام مكافأة هذه المهمة بالفعل! تتجدد بعد ${remainingText}. ⏳`,
      };
    }

    const prog = getQuestTimestamp(unlocked, 'dq_prog', 'daily_match');
    const isCompleted = prog > lastClaim && now - prog < TWENTY_FOUR_HOURS_MS;
    if (!isCompleted) {
      return {
        success: false,
        message: 'يجب أن تلعب مباراة كاملة أولاً قبل استلام المكافأة! ⚔️',
      };
    }

    const dailyQuest = await getDailyQuest(userId);
    let nextUnlocked = clearQuestStamps(unlocked, 'dq_prog', 'daily_match');
    nextUnlocked = setQuestTimestamp(nextUnlocked, 'dq_claim', 'daily_match', now);

    const updatedProfile: Profile = {
      ...profile,
      gold_coins: profile.gold_coins + 150,
      unlocked_emotes: nextUnlocked,
    };

    const updatedQuest: DailyQuest = {
      ...dailyQuest,
      matches_played_today: dailyQuest.matches_played_today + 1,
    };

    await updateProfile(updatedProfile);
    await updateDailyQuest(updatedQuest);

    return {
      success: true,
      message: 'أحسنت! تم إكمال مهمة اللعب اليومية وحصلت على +150 عملة ذهبية! 🏆',
      data: updatedProfile,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء معالجة إكمال المهمة اليومية.',
    };
  }
}

/**
 * Server Action: claimCustomDailyQuest()
 * Persists daily custom quest completion (Invite Friends, Play with Friends, Domino/Ludo, Win Streak)
 * with 24-hour renewal and required task completion verification.
 */
export async function claimCustomDailyQuest(
  userId: string,
  questId: string,
  rewardCoins: number,
  questTitle: string
): Promise<ActionResponse> {
  try {
    const profile = await getProfile(userId);
    const unlocked = profile.unlocked_emotes || [];
    const now = Date.now();

    const lastClaim = getQuestTimestamp(unlocked, 'dq_claim', questId);
    if (lastClaim > 0 && now - lastClaim < TWENTY_FOUR_HOURS_MS) {
      const remainingText = formatRemainingCooldownAr(TWENTY_FOUR_HOURS_MS - (now - lastClaim));
      return {
        success: false,
        message: `تم استلام مكافأة هذه المهمة بالفعل! تتجدد بعد ${remainingText}. ⏳`,
      };
    }

    const prog = getQuestTimestamp(unlocked, 'dq_prog', questId);
    const isCompleted = prog > lastClaim && now - prog < TWENTY_FOUR_HOURS_MS;
    if (!isCompleted) {
      return {
        success: false,
        message: `لا يمكنك استلام مكافأة "${questTitle}" قبل إتمام المهمة أولاً! 🔒`,
      };
    }

    let nextUnlocked = clearQuestStamps(unlocked, 'dq_prog', questId);
    nextUnlocked = setQuestTimestamp(nextUnlocked, 'dq_claim', questId, now);

    const updatedProfile: Profile = {
      ...profile,
      gold_coins: profile.gold_coins + rewardCoins,
      unlocked_emotes: nextUnlocked,
    };

    await updateProfile(updatedProfile);

    return {
      success: true,
      message: `🎉 مبروك! أتممت "${questTitle}" وحصلت على +${rewardCoins} 🪙!`,
      data: updatedProfile,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء استلام مكافأة المهمة.',
    };
  }
}

/**
 * Test Helper Action: Reset economy and daily states
 */
export async function resetDailyQuestTime(userId: string): Promise<ActionResponse> {
  try {
    const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    
    await updateDailyQuest({
      user_id: userId,
      last_login_claim: yesterday,
      matches_played_today: 0,
    });

    return {
      success: true,
      message: 'تمت إعادة تعيين المهام اليومية ومطالبة الدخول بنجاح! يمكنك التجربة الآن.',
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message,
    };
  }
}

/**
 * Server Action: buyEmote()
 * Deducts gold coins and adds the specified premium emote to the user's profile.
 */
export async function buyEmote(userId: string, emoteId: string, cost: number): Promise<ActionResponse> {
  try {
    const profile = await getProfile(userId);

    if (profile.gold_coins < cost) {
      return {
        success: false,
        message: `ليس لديك عملات كافية لشراء هذا الرمز! تحتاج إلى ${cost} عملة.`,
      };
    }

    const unlocked = profile.unlocked_emotes || [];
    if (unlocked.includes(emoteId)) {
      return {
        success: false,
        message: 'لقد قمت بإلغاء قفل هذا الرمز بالفعل!',
      };
    }

    const updatedProfile: Profile = {
      ...profile,
      gold_coins: profile.gold_coins - cost,
      unlocked_emotes: [...unlocked, emoteId],
    };

    await updateProfile(updatedProfile);

    return {
      success: true,
      message: '🎉 تم شراء الرمز التعبيري بنجاح وإلغاء قفله!',
      data: updatedProfile,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء شراء الرمز التعبيري.',
    };
  }
}

/**
 * Server Action: unlockAndEquipGameItem()
 * Persists game skins/items & coins into the user's Supabase profile across all devices.
 */
export async function unlockAndEquipGameItem(
  userId: string,
  itemId: string | null,
  cost: number,
  equipKey?: string,
  equipVal?: string
): Promise<ActionResponse> {
  try {
    const profile = await getProfile(userId);
    const unlocked = profile.unlocked_emotes || [];
    const alreadyUnlocked = !itemId || unlocked.includes(itemId);

    if (!alreadyUnlocked && profile.gold_coins < cost) {
      return {
        success: false,
        message: `ليس لديك عملات كافية! تحتاج إلى ${cost} عملة.`,
      };
    }

    const nextUnlocked =
      itemId && !alreadyUnlocked ? [...unlocked, itemId] : unlocked;
    const nextEquipped = {
      ...(profile.equipped_items || {}),
      ...(equipKey && equipVal ? { [equipKey]: equipVal } : {}),
    };

    const updatedProfile: Profile = {
      ...profile,
      gold_coins: !alreadyUnlocked ? profile.gold_coins - cost : profile.gold_coins,
      unlocked_emotes: nextUnlocked,
      equipped_items: nextEquipped,
    };

    await updateProfile(updatedProfile);

    return {
      success: true,
      message: itemId && !alreadyUnlocked ? '🎉 تم الشراء وتفعيل المظهر بنجاح!' : '✅ تم تطبيق المظهر وحفظه بحسابك!',
      data: updatedProfile,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء حفظ العنصر.',
    };
  }
}
