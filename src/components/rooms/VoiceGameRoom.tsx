'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Profile } from '@/lib/supabase';
import {
  joinRoom,
  isRealtimeConfigured,
  RoomHandle,
  RoomPeer,
  RoomEvent,
  saveRoomToServer,
  loadRoomLocal,
} from '@/lib/rooms';
import { getRoomWallpaper } from '@/components/CafeRoomModal';
import { GameConfig } from '@/config/gamesConfig';
import { PlayStationIcon } from './PlayStationIcon';
import { RoomGamesDrawer } from './RoomGamesDrawer';
import { RoomGiftModal, RoomGiftItem } from './RoomGiftModal';
import { RoomInfoSheet, GiftLogEntry } from './RoomInfoSheet';

export interface VoiceGameRoomProps {
  roomId: string;
  initialRoomName: string;
  initialBackgroundId?: string;
  initialAnnouncement?: string;
  hostId: string;
  hostName: string;
  hostAvatar?: string;
  profile: Profile;
  onExit: () => void;
  onLaunchGame: (game: GameConfig, roomContext: { roomId: string; roomName: string; backgroundId: string }) => void;
  onCoinsChange?: (newCoins: number) => void;
  addToast: (msg: string, type: 'success' | 'error' | 'warning') => void;
  lang?: 'ar' | 'en';
}

interface MicSeatOccupant {
  id: string;
  username: string;
  avatar: string;
  isMuted: boolean;
}

interface ChatMessageItem {
  id: string;
  category: 'chat' | 'gift' | 'system';
  senderName?: string;
  text: string;
  ts: number;
}

const TOTAL_MIC_SLOTS = 9; // 0 (Host) + 1..8
const QUICK_EMOJIS = ['😂', '🔥', '❤️', '👏', '🎉', '👑', '😎', '🥳'];

