'use client';

import React, { useState } from 'react';
import type { RoomPeer } from '@/lib/rooms';

export interface RoomGiftItem {
  id: string;
  emoji: string;
  labelAr: string;
  labelEn: string;
  price: number;
  gradient: string;
}

export const ROOM_GIFTS: RoomGiftItem[] = [
  { id: 'rose', emoji: '🌹', labelAr: 'وردة حمراء', labelEn: 'Red Rose', price: 10, gradient: 'from-rose-500/20 to-pink-600/20' },
  { id: 'coffee', emoji: '☕', labelAr: 'فنجان قهوة', labelEn: 'Arabic Coffee', price: 25, gradient: 'from-amber-600/20 to-yellow-700/20' },
  { id: 'heart', emoji: '💖', labelAr: 'قلب ذهبي', labelEn: 'Golden Heart', price: 50, gradient: 'from-pink-500/20 to-rose-500/20' },
  { id: 'crown', emoji: '👑', labelAr: 'تاج الملك', labelEn: 'Royal Crown', price: 150, gradient: 'from-amber-400/25 to-orange-500/25' },
  { id: 'rocket', emoji: '🚀', labelAr: 'صاروخ الحظ', labelEn: 'Lucky Rocket', price: 300, gradient: 'from-purple-500/25 to-indigo-600/25' },
  { id: 'diamond', emoji: '💎', labelAr: 'ألماسة نادرة', labelEn: 'Rare Diamond', price: 500, gradient: 'from-cyan-400/25 to-blue-600/25' },
  { id: 'car', emoji: '🏎️', labelAr: 'سيارة سباق', labelEn: 'Super Car', price: 1000, gradient: 'from-red-500/25 to-amber-500/25' },
  { id: 'castle', emoji: '🏰', labelAr: 'قصر الأساطير', labelEn: 'Mythic Castle', price: 2500, gradient: 'from-yellow-400/30 to-amber-600/30' },
];

interface RoomGiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  peers: RoomPeer[];
  selfId: string;
  userCoins: number;
  onSendGift: (gift: RoomGiftItem, targetPeer: RoomPeer | null) => void;
  lang?: 'ar' | 'en';
}

export function RoomGiftModal({
  isOpen,
  onClose,
  peers,
  selfId,
  userCoins,
  onSendGift,
  lang = 'ar',
}: RoomGiftModalProps) {
  const [selectedGift, setSelectedGift] = useState<RoomGiftItem>(ROOM_GIFTS[0]);
  const [selectedTargetId, setSelectedTargetId] = useState<string>('all');

  if (!isOpen) return null;

  const recipients = peers.filter((p) => p.id !== selfId);
  const targetPeer = recipients.find((p) => p.id === selectedTargetId) || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-gradient-to-b from-[#1e1b33] via-[#151326] to-[#0d0c18] border-t border-amber-400/40 p-5 pb-6 shadow-[0_-15px_50px_rgba(245,158,11,0.25)]"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20" />

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🎁</span>
            <h3 className="text-base font-extrabold text-white">
              {lang === 'ar' ? 'صندوق الهدايا' : 'Gift Box'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold">
              🪙 {userCoins.toLocaleString()}
            </span>
            <button
              onClick={onClose}
              className="h-7 w-7 rounded-full bg-white/10 text-slate-300 hover:bg-white/20 text-xs flex items-center justify-center"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Recipient Selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-3">
          <button
            onClick={() => setSelectedTargetId('all')}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
              selectedTargetId === 'all'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-white/5 text-slate-300 border-white/10'
            }`}
          >
            {lang === 'ar' ? '👥 للغرفة كلها' : '👥 Everyone'}
          </button>
          {recipients.map((peer) => (
            <button
              key={peer.id}
              onClick={() => setSelectedTargetId(peer.id)}
              className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                selectedTargetId === peer.id
                  ? 'bg-purple-600 text-white border-purple-300'
                  : 'bg-white/5 text-slate-300 border-white/10'
              }`}
            >
              <img
                src={peer.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(peer.username)}`}
                alt={peer.username}
                className="h-5 w-5 rounded-full object-cover"
              />
              <span>{peer.username}</span>
            </button>
          ))}
        </div>

        {/* Gifts Grid */}
        <div className="grid grid-cols-4 gap-2.5 mb-4">
          {ROOM_GIFTS.map((gift) => {
            const active = selectedGift.id === gift.id;
            return (
              <button
                key={gift.id}
                onClick={() => setSelectedGift(gift)}
                className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border transition-all bg-gradient-to-b ${gift.gradient} ${
                  active
                    ? 'border-amber-400 scale-105 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <span className="text-3xl">{gift.emoji}</span>
                <span className="text-[11px] font-bold text-white line-clamp-1">
                  {lang === 'ar' ? gift.labelAr : gift.labelEn}
                </span>
                <span className="text-[10px] font-extrabold text-amber-300">
                  🪙 {gift.price}
                </span>
              </button>
            );
          })}
        </div>

        {/* Send Button */}
        <button
          disabled={userCoins < selectedGift.price}
          onClick={() => {
            onSendGift(selectedGift, targetPeer);
            onClose();
          }}
          className="w-full py-3 rounded-2xl font-extrabold text-sm bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 text-white shadow-lg disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] transition"
        >
          {userCoins < selectedGift.price
            ? lang === 'ar'
              ? 'رصيدك لا يكفي'
              : 'Insufficient Coins'
            : lang === 'ar'
              ? `إرسال ${selectedGift.emoji} (${selectedGift.price} عملة)`
              : `Send ${selectedGift.emoji} (${selectedGift.price} coins)`}
        </button>
      </div>
    </div>
  );
}
