'use client';

import React, { useState } from 'react';
import { ROOM_WALLPAPERS, getRoomWallpaper } from '@/config/roomWallpapers';
import { getPlayerAvatar } from '@/lib/avatars';

export interface GiftLogEntry {
  id: string;
  senderName: string;
  targetName: string;
  emoji: string;
  label: string;
  price: number;
  ts: number;
}

interface RoomInfoSheetProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  roomName: string;
  hostName: string;
  hostAvatar: string;
  backgroundId: string;
  announcement: string;
  isHost: boolean;
  totalDiamonds: number;
  peakOnlineCount: number;
  openedMinutes: number;
  admins: Array<{ id: string; username: string; avatar?: string }>;
  giftHistory: GiftLogEntry[];
  onChangeBackground: (wallpaperId: string) => void;
  onUpdateRoomName: (newName: string) => void;
  onUpdateAnnouncement: (newAnnouncement: string) => void;
  onInvite: () => void;
  onShare: () => void;
  lang?: 'ar' | 'en';
}

/**
 * 👑 Room Info & Owner Center Sheet (mirrors Image 3 layout)
 * Opens when clicking the room cover/name in the header.
 */
export function RoomInfoSheet({
  isOpen,
  onClose,
  roomId,
  roomName,
  hostName,
  hostAvatar,
  backgroundId,
  announcement,
  isHost,
  totalDiamonds,
  peakOnlineCount,
  openedMinutes,
  admins,
  giftHistory,
  onChangeBackground,
  onUpdateRoomName,
  onUpdateAnnouncement,
  onInvite,
  onShare,
  lang = 'ar',
}: RoomInfoSheetProps) {
  const [subView, setSubView] = useState<'main' | 'decor' | 'gifts'>('main');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(roomName);
  const [editingAnnouncement, setEditingAnnouncement] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState(announcement);

  if (!isOpen) return null;

  const currentWallpaper = getRoomWallpaper(backgroundId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-[#1a1c26] border-t border-white/10 text-white shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside sheet */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          {subView !== 'main' ? (
            <button
              onClick={() => setSubView('main')}
              className="text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1"
            >
              <span>{lang === 'ar' ? '→ رجوع' : '← Back'}</span>
            </button>
          ) : (
            <button
              onClick={() => isHost && setSubView('decor')}
              className="text-slate-400 hover:text-white text-lg"
              title={lang === 'ar' ? 'إعدادات الغرفة' : 'Room Settings'}
            >
              ⚙️
            </button>
          )}
          <div className="h-1 w-10 rounded-full bg-white/20" />
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm font-bold px-2"
          >
            ✕
          </button>
        </div>

        {/* Sub-view: Room Decor / Wallpaper Picker */}
        {subView === 'decor' && (
          <div className="p-5 overflow-y-auto space-y-3">
            <h3 className="text-base font-extrabold text-white mb-2">
              🎨 {lang === 'ar' ? 'ديكور وخلفية الغرفة' : 'Room Decor & Wallpaper'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {ROOM_WALLPAPERS.map((wp) => {
                const active = wp.id === backgroundId;
                return (
                  <button
                    key={wp.id}
                    onClick={() => {
                      onChangeBackground(wp.id);
                      setSubView('main');
                    }}
                    className={`relative overflow-hidden rounded-2xl border text-right transition-all ${
                      active
                        ? 'border-amber-400 ring-2 ring-amber-400/50 scale-[1.02]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={wp.image}
                      alt={lang === 'ar' ? wp.nameAr : wp.nameEn}
                      className="h-24 w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                    <div className="absolute bottom-2 right-2 left-2">
                      <div className="text-xs font-bold text-white line-clamp-1">
                        {wp.icon} {lang === 'ar' ? wp.nameAr : wp.nameEn}
                      </div>
                      <div className="text-[10px] text-amber-300 font-semibold">
                        {lang === 'ar' ? wp.tagAr : wp.tagEn}
                      </div>
                    </div>
                    {active && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sub-view: Gift History */}
        {subView === 'gifts' && (
          <div className="p-5 overflow-y-auto space-y-2.5">
            <h3 className="text-base font-extrabold text-white mb-2">
              🎁 {lang === 'ar' ? 'سجل هدايا الغرفة' : 'Room Gift Log'}
            </h3>
            {giftHistory.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">
                {lang === 'ar' ? 'لا توجد هدايا مرسلة حتى الآن' : 'No gifts sent yet'}
              </div>
            ) : (
              giftHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl bg-white/5 border border-white/10 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{item.emoji}</span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        {item.senderName} ← {item.targetName}
                      </div>
                      <div className="text-[10px] text-slate-400">{item.label}</div>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-amber-300">
                    +{item.price} 🪙
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Main Sheet View (Mirrors Image 3) */}
        {subView === 'main' && (
          <div className="px-5 pb-6 overflow-y-auto space-y-4">
            {/* Room Identity Row */}
            <div className="flex items-center gap-3.5 pt-1">
              <div className="relative h-16 w-16 shrink-0 rounded-2xl overflow-hidden border-2 border-amber-400/60 shadow-lg">
                <img
                  src={getPlayerAvatar(hostName, hostAvatar)}
                  alt={roomName}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] text-center py-0.5 text-slate-200">
                  {lang === 'ar' ? 'غلاف الغرفة' : 'Cover'}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="w-full rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-sm font-bold text-white focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        if (nameDraft.trim()) onUpdateRoomName(nameDraft.trim());
                        setEditingName(false);
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-500 text-xs font-bold"
                    >
                      ✓
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-white truncate">{roomName}</h2>
                    {isHost && (
                      <button
                        onClick={() => {
                          setNameDraft(roomName);
                          setEditingName(true);
                        }}
                        className="text-slate-400 hover:text-white text-xs"
                      >
                        ✏️
                      </button>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                  <span>🇪🇬</span>
                  <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-[10px] font-bold">
                    💎 {lang === 'ar' ? 'حفلة' : 'Party'}
                  </span>
                  <span className="font-mono text-[11px]">ID {roomId.slice(-7)}</span>
                </div>
              </div>
            </div>

            {/* Admins / VIP Strip */}
            <div className="flex items-center gap-2 overflow-x-auto py-1.5 border-y border-white/10 text-xs text-slate-300">
              <span className="shrink-0 text-amber-300 font-bold">👑 {hostName}</span>
              {admins.map((a) => (
                <span key={a.id} className="shrink-0 px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
                  {a.username}
                </span>
              ))}
            </div>

            {/* Owner Center (مركز صاحب الغرفة) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">
                  {lang === 'ar' ? 'مركز صاحب الغرفة' : 'Room Owner Center'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-600/30 text-purple-300 text-[10px] font-bold">
                  {lang === 'ar' ? 'بيان أكثر ‹' : 'More ›'}
                </span>
              </div>

              {/* 2 Highlight Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-gradient-to-br from-orange-600/90 to-amber-700/80 p-3 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/90">
                    {lang === 'ar' ? 'التقسيم لصاحب الغرفة' : 'Host Share'}
                  </span>
                  <span className="text-lg font-extrabold text-white">20%</span>
                </div>
                <div className="rounded-xl bg-gradient-to-br from-teal-600/90 to-cyan-700/80 p-3 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white/90">
                    {lang === 'ar' ? 'حالة الغرفة' : 'Room Status'}
                  </span>
                  <span className="text-sm font-extrabold text-white">
                    {lang === 'ar' ? 'نشطة ✓' : 'Live ✓'}
                  </span>
                </div>
              </div>

              {/* 3 Stat Boxes */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#11131a] border border-white/5 p-3 text-center">
                  <div className="text-[10px] text-slate-400 mb-1">
                    {lang === 'ar' ? 'الألماس المستلم' : 'Diamonds'}
                  </div>
                  <div className="text-base font-extrabold text-white">{totalDiamonds}</div>
                </div>
                <div className="rounded-xl bg-[#11131a] border border-white/5 p-3 text-center">
                  <div className="text-[10px] text-slate-400 mb-1">
                    {lang === 'ar' ? 'أقصى عدد متصلين' : 'Peak Online'}
                  </div>
                  <div className="text-base font-extrabold text-white">{peakOnlineCount}</div>
                </div>
                <div className="rounded-xl bg-[#11131a] border border-white/5 p-3 text-center">
                  <div className="text-[10px] text-slate-400 mb-1">
                    {lang === 'ar' ? 'وقت الافتتاح (د)' : 'Open (min)'}
                  </div>
                  <div className="text-base font-extrabold text-white">{openedMinutes}</div>
                </div>
              </div>
            </div>

            {/* Menu Rows: Decor & Gift History */}
            <div className="divide-y divide-white/10 rounded-2xl bg-white/[0.03] border border-white/5">
              <button
                onClick={() => setSubView('decor')}
                className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition"
              >
                <span className="text-sm font-bold text-white">
                  {lang === 'ar' ? 'ديكور الغرفة' : 'Room Decor'}
                </span>
                <div className="flex items-center gap-2">
                  <img
                    src={currentWallpaper.image}
                    alt={currentWallpaper.nameAr}
                    className="h-9 w-9 rounded-lg object-cover border border-white/20"
                  />
                  <span className="text-slate-400">‹</span>
                </div>
              </button>

              <button
                onClick={() => setSubView('gifts')}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-white/5 transition"
              >
                <span className="text-sm font-bold text-white">
                  {lang === 'ar' ? 'سجل هدايا الغرفة' : 'Room Gift Log'}
                </span>
                <div className="flex items-center gap-2 text-slate-400 text-xs">
                  <span>{giftHistory.length}</span>
                  <span>‹</span>
                </div>
              </button>
            </div>

            {/* Announcement Section */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/5 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-bold text-white">
                  {lang === 'ar' ? 'إعلان' : 'Announcement'}
                </span>
                {isHost && (
                  <button
                    onClick={() => {
                      setAnnouncementDraft(announcement);
                      setEditingAnnouncement((v) => !v);
                    }}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    ✏️
                  </button>
                )}
              </div>
              {editingAnnouncement ? (
                <div className="flex gap-2 mt-2">
                  <input
                    value={announcementDraft}
                    onChange={(e) => setAnnouncementDraft(e.target.value)}
                    placeholder={lang === 'ar' ? 'اكتب إعلان الغرفة...' : 'Write room announcement...'}
                    className="flex-1 rounded-xl bg-white/10 border border-white/20 px-3 py-1.5 text-xs text-white focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      onUpdateAnnouncement(announcementDraft);
                      setEditingAnnouncement(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 text-xs font-bold"
                  >
                    {lang === 'ar' ? 'حفظ' : 'Save'}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-400 leading-relaxed">
                  {announcement || (lang === 'ar' ? 'لا يوجد إعلان' : 'No announcement')}
                </p>
              )}
            </div>

            {/* Bottom Buttons: Share + Invite */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={onShare}
                className="py-3 rounded-full bg-white text-slate-900 font-extrabold text-sm flex items-center justify-center gap-1.5 hover:bg-slate-100 transition"
              >
                <span>↪</span>
                <span>{lang === 'ar' ? 'مشاركة' : 'Share'}</span>
              </button>
              <button
                onClick={onInvite}
                className="py-3 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 hover:opacity-95 transition"
              >
                <span>+</span>
                <span>{lang === 'ar' ? 'دعوة' : 'Invite'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
