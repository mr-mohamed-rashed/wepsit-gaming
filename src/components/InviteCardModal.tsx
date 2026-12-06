'use client';

import React from 'react';
import { generateInviteCardBlob } from '@/lib/inviteCardCanvas';

export interface InviteCardData {
  roomId: string;
  gameKey: string;
  roomName: string;
  hostName: string;
  hostAvatar?: string;
  stake?: number;
  shareUrl: string;
  shareText: string;
  cardImageUrl: string;
}

const GAME_BADGE: Record<string, { icon: string; nameAr: string; nameEn: string }> = {
  ludo: { icon: '🎲', nameAr: 'لودو اسبارك', nameEn: 'Ludo Spark' },
  domino: { icon: '🁣', nameAr: 'دومينو', nameEn: 'Domino' },
  backgammon: { icon: '🪵', nameAr: 'طاولة', nameEn: 'Backgammon' },
  chess: { icon: '♟️', nameAr: 'شطرنج', nameEn: 'Chess' },
  uno: { icon: '🃏', nameAr: 'أونو', nameEn: 'UNO' },
  estimation: { icon: '🂡', nameAr: 'استيميشن', nameEn: 'Estimation' },
  billiards: { icon: '🎱', nameAr: 'بلياردو', nameEn: 'Billiards' },
  'cyber-arena': { icon: '⚔️', nameAr: 'سايبر أرينا', nameEn: 'Cyber Arena' },
  fighter: { icon: '🥊', nameAr: 'قتال الأبطال', nameEn: 'Hero Fighter' },
};

interface InviteCardModalProps {
  invite: InviteCardData;
  lang: 'ar' | 'en';
  onClose: () => void;
  onToast?: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

export default function InviteCardModal({ invite, lang, onClose, onToast }: InviteCardModalProps) {
  const badge = GAME_BADGE[invite.gameKey] || { icon: '🎮', nameAr: invite.gameKey, nameEn: invite.gameKey };

  const handleShareLink = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: lang === 'ar' ? `دعوة من ${invite.hostName} | ${badge.nameAr}` : `Invite from ${invite.hostName}`,
          text: invite.shareText,
          url: invite.shareUrl,
        });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(invite.shareText);
      onToast?.(lang === 'ar' ? '✅ تم نسخ رابط الدعوة!' : '✅ Invite link copied!', 'success');
      onClose();
    } catch {}
  };

  const handleShareImage = async () => {
    try {
      const blob = await generateInviteCardBlob({
        roomId: invite.roomId,
        gameTitle: lang === 'ar' ? badge.nameAr : badge.nameEn,
        gameIcon: badge.icon,
        roomName: invite.roomName,
        hostName: invite.hostName,
        hostAvatar: invite.hostAvatar,
        stake: invite.stake,
        lang,
      });
      if (!blob) return;
      const file = new File([blob], `invite-${invite.roomId}.png`, { type: 'image/png' });
      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: invite.roomName,
          text: invite.shareText,
          files: [file],
        });
        return;
      }
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `invite-${invite.roomId}.png`;
      a.click();
      URL.revokeObjectURL(dlUrl);
      onToast?.(lang === 'ar' ? '🖼️ تم حفظ صورة الدعوة!' : '🖼️ Invite image saved!', 'success');
    } catch {}
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invite.shareText);
      onToast?.(lang === 'ar' ? '✅ تم نسخ الدعوة!' : '✅ Invite copied!', 'success');
      onClose();
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-slate-900 border border-amber-500/40 shadow-[0_0_50px_rgba(245,158,11,0.25)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Visual Invitation Card */}
        <div className="relative p-5 bg-gradient-to-br from-[#0c1a36] via-[#101c3d] to-[#1a1033] border-b border-amber-500/25 text-center overflow-hidden">
          <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-amber-500/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-12 w-36 h-36 rounded-full bg-cyan-500/15 blur-2xl" />

          <div className="relative flex items-center justify-between mb-3">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-black text-amber-300">
              {badge.icon} {lang === 'ar' ? badge.nameAr : badge.nameEn}
            </span>
            {typeof invite.stake === 'number' && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-black text-emerald-300">
                🪙 {invite.stake}
              </span>
            )}
          </div>

          <div className="relative flex flex-col items-center gap-2.5 my-2">
            <div className="relative">
              <div className="absolute -inset-1 rounded-full bg-gradient-to-tr from-amber-400 via-yellow-300 to-cyan-400 opacity-80 blur-[2px]" />
              {invite.hostAvatar ? (
                <img
                  src={invite.hostAvatar}
                  alt={invite.hostName}
                  className="relative w-20 h-20 rounded-full object-cover border-2 border-slate-950"
                />
              ) : (
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-3xl font-black text-white border-2 border-slate-950">
                  {invite.hostName.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <div className="text-base font-black text-white">{invite.hostName}</div>
              <div className="text-xs font-bold text-amber-300/90">
                {lang === 'ar' ? 'يدعوك للعب على طاولة خاصة!' : 'Invites you to a private table!'}
              </div>
            </div>
          </div>

          <div className="relative mt-3 py-2 px-3 rounded-2xl bg-black/45 border border-slate-700/80 flex items-center justify-between text-xs">
            <span className="text-slate-400 font-bold truncate max-w-[160px]">{invite.roomName}</span>
            <span className="font-mono font-black text-cyan-300 tracking-widest">{invite.roomId}</span>
          </div>
        </div>

        {/* Share Buttons */}
        <div className="p-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleShareLink}
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black text-xs cursor-pointer active:scale-95"
            >
              📤 {lang === 'ar' ? 'مشاركة الرابط' : 'Share Link'}
            </button>
            <button
              type="button"
              onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(invite.shareText)}`, '_blank')}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer active:scale-95"
            >
              💬 {lang === 'ar' ? 'واتساب' : 'WhatsApp'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleShareImage}
              className="py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-black text-xs cursor-pointer active:scale-95"
            >
              🖼️ {lang === 'ar' ? 'مشاركة كصورة' : 'Share Image'}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs cursor-pointer active:scale-95"
            >
              📋 {lang === 'ar' ? 'نسخ النص' : 'Copy Text'}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 rounded-xl text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
          >
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