export function VoiceGameRoom({
  roomId,
  initialRoomName,
  initialBackgroundId = 'cosmic',
  initialAnnouncement = '',
  hostId,
  hostName,
  hostAvatar = '',
  profile,
  onExit,
  onLaunchGame,
  onCoinsChange,
  addToast,
  lang = 'ar',
}: VoiceGameRoomProps) {
  const isHost = profile.id === hostId;
  // Unique per tab/device so two devices logged into the same account can still talk!
  const sessionPeerId = useMemo(
    () => `${profile.id}__${Math.random().toString(36).slice(2, 7)}`,
    [profile.id]
  );
  const realtimeReady = useMemo(() => isRealtimeConfigured(), []);

  // ─── Room Visual & Metadata State ───────────────────────────
  const [roomName, setRoomName] = useState(initialRoomName);
  const [backgroundId, setBackgroundId] = useState(initialBackgroundId);
  const [announcement, setAnnouncement] = useState(initialAnnouncement);
  const [compactMicBar, setCompactMicBar] = useState(false);

  // ─── Connection & Peers ─────────────────────────────────────
  const [isConnected, setIsConnected] = useState(false);
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [peakOnlineCount, setPeakOnlineCount] = useState(1);
  const [micSeats, setMicSeats] = useState<Record<number, MicSeatOccupant | null>>({});
  const [myMicSeat, setMyMicSeat] = useState<number | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(true);
  const [micMode, setMicMode] = useState<'all' | 'approval'>('all');

  // ─── Chat, Gifts & Progress ─────────────────────────────────
  const [chatTab, setChatTab] = useState<'all' | 'gift' | 'system'>('all');
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => [
    {
      id: 'sys-welcome',
      category: 'system',
      text:
        lang === 'ar'
          ? 'رسالة النظام: مرحباً بك في غرفة الدردشة الصوتية! يرجى الالتزام بالاحترام المتبادل والاستمتاع بالألعاب مع الأصدقاء.'
          : 'System: Welcome to the voice & game room! Please be respectful and enjoy playing together.',
      ts: Date.now(),
    },
    ...(initialAnnouncement
      ? [
          {
            id: 'sys-announce',
            category: 'system' as const,
            text: `📢 ${initialAnnouncement}`,
            ts: Date.now(),
          },
        ]
      : []),
  ]);
  const [chatInput, setChatInput] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [giftHistory, setGiftHistory] = useState<GiftLogEntry[]>([]);
  const [totalDiamonds, setTotalDiamonds] = useState(0);
  const [rocketProgress, setRocketProgress] = useState(0);
  const [floatingGift, setFloatingGift] = useState<{ emoji: string; text: string } | null>(null);

  // ─── Modals & Drawers ───────────────────────────────────────
  const [showInfoSheet, setShowInfoSheet] = useState(false);
  const [showGamesDrawer, setShowGamesDrawer] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const [openedMinutes, setOpenedMinutes] = useState(0);

  const roomRef = useRef<RoomHandle | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Update opened minutes timer
  useEffect(() => {
    const id = setInterval(() => {
      setOpenedMinutes(Math.floor((Date.now() - openedAt) / 60000));
    }, 30000);
    return () => clearInterval(id);
  }, [openedAt]);

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chatTab]);

  // ─── Connect to Unified Room System ─────────────────────────
  useEffect(() => {
    const handle = joinRoom({
      gameKey: 'ludo',
      roomId,
      self: {
        id: sessionPeerId,
        username: profile.username,
        avatar: profile.avatar_url || '',
        isHost,
        isMuted: true,
        role: 'player',
        micSeat: null,
        joinedAt: Date.now(),
      },
      onConnectionChange: setIsConnected,
      onPresenceSync: (syncedPeers) => {
        setPeers(syncedPeers);
        setPeakOnlineCount((prev) => Math.max(prev, syncedPeers.length));

        // Rebuild mic seats from peers' presence
        setMicSeats((prev) => {
          const nextSeats: Record<number, MicSeatOccupant | null> = {};
          for (const p of syncedPeers) {
            if (typeof p.micSeat === 'number' && p.micSeat >= 0 && p.micSeat < TOTAL_MIC_SLOTS) {
              nextSeats[p.micSeat] = {
                id: p.id,
                username: p.username,
                avatar: p.avatar,
                isMuted: p.isMuted !== false,
              };
            }
          }
          // Keep my local optimistic seat if server hasn't echoed it yet
          for (const [idxStr, occ] of Object.entries(prev)) {
            const idx = Number(idxStr);
            if (occ?.id === sessionPeerId && !nextSeats[idx]) {
              nextSeats[idx] = occ;
            }
          }
          return nextSeats;
        });
      },
      onEvent: (ev: RoomEvent) => {
        if (ev.type === 'voice_seat') {
          setMicSeats((prev) => {
            const next = { ...prev };
            for (const key of Object.keys(next)) {
              const k = Number(key);
              if (next[k]?.id === ev.senderId) next[k] = null;
            }
            if (ev.seatIndex >= 0 && ev.seatIndex < TOTAL_MIC_SLOTS) {
              next[ev.seatIndex] = {
                id: ev.senderId,
                username: ev.username,
                avatar: ev.avatar,
                isMuted: ev.isMuted,
              };
            }
            return next;
          });
        } else if (ev.type === 'chat_msg') {
          setMessages((prev) => [
            ...prev.slice(-80),
            {
              id: `${ev.senderId}-${ev.ts}`,
              category: 'chat',
              senderName: ev.senderName,
              text: ev.text,
              ts: ev.ts,
            },
          ]);
        } else if (ev.type === 'gift_sent') {
          setTotalDiamonds((d) => d + ev.price);
          setRocketProgress((p) => (p + Math.max(5, Math.round(ev.price / 20))) % 100);
          setGiftHistory((prev) => [
            {
              id: `gift-${Date.now()}-${Math.random()}`,
              senderName: ev.senderName,
              targetName: ev.targetColor || (lang === 'ar' ? 'الغرفة' : 'Room'),
              emoji: ev.emoji,
              label: ev.label,
              price: ev.price,
              ts: Date.now(),
            },
            ...prev.slice(0, 49),
          ]);
          setMessages((prev) => [
            ...prev.slice(-80),
            {
              id: `g-${Date.now()}-${Math.random()}`,
              category: 'gift',
              text:
                lang === 'ar'
                  ? `🎁 أرسل ${ev.senderName} ${ev.emoji} ${ev.label} (${ev.price} عملة)`
                  : `🎁 ${ev.senderName} sent ${ev.emoji} ${ev.label} (${ev.price} coins)`,
              ts: Date.now(),
            },
          ]);
          setFloatingGift({
            emoji: ev.emoji,
            text: `${ev.senderName} ${ev.emoji}`,
          });
          setTimeout(() => setFloatingGift(null), 2600);
        } else if (ev.type === 'room_config') {
          if (ev.boardSkin) setBackgroundId(ev.boardSkin);
          if (typeof ev.roomName === 'string') setRoomName(ev.roomName);
          if (typeof ev.announcement === 'string') setAnnouncement(ev.announcement);
        } else if (ev.type === 'mic_request') {
          if (isHost) {
            setMessages((prev) => [
              ...prev.slice(-80),
              {
                id: `mr-${Date.now()}`,
                category: 'system',
                text:
                  lang === 'ar'
                    ? `✋ ${ev.username} يطلب الصعود على المايك رقم ${ev.slotIndex}`
                    : `✋ ${ev.username} requested mic #${ev.slotIndex}`,
                ts: Date.now(),
              },
            ]);
          }
        }
      },
    });

    roomRef.current = handle;
    return () => {
      handle.leave();
      roomRef.current = null;
    };
  }, [roomId, sessionPeerId, profile.username, profile.avatar_url, isHost, lang]);

  // ─── Actions ────────────────────────────────────────────────
  const handleSeatClick = async (slotIndex: number) => {
    const occupant = micSeats[slotIndex];

    // If I'm already on this seat -> step down
    if (myMicSeat === slotIndex) {
      setMyMicSeat(null);
      setIsMicMuted(true);
      setMicSeats((prev) => ({ ...prev, [slotIndex]: null }));
      await roomRef.current?.voice.setMicEnabled(false);
      await roomRef.current?.updatePresence({ micSeat: null, isMuted: true });
      await roomRef.current?.sendEvent({
        type: 'voice_seat',
        senderId: sessionPeerId,
        username: profile.username,
        avatar: profile.avatar_url || '',
        seatIndex: -1,
        isMuted: true,
      });
      return;
    }

    // Empty seat -> take it (or request if approval mode and not host)
    if (!occupant) {
      if (slotIndex === 0 && !isHost) {
        addToast(
          lang === 'ar' ? 'المقعد 0 مخصص لصاحب الغرفة فقط 👑' : 'Seat 0 is reserved for the Room Host 👑',
          'warning'
        );
        return;
      }
      if (micMode === 'approval' && !isHost) {
        await roomRef.current?.sendEvent({
          type: 'mic_request',
          senderId: sessionPeerId,
          username: profile.username,
          avatar: profile.avatar_url || '',
          slotIndex,
        });
        addToast(lang === 'ar' ? 'تم إرسال طلب المايك لصاحب الغرفة ✋' : 'Mic request sent ✋', 'success');
        return;
      }

      // Optimistic UI update immediately so user sees movement right away!
      const prevSeat = myMicSeat;
      setMyMicSeat(slotIndex);
      setMicSeats((prev) => {
        const next = { ...prev };
        if (prevSeat !== null) next[prevSeat] = null;
        next[slotIndex] = {
          id: sessionPeerId,
          username: profile.username,
          avatar: profile.avatar_url || '',
          isMuted: false,
        };
        return next;
      });

      const enabled = await roomRef.current?.voice.setMicEnabled(true);
      const muted = !enabled;
      setIsMicMuted(muted);
      setMicSeats((prev) => ({
        ...prev,
        [slotIndex]: {
          id: sessionPeerId,
          username: profile.username,
          avatar: profile.avatar_url || '',
          isMuted: muted,
        },
      }));
      await roomRef.current?.updatePresence({ micSeat: slotIndex, isMuted: muted });
      await roomRef.current?.sendEvent({
        type: 'voice_seat',
        senderId: sessionPeerId,
        username: profile.username,
        avatar: profile.avatar_url || '',
        seatIndex: slotIndex,
        isMuted: muted,
      });
      return;
    }

    // Occupied by someone else -> Host can show info
    if (isHost && occupant.id !== sessionPeerId) {
      addToast(
        lang === 'ar' ? `المقعد مشغول بواسطة ${occupant.username}` : `Seat occupied by ${occupant.username}`,
        'warning'
      );
    }
  };

  const toggleMyMic = async () => {
    if (myMicSeat === null) {
      // Auto take first free seat (1..8, or 0 for host)
      const startIdx = isHost ? 0 : 1;
      let freeIdx = -1;
      for (let i = startIdx; i < TOTAL_MIC_SLOTS; i++) {
        if (!micSeats[i]) {
          freeIdx = i;
          break;
        }
      }
      if (freeIdx === -1) {
        addToast(lang === 'ar' ? 'جميع المايكات مشغولة حالياً' : 'All mic seats are occupied', 'warning');
        return;
      }
      await handleSeatClick(freeIdx);
      return;
    }

    const nextMuted = !isMicMuted;
    const enabled = await roomRef.current?.voice.setMicEnabled(!nextMuted);
    const finalMuted = nextMuted || !enabled;
    setIsMicMuted(finalMuted);
    setMicSeats((prev) => ({
      ...prev,
      [myMicSeat]: prev[myMicSeat]
        ? { ...prev[myMicSeat]!, isMuted: finalMuted }
        : prev[myMicSeat],
    }));
    await roomRef.current?.updatePresence({ isMuted: finalMuted });
    await roomRef.current?.sendEvent({
      type: 'voice_seat',
      senderId: sessionPeerId,
      username: profile.username,
      avatar: profile.avatar_url || '',
      seatIndex: myMicSeat,
      isMuted: finalMuted,
    });
  };

  const handleSendChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    const ts = Date.now();

    setMessages((prev) => [
      ...prev.slice(-80),
      {
        id: `self-${ts}`,
        category: 'chat',
        senderName: profile.username,
        text,
        ts,
      },
    ]);

    await roomRef.current?.sendEvent({
      type: 'chat_msg',
      senderId: profile.id,
      senderName: profile.username,
      text,
      ts,
    });
  };

  const handleSendGift = async (gift: RoomGiftItem, targetPeer: RoomPeer | null) => {
    if (profile.gold_coins < gift.price) {
      addToast(lang === 'ar' ? 'رصيدك لا يكفي' : 'Insufficient coins', 'error');
      return;
    }

    const newBalance = profile.gold_coins - gift.price;
    onCoinsChange?.(newBalance);

    const targetLabel = targetPeer
      ? targetPeer.username
      : lang === 'ar'
        ? 'الجميع'
        : 'Everyone';
    const giftLabel = lang === 'ar' ? gift.labelAr : gift.labelEn;

    setTotalDiamonds((d) => d + gift.price);
    setRocketProgress((p) => (p + Math.max(5, Math.round(gift.price / 20))) % 100);
    setGiftHistory((prev) => [
      {
        id: `g-${Date.now()}`,
        senderName: profile.username,
        targetName: targetLabel,
        emoji: gift.emoji,
        label: giftLabel,
        price: gift.price,
        ts: Date.now(),
      },
      ...prev,
    ]);
    setMessages((prev) => [
      ...prev.slice(-80),
      {
        id: `g-self-${Date.now()}`,
        category: 'gift',
        text:
          lang === 'ar'
            ? `🎁 أرسلت ${gift.emoji} ${giftLabel} إلى ${targetLabel}`
            : `🎁 You sent ${gift.emoji} ${giftLabel} to ${targetLabel}`,
        ts: Date.now(),
      },
    ]);

    await roomRef.current?.sendEvent({
      type: 'gift_sent',
      senderId: profile.id,
      senderName: profile.username,
      targetId: targetPeer?.id,
      targetColor: targetLabel,
      giftId: gift.id,
      emoji: gift.emoji,
      label: giftLabel,
      price: gift.price,
    });
  };

  const persistOwnerMeta = (patch: { name?: string; backgroundId?: string; announcement?: string }) => {
    if (!isHost) return;
    const existing = loadRoomLocal(profile.id, 'ludo');
    void saveRoomToServer({
      id: roomId,
      gameKey: 'ludo',
      name: patch.name ?? roomName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      stake: existing?.stake ?? 50,
      maxPlayers: existing?.maxPlayers ?? 4,
      isOpen: existing?.isOpen ?? true,
      roomLevel: existing?.roomLevel ?? 1,
      roomXp: existing?.roomXp ?? 0,
      roomMatches: existing?.roomMatches ?? 0,
      bannedIds: existing?.bannedIds ?? [],
      backgroundId: patch.backgroundId ?? backgroundId,
      announcement: patch.announcement ?? announcement,
      updatedAt: Date.now(),
    });
  };

  const handleChangeBackground = async (wpId: string) => {
    setBackgroundId(wpId);
    persistOwnerMeta({ backgroundId: wpId });
    await roomRef.current?.sendEvent({
      type: 'room_config',
      senderId: profile.id,
      boardSkin: wpId,
      playerCount: 4,
    });
    addToast(lang === 'ar' ? '🎨 تم تغيير خلفية الغرفة' : '🎨 Room background updated', 'success');
  };

  const handleUpdateRoomName = async (newName: string) => {
    setRoomName(newName);
    persistOwnerMeta({ name: newName });
    await roomRef.current?.sendEvent({
      type: 'room_config',
      senderId: profile.id,
      roomName: newName,
      playerCount: 4,
    });
  };

  const handleUpdateAnnouncement = async (newAnn: string) => {
    setAnnouncement(newAnn);
    persistOwnerMeta({ announcement: newAnn });
    await roomRef.current?.sendEvent({
      type: 'room_config',
      senderId: profile.id,
      announcement: newAnn,
      playerCount: 4,
    });
    if (newAnn.trim()) {
      setMessages((prev) => [
        ...prev,
        { id: `ann-${Date.now()}`, category: 'system', text: `📢 ${newAnn}`, ts: Date.now() },
      ]);
    }
  };

  const handleShareOrInvite = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      const url = new URL(window.location.origin + window.location.pathname);
      url.searchParams.set('room', roomId);
      url.searchParams.set('host', hostId);
      url.searchParams.set('hostName', hostName);
      url.searchParams.set('roomName', roomName);
      url.searchParams.set('bg', backgroundId);
      void navigator.clipboard.writeText(url.toString());
    }
    addToast(lang === 'ar' ? '🔗 تم نسخ رابط الدعوة للغرفة!' : '🔗 Room invite link copied!', 'success');
  };

  const currentWallpaper = getRoomWallpaper(backgroundId);

  const filteredMessages = useMemo(() => {
    if (chatTab === 'all') return messages;
    return messages.filter((m) => m.category === chatTab);
  }, [messages, chatTab]);

  // ─── Render Mic Slot Helper ─────────────────────────────────
  const renderMicSlot = (slotIndex: number, size: 'lg' | 'md' | 'sm') => {
    const occupant = micSeats[slotIndex];
    const isMe = occupant?.id === sessionPeerId;
    const dim =
      size === 'lg' ? 'h-16 w-16' : size === 'md' ? 'h-14 w-14' : 'h-9 w-9';

    return (
      <button
        key={slotIndex}
        onClick={() => void handleSeatClick(slotIndex)}
        className="flex flex-col items-center gap-1 group focus:outline-none"
      >
        <div
          className={`relative ${dim} rounded-full flex items-center justify-center transition-all ${
            occupant
              ? isMe
                ? 'ring-2 ring-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.5)]'
                : 'ring-2 ring-amber-400/70'
              : 'bg-slate-900/55 border border-white/15 hover:bg-white/15'
          }`}
        >
          {occupant ? (
            <>
              <img
                src={
                  occupant.avatar ||
                  `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(occupant.username)}`
                }
                alt={occupant.username}
                className="h-full w-full rounded-full object-cover"
              />
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full flex items-center justify-center text-[9px] border border-slate-900 ${
                  occupant.isMuted ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'
                }`}
              >
                {occupant.isMuted ? '🔇' : '🎙️'}
              </span>
            </>
          ) : (
            <span className={`${size === 'sm' ? 'text-xs' : 'text-lg'} text-white/60 font-light`}>
              +
            </span>
          )}
        </div>
        <span className="text-[10px] text-white/75 font-semibold max-w-[54px] truncate">
          {occupant ? occupant.username : slotIndex}
        </span>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/90"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Mobile-first Room Frame (max-w-md on desktop, full screen on mobile) */}
      <div className="relative h-full w-full max-w-md flex flex-col overflow-hidden bg-slate-950 shadow-2xl md:h-[94vh] md:rounded-3xl md:border md:border-white/15">
        {/* Background Wallpaper Layer */}
        <img
          src={currentWallpaper.image}
          alt={currentWallpaper.nameAr}
          className="absolute inset-0 h-full w-full object-cover opacity-55 transition-all duration-500"
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b ${currentWallpaper.themeGradient} opacity-80`}
        />

        {/* Floating Gift Toast */}
        {floatingGift && (
          <div className="pointer-events-none absolute top-28 inset-x-0 z-30 flex justify-center animate-bounce">
            <div className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-500/90 to-pink-600/90 text-white font-extrabold text-sm shadow-xl flex items-center gap-2">
              <span className="text-2xl">{floatingGift.emoji}</span>
              <span>{floatingGift.text}</span>
            </div>
          </div>
        )}

        {/* ─── 1. TOP HEADER BAR ─────────────────────────────── */}
        <div className="relative z-10 px-3 pt-3 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            {/* Right side (RTL): Room Cover + Name + ID (Opens RoomInfoSheet!) */}
            <button
              onClick={() => setShowInfoSheet(true)}
              className="flex items-center gap-2 rounded-full bg-black/40 backdrop-blur-md border border-white/10 pl-3 pr-1.5 py-1 hover:bg-black/55 transition max-w-[55%]"
            >
              <img
                src={hostAvatar || currentWallpaper.image}
                alt={roomName}
                className="h-9 w-9 rounded-xl object-cover border border-amber-400/60 shrink-0"
              />
              <div className="text-right min-w-0">
                <div className="text-xs font-extrabold text-white truncate">{roomName}</div>
                <div className="text-[10px] text-slate-300 font-mono flex items-center gap-1">
                  <span
                    className={`inline-block h-1.5 w-1.5 rounded-full ${
                      !realtimeReady
                        ? 'bg-red-500'
                        : isConnected
                          ? 'bg-emerald-400'
                          : 'bg-amber-400 animate-pulse'
                    }`}
                  />
                  <span>
                    {!realtimeReady
                      ? lang === 'ar'
                        ? 'أوفلاين'
                        : 'Offline'
                      : isConnected
                        ? `ID ${roomId.slice(-6)}`
                        : lang === 'ar'
                          ? 'جاري الاتصال...'
                          : 'Connecting...'}
                  </span>
                </div>
              </div>
            </button>

            {/* Center: Top Supporters / Crown Avatars */}
            <div className="flex items-center -space-x-2 space-x-reverse">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="relative h-7 w-7 rounded-full bg-slate-800/80 border border-amber-400/50 flex items-center justify-center text-[10px]"
                >
                  <span className="absolute -top-2 text-[10px]">👑</span>
                  {peers[i]?.avatar ? (
                    <img
                      src={peers[i].avatar}
                      alt=""
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-white/40">•</span>
                  )}
                </div>
              ))}
            </div>

            {/* Left side (RTL): More & Power Exit */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowInfoSheet(true)}
                className="h-8 w-8 rounded-full bg-black/40 border border-white/10 text-white flex items-center justify-center text-sm hover:bg-black/60"
                title={lang === 'ar' ? 'إعدادات الغرفة' : 'Room Settings'}
              >
                •••
              </button>
              <button
                onClick={onExit}
                className="h-8 w-8 rounded-full bg-black/40 border border-white/10 text-white flex items-center justify-center text-sm hover:bg-red-500/70 transition"
                title={lang === 'ar' ? 'مغادرة الغرفة' : 'Leave Room'}
              >
                ⏻
              </button>
            </div>
          </div>

          {/* Sub-header: Trophy / Diamonds / Rocket Progress */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-amber-300 font-bold">
                🏆 {totalDiamonds}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-black/40 border border-white/10 text-cyan-300 font-bold">
                👥 {Math.max(1, peers.length)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/40 border border-white/10">
              <span className="text-xs">🚀</span>
              <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-pink-500 to-amber-400 transition-all duration-300"
                  style={{ width: `${rocketProgress}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-white/80">{rocketProgress}%</span>
            </div>
          </div>
        </div>

        {/* ─── 2. MIC SEATS AREA (Normal vs Compact Mode) ─────── */}
        <div className="relative z-10 px-3 pt-1 pb-2">
          {compactMicBar ? (
            /* Image 2 Compact Mode: Single horizontal strip of all 9 mics */
            <div className="flex items-center justify-between gap-1 rounded-2xl bg-black/35 backdrop-blur-md border border-white/10 px-2 py-1.5 overflow-x-auto">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => renderMicSlot(idx, 'sm'))}
            </div>
          ) : (
            /* Image 1 Expanded Mode: Host (0) centered on top + 2 rows of 4 */
            <div className="space-y-2.5 py-1">
              <div className="flex justify-center">{renderMicSlot(0, 'lg')}</div>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((idx) => renderMicSlot(idx, 'md'))}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[5, 6, 7, 8].map((idx) => renderMicSlot(idx, 'md'))}
              </div>
            </div>
          )}

          {/* Online Strip + Expand/Collapse Mic Bar Toggle Button (Red-arrow button in Image 2) */}
          <div className="mt-2 flex items-center justify-between rounded-xl bg-black/35 backdrop-blur-sm border border-white/10 px-2.5 py-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                👤 {Math.max(1, peers.length)}
              </span>
              {isHost && (
                <button
                  onClick={() =>
                    setMicMode((m) => (m === 'all' ? 'approval' : 'all'))
                  }
                  className="px-2 py-0.5 rounded-lg bg-white/10 text-[10px] font-bold text-slate-200 hover:bg-white/20"
                >
                  {micMode === 'all'
                    ? lang === 'ar'
                      ? '🎙️ مايك حر'
                      : '🎙️ Open Mic'
                    : lang === 'ar'
                      ? '✋ بموافقة'
                      : '✋ Approval'}
                </button>
              )}
            </div>

            <button
              onClick={() => setCompactMicBar((v) => !v)}
              className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xs font-bold transition"
              title={
                compactMicBar
                  ? lang === 'ar'
                    ? 'توسيع المايكات'
                    : 'Expand Mics'
                  : lang === 'ar'
                    ? 'تصغير المايكات'
                    : 'Collapse Mics'
              }
            >
              {compactMicBar ? '⤢' : '⤡'}
            </button>
          </div>
        </div>

        {/* ─── 3. CHAT FEED WITH TABS (All / Gift / News) ────── */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col px-3">
          {/* Tabs */}
          <div className="flex items-center gap-4 border-b border-white/10 pb-1.5 mb-2 text-xs font-bold">
            {(
              [
                { id: 'all', labelAr: 'جميع', labelEn: 'All' },
                { id: 'gift', labelAr: 'هدية', labelEn: 'Gifts' },
                { id: 'system', labelAr: 'خبر', labelEn: 'News' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setChatTab(tab.id)}
                className={`pb-1 transition ${
                  chatTab === tab.id
                    ? 'text-white border-b-2 border-amber-400'
                    : 'text-white/55 hover:text-white/80'
                }`}
              >
                {lang === 'ar' ? tab.labelAr : tab.labelEn}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto space-y-2 pb-2 pr-0.5">
            {filteredMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl px-3 py-2 text-xs leading-relaxed backdrop-blur-sm border ${
                  msg.category === 'gift'
                    ? 'bg-amber-500/20 border-amber-400/30 text-amber-100'
                    : msg.category === 'system'
                      ? 'bg-black/40 border-white/10 text-slate-200'
                      : 'bg-black/35 border-white/10 text-white'
                }`}
              >
                {msg.senderName && (
                  <span className="font-extrabold text-amber-300 ml-1.5">
                    {msg.senderName}:
                  </span>
                )}
                <span>{msg.text}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Emoji Quick Picker */}
        {showEmojiPicker && (
          <div className="relative z-20 mx-3 mb-2 p-2 rounded-2xl bg-slate-900/95 border border-white/15 flex items-center justify-around">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => {
                  setChatInput((v) => v + em);
                  setShowEmojiPicker(false);
                }}
                className="text-xl hover:scale-125 transition"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* ─── 4. BOTTOM ACTION BAR ──────────────────────────── */}
        <div className="relative z-10 px-3 pb-4 pt-2 bg-gradient-to-t from-black/85 via-black/55 to-transparent">
          <div className="flex items-center gap-2">
            {/* Chat Input */}
            <form onSubmit={handleSendChat} className="flex-1 min-w-0">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={lang === 'ar' ? 'قل شيئاً...' : 'Say something...'}
                className="w-full rounded-full bg-white/15 border border-white/15 px-3.5 py-2 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-purple-400"
              />
            </form>

            {/* Emoji Button */}
            <button
              type="button"
              onClick={() => setShowEmojiPicker((v) => !v)}
              className="h-10 w-10 shrink-0 rounded-full bg-white/15 border border-white/10 flex items-center justify-center text-lg hover:bg-white/25 transition"
              title="Emoji"
            >
              😄
            </button>

            {/* Mic Toggle / Take Seat */}
            <button
              type="button"
              onClick={() => void toggleMyMic()}
              className={`h-10 w-10 shrink-0 rounded-full border flex items-center justify-center text-lg transition ${
                myMicSeat !== null && !isMicMuted
                  ? 'bg-emerald-500 border-emerald-300 text-white shadow-[0_0_15px_rgba(16,185,129,0.6)]'
                  : 'bg-white/15 border-white/10 text-white hover:bg-white/25'
              }`}
              title={lang === 'ar' ? 'المايك' : 'Microphone'}
            >
              {myMicSeat !== null && !isMicMuted ? '🎙️' : '🔇'}
            </button>

            {/* 🎮 Colorful PlayStation Controller Icon -> Opens Games Drawer! */}
            <button
              type="button"
              onClick={() => setShowGamesDrawer(true)}
              className="h-11 w-11 shrink-0 rounded-full bg-gradient-to-br from-indigo-600/80 to-purple-700/80 border border-purple-400/50 flex items-center justify-center shadow-[0_0_18px_rgba(139,92,246,0.5)] hover:scale-105 active:scale-95 transition"
              title={lang === 'ar' ? 'ألعاب الغرفة' : 'Room Games'}
            >
              <PlayStationIcon size={30} />
            </button>

            {/* 🎁 Gift Box Button */}
            <button
              type="button"
              onClick={() => setShowGiftModal(true)}
              className="h-11 w-11 shrink-0 rounded-full bg-gradient-to-br from-amber-500 to-pink-600 border border-amber-300/60 flex items-center justify-center text-xl shadow-[0_0_18px_rgba(245,158,11,0.45)] hover:scale-105 active:scale-95 transition"
              title={lang === 'ar' ? 'الهدايا' : 'Gifts'}
            >
              🎁
            </button>
          </div>
        </div>
      </div>

      {/* ─── MODALS & DRAWERS ─────────────────────────────────── */}
      <RoomInfoSheet
        isOpen={showInfoSheet}
        onClose={() => setShowInfoSheet(false)}
        roomId={roomId}
        roomName={roomName}
        hostName={hostName}
        hostAvatar={hostAvatar}
        backgroundId={backgroundId}
        announcement={announcement}
        isHost={isHost}
        totalDiamonds={totalDiamonds}
        peakOnlineCount={peakOnlineCount}
        openedMinutes={openedMinutes}
        admins={peers.filter((p) => p.isDeputy).map((p) => ({ id: p.id, username: p.username, avatar: p.avatar }))}
        giftHistory={giftHistory}
        onChangeBackground={(wp) => void handleChangeBackground(wp)}
        onUpdateRoomName={(n) => void handleUpdateRoomName(n)}
        onUpdateAnnouncement={(a) => void handleUpdateAnnouncement(a)}
        onInvite={handleShareOrInvite}
        onShare={handleShareOrInvite}
        lang={lang}
      />

      <RoomGamesDrawer
        isOpen={showGamesDrawer}
        onClose={() => setShowGamesDrawer(false)}
        onSelectGame={(game) => {
          setShowGamesDrawer(false);
          onLaunchGame(game, { roomId, roomName, backgroundId });
        }}
        lang={lang}
      />

      <RoomGiftModal
        isOpen={showGiftModal}
        onClose={() => setShowGiftModal(false)}
        peers={peers}
        selfId={profile.id}
        userCoins={profile.gold_coins}
        onSendGift={(gift, target) => void handleSendGift(gift, target)}
        lang={lang}
      />
    </div>
  );
}
