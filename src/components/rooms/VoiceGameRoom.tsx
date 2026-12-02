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
  subscribeLobby,
  GameKey,
} from '@/lib/rooms';
import { getRoomWallpaper } from '@/config/roomWallpapers';
import { getPlayerAvatar } from '@/lib/avatars';
import { GameConfig } from '@/config/gamesConfig';
import { RoomHeaderBar } from './RoomHeaderBar';
import { MicSeatsGrid, MicSeatOccupant } from './MicSeatsGrid';
import { RoomChatFeed, ChatMessageItem } from './RoomChatFeed';
import { RoomBottomBar } from './RoomBottomBar';
import { RoomGamesDrawer } from './RoomGamesDrawer';
import { RoomGiftModal, RoomGiftItem } from './RoomGiftModal';
import { RoomInfoSheet, GiftLogEntry } from './RoomInfoSheet';

export interface VoiceGameRoomProps {
  roomId: string;
  initialRoomName: string;
  initialGameKey?: GameKey;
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

const TOTAL_MIC_SLOTS = 9; // 0 (Host) + 1..8

export function VoiceGameRoom({
  roomId,
  initialRoomName,
  initialGameKey = 'voice_chat',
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
  const [activeMode, setActiveMode] = useState<GameKey>(initialGameKey);
  const [backgroundId, setBackgroundId] = useState(initialBackgroundId);
  const [announcement, setAnnouncement] = useState(initialAnnouncement);
  const [compactMicBar, setCompactMicBar] = useState(false);

  // ─── Connection & Peers ─────────────────────────────────────
  const [isConnected, setIsConnected] = useState(false);
  const [peers, setPeers] = useState<RoomPeer[]>([]);
  const [peakOnlineCount, setPeakOnlineCount] = useState(1);
  const [micSeats, setMicSeats] = useState<Record<number, MicSeatOccupant | null>>({});
  const [myMicSeat, setMyMicSeat] = useState<number | null>(null);
  const myMicSeatRef = useRef<number | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(true);
  const isMicMutedRef = useRef<boolean>(true);
  const [micMode, setMicMode] = useState<'all' | 'approval'>('all');

  useEffect(() => {
    myMicSeatRef.current = myMicSeat;
  }, [myMicSeat]);

  useEffect(() => {
    isMicMutedRef.current = isMicMuted;
  }, [isMicMuted]);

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

        // Rebuild mic seats from peers' presence (authoritative for others, myMicSeatRef for self)
        setMicSeats(() => {
          const nextSeats: Record<number, MicSeatOccupant | null> = {};
          for (const p of syncedPeers) {
            if (p.id === sessionPeerId) continue; // handled below via myMicSeatRef
            if (typeof p.micSeat === 'number' && p.micSeat >= 0 && p.micSeat < TOTAL_MIC_SLOTS) {
              nextSeats[p.micSeat] = {
                id: p.id,
                username: p.username,
                avatar: p.avatar,
                isMuted: p.isMuted !== false,
              };
            }
          }
          const localSeat = myMicSeatRef.current;
          if (localSeat !== null && localSeat >= 0 && localSeat < TOTAL_MIC_SLOTS) {
            nextSeats[localSeat] = {
              id: sessionPeerId,
              username: profile.username,
              avatar: profile.avatar_url || '',
              isMuted: isMicMutedRef.current,
            };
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

  // ─── Keep Room Published in Supabase Lobby While Host Is Inside ──
  const lobbyHandleRef = useRef<ReturnType<typeof subscribeLobby> | null>(null);

  useEffect(() => {
    if (!isHost) return;
    const resolvedAvatar = getPlayerAvatar(profile.username, profile.avatar_url);
    const lobby = subscribeLobby(
      activeMode,
      { id: profile.id, username: profile.username, avatar: resolvedAvatar },
      () => {}
    );
    lobbyHandleRef.current = lobby;

    return () => {
      void lobby.publishRoom(null);
      lobby.unsubscribe();
      lobbyHandleRef.current = null;
    };
  }, [isHost, activeMode, profile.id, profile.username, profile.avatar_url]);

  useEffect(() => {
    if (!isHost) return;
    const existing = loadRoomLocal(profile.id, activeMode);
    const resolvedAvatar = getPlayerAvatar(profile.username, profile.avatar_url);

    void saveRoomToServer({
      id: roomId,
      gameKey: activeMode,
      name: roomName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: resolvedAvatar,
      stake: existing?.stake || 50,
      maxPlayers: existing?.maxPlayers || 4,
      isOpen: true,
      roomLevel: existing?.roomLevel || 1,
      roomXp: existing?.roomXp || 0,
      roomMatches: existing?.roomMatches || 0,
      bannedIds: existing?.bannedIds || [],
      backgroundId,
      announcement,
      updatedAt: Date.now(),
    });

    void lobbyHandleRef.current?.publishRoom({
      id: roomId,
      gameKey: activeMode,
      name: roomName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: resolvedAvatar,
      stake: existing?.stake || 50,
      maxPlayers: existing?.maxPlayers || 4,
      status: 'waiting',
      currentPlayers: Math.max(1, peers.length),
      isOpen: true,
      roomLevel: existing?.roomLevel || 1,
      roomXp: existing?.roomXp || 0,
      roomMatches: existing?.roomMatches || 0,
      bannedIds: existing?.bannedIds || [],
      backgroundId,
      announcement,
      updatedAt: Date.now(),
    });
  }, [isHost, activeMode, roomId, roomName, backgroundId, announcement, profile.id, profile.username, profile.avatar_url, peers.length]);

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

  const resolvedHostAvatar = getPlayerAvatar(hostName, hostAvatar);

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

        <RoomHeaderBar
          roomId={roomId}
          roomName={roomName}
          hostName={hostName}
          hostAvatar={resolvedHostAvatar}
          wallpaperImage={currentWallpaper.image}
          realtimeReady={realtimeReady}
          isConnected={isConnected}
          peers={peers}
          totalDiamonds={totalDiamonds}
          rocketProgress={rocketProgress}
          activeMode={activeMode}
          isHost={isHost}
          onSwitchToChat={() => {
            setActiveMode('voice_chat');
            addToast(
              lang === 'ar' ? '🎙️ تم تحويل الغرفة إلى مود الدردشة!' : '🎙️ Switched room to Chat mode!',
              'success'
            );
          }}
          onOpenGames={() => setShowGamesDrawer(true)}
          onOpenInfo={() => setShowInfoSheet(true)}
          onExit={onExit}
          lang={lang}
        />

        <MicSeatsGrid
          micSeats={micSeats}
          sessionPeerId={sessionPeerId}
          compactMicBar={compactMicBar}
          onToggleCompact={() => setCompactMicBar((v) => !v)}
          onSeatClick={(slot) => void handleSeatClick(slot)}
          peersCount={peers.length}
          isHost={isHost}
          micMode={micMode}
          onToggleMicMode={() => setMicMode((m) => (m === 'all' ? 'approval' : 'all'))}
          lang={lang}
        />

        <RoomChatFeed
          chatTab={chatTab}
          onChangeTab={setChatTab}
          messages={filteredMessages}
          chatEndRef={chatEndRef}
          lang={lang}
        />

        <RoomBottomBar
          chatInput={chatInput}
          onChangeChatInput={setChatInput}
          onSendChat={handleSendChat}
          showEmojiPicker={showEmojiPicker}
          onToggleEmojiPicker={() => setShowEmojiPicker((v) => !v)}
          onPickEmoji={(em) => {
            setChatInput((v) => v + em);
            setShowEmojiPicker(false);
          }}
          isMicLive={myMicSeat !== null && !isMicMuted}
          onToggleMic={() => void toggleMyMic()}
          onOpenGames={() => setShowGamesDrawer(true)}
          onOpenGifts={() => setShowGiftModal(true)}
          lang={lang}
        />
      </div>

      {/* ─── MODALS & DRAWERS ─────────────────────────────────── */}
      <RoomInfoSheet
        isOpen={showInfoSheet}
        onClose={() => setShowInfoSheet(false)}
        roomId={roomId}
        roomName={roomName}
        hostName={hostName}
        hostAvatar={resolvedHostAvatar}
        backgroundId={backgroundId}
        announcement={announcement}
        isHost={isHost}
        totalDiamonds={totalDiamonds}
        peakOnlineCount={peakOnlineCount}
        openedMinutes={openedMinutes}
        admins={peers.filter((p) => p.isDeputy).map((p) => ({ id: p.id, username: p.username, avatar: getPlayerAvatar(p.username, p.avatar) }))}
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
          setActiveMode(game.key as GameKey);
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
