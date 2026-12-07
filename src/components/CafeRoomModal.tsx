'use client';

import { useState, useEffect, useRef } from 'react';
import { Profile } from '@/lib/supabase';
import {
  subscribeLobby,
  LobbyRoom,
  PersistentRoom,
  getOwnerRoomId,
  generateShortRoomCode,
  formatGameInviteMessage,
  buildInvitePayload,
  saveInviteToServer,
  joinCafeMatchmakingQueue,
  type MatchmakingPlayer,
  loadRoomLocal,
  fetchRoomFromServer,
  saveRoomToServer,
} from '@/lib/rooms';

import { getPlayerAvatar } from '@/lib/avatars';
import { ROOM_WALLPAPERS, getRoomWallpaper, RoomWallpaper } from '@/config/roomWallpapers';
import { CAFE_GAMES_META, ActiveTableItem, CafeGameKey } from '@/config/cafeGamesMeta';
import InviteCardModal, { InviteCardData } from './InviteCardModal';

export { ROOM_WALLPAPERS, getRoomWallpaper };
export type { RoomWallpaper, CafeGameKey };

export interface CafeRoomConfig {
  roomId: string;
  gameKey: CafeGameKey;
  roomName: string;
  role: 'player' | 'spectator';
  playerCount: number;
  entryFee: number;
  prizeAmount: number;
  subType?: string; // e.g. classic/blitz, single/partnership
  isHost?: boolean;
  hostId?: string;
  hostName?: string;
  hostAvatar?: string;
  backgroundId?: string;
  announcement?: string;
  pieceCount?: 2 | 4;
  winRule?: 'first' | 'all';
  mmPlayers?: MatchmakingPlayer[];
}

interface CafeRoomModalProps {
  gameKey: CafeGameKey;
  profile: Profile;
  onClose: () => void;
  onStartGame: (config: CafeRoomConfig) => void;
  onOpenIntro?: () => void;
  onAddFriend?: (name: string, avatar?: string) => void;
  addToast: (msg: string, type: 'success' | 'error' | 'warning') => void;
  lang?: 'ar' | 'en';
}


export default function CafeRoomModal({
  gameKey,
  profile,
  onClose,
  onStartGame,
  onOpenIntro,
  onAddFriend,
  addToast,
  lang = 'ar',
}: CafeRoomModalProps) {
  const meta = CAFE_GAMES_META[gameKey] || CAFE_GAMES_META.ludo;
  const [viewMode, setViewMode] = useState<'home' | 'rooms' | 'random_setup'>('home');
  const [randomPlayers, setRandomPlayers] = useState<number>(meta.defaultPlayers);
  const [randomStake, setRandomStake] = useState<number>(50);
  const [randomPieceCount, setRandomPieceCount] = useState<2 | 4>(4);
  const [randomWinRule, setRandomWinRule] = useState<'first' | 'all'>('all');
  const [randomBoardSkin, setRandomBoardSkin] = useState<string>('classic');
  const [addedFriendIds, setAddedFriendIds] = useState<string[]>([]);
  const [tab, setTab] = useState<'create' | 'browse'>(meta.activeTables && meta.activeTables.length > 0 ? 'browse' : 'create');
  const [role, setRole] = useState<'player' | 'spectator'>('player');
  const [playerCount, setPlayerCount] = useState<number>(meta.defaultPlayers);
  const [entryFee, setEntryFee] = useState<number>(50);
  const [roomNameInput, setRoomNameInput] = useState<string>(
    lang === 'ar' ? `غرفة ${profile.username} 👑` : `${profile.username}'s Room 👑`
  );
  const [roomAnnouncementInput, setRoomAnnouncementInput] = useState<string>(
    lang === 'ar' ? 'أهلاً بكم في مجلسنا المتواضع.. متعة اللعب والدردشة الطيبة! 🎙️👑' : 'Welcome to our room! Enjoy the games and voice banter 🎙️👑'
  );
  const [selectedWallpaperId, setSelectedWallpaperId] = useState<string>('royal_gold');
  const [showCustomize, setShowCustomize] = useState<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');

  // Room Settings Modal State
  const [showRoomSettingsModal, setShowRoomSettingsModal] = useState<boolean>(false);
  const [editRoomName, setEditRoomName] = useState<string>('');
  const [editWallpaperId, setEditWallpaperId] = useState<string>('royal_gold');
  const [editAnnouncement, setEditAnnouncement] = useState<string>('');
  const [editStake, setEditStake] = useState<number>(50);
  const [editMaxPlayers, setEditMaxPlayers] = useState<number>(4);
  const [editIsOpen, setEditIsOpen] = useState<boolean>(true);

  // Live Supabase Realtime Lobby Rooms + Owner Permanent Room
  const [liveLudoRooms, setLiveLudoRooms] = useState<ActiveTableItem[]>([]);
  const [myPermanentRoom, setMyPermanentRoom] = useState<ActiveTableItem | null>(null);
  const lobbyPubRef = useRef<((room: LobbyRoom | null) => Promise<void>) | null>(null);

  useEffect(() => {
    const ownerRoomId = getOwnerRoomId(profile.id, gameKey);
    const savedOwner = loadRoomLocal(profile.id, gameKey);
    if (savedOwner) {
      setMyPermanentRoom({
        id: savedOwner.id,
        nameAr: savedOwner.name,
        nameEn: savedOwner.name,
        hostName: savedOwner.hostName,
        hostAvatar: getPlayerAvatar(savedOwner.hostName, savedOwner.hostAvatar || profile.avatar_url),
        flag: '👑',
        playerCount: savedOwner.maxPlayers || 4,
        currentPlayers: 1,
        spectatorsCount: 0,
        entryFee: savedOwner.stake || 50,
        prizeAmount: (savedOwner.stake || 50) * (savedOwner.maxPlayers === 2 ? 1.9 : 3.8),
        status: 'waiting',
        isOpen: savedOwner.isOpen,
        roomLevel: savedOwner.roomLevel,
        bannedIds: savedOwner.bannedIds,
        hostId: profile.id,
        backgroundId: savedOwner.backgroundId || 'royal_gold',
        announcement: savedOwner.announcement || (lang === 'ar' ? 'أهلاً بكم في مجلسنا المتواضع.. نورتونا جميعاً! 👑🎙️' : 'Welcome to our room! 👑🎙️'),
      });
      setSelectedWallpaperId(savedOwner.backgroundId || 'royal_gold');
    } else {
      setMyPermanentRoom(null);
    }
    void fetchRoomFromServer(ownerRoomId, gameKey).then((remote) => {
      if (remote && remote.id) {
        setMyPermanentRoom({
          id: remote.id,
          nameAr: remote.name || (lang === 'ar' ? `غرفة ${profile.username} 👑` : `${profile.username}'s Room 👑`),
          nameEn: remote.name || `${profile.username}'s Room 👑`,
          hostName: remote.hostName || profile.username,
          hostAvatar: getPlayerAvatar(remote.hostName || profile.username, remote.hostAvatar || profile.avatar_url),
          flag: '👑',
          playerCount: remote.maxPlayers || 4,
          currentPlayers: 1,
          spectatorsCount: 0,
          entryFee: remote.stake || 50,
          prizeAmount: (remote.stake || 50) * ((remote.maxPlayers || 4) === 2 ? 1.9 : 3.8),
          status: 'waiting',
          isOpen: remote.isOpen !== false,
          roomLevel: remote.roomLevel || 1,
          bannedIds: remote.bannedIds || [],
          hostId: profile.id,
          backgroundId: remote.backgroundId || 'royal_gold',
          announcement: remote.announcement || (lang === 'ar' ? 'أهلاً بكم في مجلسنا المتواضع.. نورتونا جميعاً! 👑🎙️' : 'Welcome to our room! 👑🎙️'),
        });
        if (remote.backgroundId) {
          setSelectedWallpaperId(remote.backgroundId);
        }
      }
    });

    const sub = subscribeLobby(
      gameKey,
      {
        id: profile.id,
        username: profile.username,
        avatar: profile.avatar_url || '',
      },
      (rooms) => {
        setLiveLudoRooms(
          rooms.map((r) => ({
            id: r.id,
            nameAr: r.name,
            nameEn: r.name,
            hostName: r.hostName,
            hostAvatar: getPlayerAvatar(r.hostName, r.hostAvatar),
            flag: '🌐',
            playerCount: r.maxPlayers || 4,
            currentPlayers: r.currentPlayers || 1,
            spectatorsCount: r.spectatorsCount || 0,
            entryFee: r.stake || 50,
            prizeAmount: (r.stake || 50) * ((r.maxPlayers || 4) === 2 ? 1.9 : 3.8),
            status: r.status,
            subType: r.gameMeta?.piecesCount === 2 ? 'blitz' : undefined,
            isOpen: r.isOpen !== false,
            roomLevel: r.roomLevel || 1,
            bannedIds: r.bannedIds || [],
            hostId: r.hostId,
            backgroundId: r.backgroundId || 'royal_gold',
            announcement: r.announcement,
          }))
        );
      }
    );
    lobbyPubRef.current = sub.publishRoom;
    return () => {
      sub.unsubscribe();
      lobbyPubRef.current = null;
    };
  }, [gameKey, profile.id, profile.username, profile.avatar_url]);

  // Matchmaking animation state
  const [isSearching, setIsSearching] = useState(false);
  const [searchTitle, setSearchTitle] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [foundPlayers, setFoundPlayers] = useState<MatchmakingPlayer[]>([]);
  const [targetPlayerCount, setTargetPlayerCount] = useState<number>(meta.defaultPlayers);
  const mmCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      mmCancelRef.current?.();
      mmCancelRef.current = null;
    };
  }, []);

  const handleStartRandomMatchmaking = () => {
    const stake = randomStake;
    const maxPlayers = randomPlayers;
    if (profile.gold_coins < stake) {
      addToast(
        lang === 'ar'
          ? `رصيدك غير كافٍ! تحتاج إلى ${stake} 🪙 للعب العشوائي.`
          : `Insufficient coins! You need ${stake} 🪙 for random match.`,
        'warning'
      );
      return;
    }

    mmCancelRef.current?.();
    const selfAvatar = getPlayerAvatar(profile.username, profile.avatar_url);
    setTargetPlayerCount(maxPlayers);
    setFoundPlayers([{ id: profile.id, username: profile.username, avatar: selfAvatar, isBot: false }]);
    setIsSearching(true);
    setCountdown(null);
    setSearchTitle(
      lang === 'ar'
        ? `🔍 جاري البحث عن لاعبين في ${meta.titleAr} (1 / ${maxPlayers})...`
        : `🔍 Searching for players in ${meta.titleEn} (1 / ${maxPlayers})...`
    );

    const { cancel } = joinCafeMatchmakingQueue({
      gameKey,
      maxPlayers,
      stake,
      self: {
        id: profile.id,
        username: profile.username,
        avatar: selfAvatar,
      },
      searchTimeoutMs: 5500,
      onProgress: (found, total, currentPlayers) => {
        setFoundPlayers(currentPlayers);
        setSearchTitle(
          lang === 'ar'
            ? `🔍 تم العثور على ${found} / ${total} لاعبين...`
            : `🔍 Found ${found} / ${total} players...`
        );
      },
      onMatched: (result) => {
        mmCancelRef.current = null;
        setFoundPlayers(result.players);
        setSearchTitle(
          lang === 'ar'
            ? `✅ اكتمل العدد (${result.players.length} / ${maxPlayers})! جاري بدء الجيم...`
            : `✅ Match Ready (${result.players.length} / ${maxPlayers})! Starting...`
        );
        const hostPlayer = result.players[0];
        setTimeout(() => {
          setIsSearching(false);
          onStartGame({
            roomId: result.roomId,
            gameKey,
            roomName: lang === 'ar' ? `تحدي عشوائي — ${meta.titleAr}` : `Random Match — ${meta.titleEn}`,
            role: 'player',
            playerCount: maxPlayers,
            entryFee: stake,
            prizeAmount: stake * (maxPlayers === 2 ? 1.9 : 3.8),
            subType: 'random_match',
            isHost: result.isHost,
            hostId: hostPlayer?.id || profile.id,
            hostName: hostPlayer?.username || profile.username,
            hostAvatar: hostPlayer?.avatar || selfAvatar,
            backgroundId: gameKey === 'ludo' ? randomBoardSkin : undefined,
            pieceCount: gameKey === 'ludo' ? randomPieceCount : undefined,
            winRule: gameKey === 'ludo' ? randomWinRule : undefined,
            mmPlayers: result.players,
          });
        }, 1800);
      },
    });

    mmCancelRef.current = cancel;
  };

  const startEntryFlow = (targetConfig: CafeRoomConfig) => {
    if (targetConfig.role === 'player' && profile.gold_coins < targetConfig.entryFee) {
      addToast(
        lang === 'ar'
          ? `رصيدك غير كافٍ! تحتاج إلى ${targetConfig.entryFee} 🪙 للجلوس على هذه الطاولة.`
          : `Insufficient coins! You need ${targetConfig.entryFee} 🪙 to join as a player.`,
        'warning'
      );
      return;
    }

    setIsSearching(true);
    setSearchTitle(
      targetConfig.role === 'spectator'
        ? (lang === 'ar' ? `جاري حجز مقعدك في صالة المتفرجين الصوتية 🎙️👁️...` : `Reserving voice spectator seat 🎙️👁️...`)
        : (lang === 'ar' ? `جاري تجهيز طاولة اللعب ومقاعد المواجهة ⚔️...` : `Preparing table and player seats ⚔️...`)
    );

    // Realistic transition: 1.5s with themed animation
    setTimeout(() => {
      let count = 2;
      setCountdown(count);
      const timer = setInterval(() => {
        count--;
        if (count > 0) {
          setCountdown(count);
        } else {
          clearInterval(timer);
          setIsSearching(false);
          onStartGame(targetConfig);
        }
      }, 600);
    }, 1000);
  };

  const [inviteCardData, setInviteCardData] = useState<InviteCardData | null>(null);

  const handleShareRoom = async (roomId: string, roomName: string, viaWhatsApp = false) => {
    if (typeof window === 'undefined') return;
    void saveInviteToServer({
      code: roomId,
      roomId,
      gameKey,
      roomName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      stake: entryFee,
      maxPlayers: playerCount,
    });
    const payload = buildInvitePayload({
      origin: window.location.origin,
      roomId,
      gameKey,
      roomName,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      stake: entryFee,
      lang,
    });

    if (viaWhatsApp) {
      window.open(`https://wa.me/?text=${encodeURIComponent(payload.shareText)}`, '_blank');
      return;
    }

    setInviteCardData(payload);
  };

  const handleCreateRoom = () => {
    const persistentId = getOwnerRoomId(profile.id, gameKey);
    const existingOwner = loadRoomLocal(profile.id, gameKey);
    const finalName = roomNameInput || (lang === 'ar' ? `غرفة ${profile.username} 👑` : `${profile.username}'s Room 👑`);
    const finalBackground = selectedWallpaperId || 'royal_gold';
    const finalAnnouncement = roomAnnouncementInput || (lang === 'ar' ? 'أهلاً بكم في مجلسنا.. نورتونا جميعاً! 🎙️👑' : 'Welcome to our room! 🎙️👑');

    const config: CafeRoomConfig = {
      roomId: persistentId,
      gameKey,
      roomName: finalName,
      role,
      playerCount,
      entryFee,
      prizeAmount: role === 'spectator' ? 0 : entryFee * (playerCount === 2 ? 1.9 : 3.8),
      isHost: true,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      backgroundId: finalBackground,
      announcement: finalAnnouncement,
    };
    void saveRoomToServer({
      id: persistentId,
      gameKey,
      name: finalName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      stake: entryFee,
      maxPlayers: playerCount,
      isOpen: true,
      roomLevel: existingOwner?.roomLevel || 1,
      roomXp: existingOwner?.roomXp || 0,
      roomMatches: existingOwner?.roomMatches || 0,
      bannedIds: existingOwner?.bannedIds || [],
      backgroundId: finalBackground,
      announcement: finalAnnouncement,
      updatedAt: Date.now(),
    });
    if (lobbyPubRef.current) {
      void lobbyPubRef.current({
        id: config.roomId,
        gameKey,
        name: config.roomName,
        hostId: profile.id,
        hostName: profile.username,
        hostAvatar: profile.avatar_url || '',
        stake: entryFee,
        maxPlayers: playerCount,
        status: 'waiting',
        currentPlayers: 1,
        isOpen: true,
        roomLevel: existingOwner?.roomLevel || 1,
        roomXp: existingOwner?.roomXp || 0,
        roomMatches: existingOwner?.roomMatches || 0,
        bannedIds: existingOwner?.bannedIds || [],
        backgroundId: finalBackground,
        announcement: finalAnnouncement,
        gameMeta: gameKey === 'ludo' ? { piecesCount: 4, winRule: 'all' } : undefined,
        updatedAt: Date.now(),
      });
    }
    startEntryFlow(config);
  };

  const handleJoinActiveRoom = (room: ActiveTableItem) => {
    const amIOwner = room.hostId === profile.id || (gameKey === 'ludo' && room.id === getOwnerRoomId(profile.id));
    if (room.bannedIds?.includes(profile.id) && !amIOwner) {
      addToast(lang === 'ar' ? '⛔ أنت محظور من دخول هذه الغرفة!' : '⛔ You are banned from this room!', 'error');
      return;
    }
    if (room.isOpen === false && !amIOwner) {
      addToast(lang === 'ar' ? '🔒 هذه الغرفة مقفلة مؤقتاً من صاحبها!' : '🔒 This room is temporarily locked!', 'warning');
      return;
    }

    const isMatchPlaying = room.status === 'in_game';
    const isFull = room.currentPlayers >= room.playerCount;
    const canAfford = profile.gold_coins >= room.entryFee;

    // Guests enter Ludo rooms without mic/player seat until Host approves mic
    const roleToAssign: 'player' | 'spectator' =
      gameKey === 'ludo' && !amIOwner
        ? 'spectator'
        : isMatchPlaying || isFull || !canAfford
        ? 'spectator'
        : 'player';

    const config: CafeRoomConfig = {
      roomId: room.id,
      gameKey,
      roomName: lang === 'ar' ? room.nameAr : room.nameEn,
      role: roleToAssign,
      playerCount: room.playerCount,
      entryFee: roleToAssign === 'spectator' ? 0 : room.entryFee,
      prizeAmount: roleToAssign === 'spectator' ? 0 : room.prizeAmount,
      subType: room.subType,
      isHost: amIOwner,
      hostId: room.hostId || room.id,
      hostName: room.hostName,
      hostAvatar: room.hostAvatar,
      backgroundId: room.backgroundId || 'royal_gold',
      announcement: room.announcement,
    };

    if (roleToAssign === 'spectator') {
      if (isMatchPlaying) {
        addToast(
          lang === 'ar'
            ? 'المباراة جارية حالياً! تم دخولك كمتفرج على المايك حتى تبدأ الجولة القادمة 🎙️'
            : 'Match in progress! Entering as spectator until next game starts 🎙️',
          'warning'
        );
      } else if (isFull) {
        addToast(
          lang === 'ar'
            ? 'مقاعد اللاعبين ممتلئة! تم دخولك كمتفرج للاستمتاع بالصوتيات والتشجيع 🎙️'
            : 'Player seats are full! Entering as spectator on mic 🎙️',
          'warning'
        );
      }
    }

    startEntryFlow(config);
  };

  // Open Room Settings Dialog (Host & Background Customization)
  const openRoomSettings = (room?: ActiveTableItem) => {
    const target = room || myPermanentRoom;
    const currentBg = target?.backgroundId || selectedWallpaperId || 'royal_gold';
    const currentName = target?.nameAr || roomNameInput || (lang === 'ar' ? `غرفة ${profile.username} 👑` : `${profile.username}'s Room 👑`);
    const currentAnnounce = target?.announcement || roomAnnouncementInput || (lang === 'ar' ? 'أهلاً بكم في مجلسنا المتواضع.. متعة اللعب والدردشة الطيبة! 🎙️👑' : 'Welcome to our room! Enjoy the games and voice banter 🎙️👑');
    const currentStake = target?.entryFee || entryFee || 50;
    const currentCount = target?.playerCount || playerCount || 4;
    const currentOpen = target ? target.isOpen !== false : true;

    setEditRoomName(currentName);
    setEditWallpaperId(currentBg);
    setEditAnnouncement(currentAnnounce);
    setEditStake(currentStake);
    setEditMaxPlayers(currentCount);
    setEditIsOpen(currentOpen);
    setShowRoomSettingsModal(true);
  };

  const handleSaveRoomSettings = () => {
    const persistentId = gameKey === 'ludo' ? getOwnerRoomId(profile.id, 'ludo') : `room-${profile.id.slice(0, 8)}`;
    const existingOwner = gameKey === 'ludo' ? loadRoomLocal(profile.id, 'ludo') : null;
    const finalName = editRoomName.trim() || (lang === 'ar' ? `غرفة ${profile.username} 👑` : `${profile.username}'s Room 👑`);

    const updatedRoom: PersistentRoom = {
      id: persistentId,
      gameKey,
      name: finalName,
      hostId: profile.id,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      stake: editStake,
      maxPlayers: editMaxPlayers,
      isOpen: editIsOpen,
      roomLevel: existingOwner?.roomLevel || 1,
      roomXp: existingOwner?.roomXp || 0,
      roomMatches: existingOwner?.roomMatches || 0,
      bannedIds: existingOwner?.bannedIds || [],
      backgroundId: editWallpaperId,
      announcement: editAnnouncement,
      updatedAt: Date.now(),
    };

    if (gameKey === 'ludo') {
      void saveRoomToServer(updatedRoom);
    }

    setMyPermanentRoom({
      id: persistentId,
      nameAr: finalName,
      nameEn: finalName,
      hostName: profile.username,
      hostAvatar: profile.avatar_url || '',
      flag: '👑',
      playerCount: editMaxPlayers,
      currentPlayers: 1,
      spectatorsCount: 0,
      entryFee: editStake,
      prizeAmount: editStake * (editMaxPlayers === 2 ? 1.9 : 3.8),
      status: 'waiting',
      isOpen: editIsOpen,
      roomLevel: updatedRoom.roomLevel,
      bannedIds: updatedRoom.bannedIds,
      hostId: profile.id,
      backgroundId: editWallpaperId,
      announcement: editAnnouncement,
    });

    setSelectedWallpaperId(editWallpaperId);
    setRoomNameInput(finalName);
    setRoomAnnouncementInput(editAnnouncement);
    setEntryFee(editStake);
    setPlayerCount(editMaxPlayers);

    if (lobbyPubRef.current) {
      void lobbyPubRef.current({
        id: updatedRoom.id,
        gameKey: updatedRoom.gameKey,
        name: updatedRoom.name,
        hostId: updatedRoom.hostId,
        hostName: updatedRoom.hostName,
        hostAvatar: updatedRoom.hostAvatar,
        stake: updatedRoom.stake,
        maxPlayers: updatedRoom.maxPlayers,
        status: 'waiting',
        currentPlayers: 1,
        isOpen: updatedRoom.isOpen,
        roomLevel: updatedRoom.roomLevel,
        roomXp: updatedRoom.roomXp,
        roomMatches: updatedRoom.roomMatches,
        bannedIds: updatedRoom.bannedIds,
        backgroundId: updatedRoom.backgroundId,
        announcement: updatedRoom.announcement,
        gameMeta: gameKey === 'ludo' ? { piecesCount: 4, winRule: 'all' } : undefined,
        updatedAt: Date.now(),
      });
    }

    addToast(
      lang === 'ar' ? '🎉 تم حفظ خلفية وإعدادات الروم بنجاح!' : '🎉 Room wallpaper & settings saved successfully!',
      'success'
    );
    setShowRoomSettingsModal(false);
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-2 sm:p-4 select-none font-sans"
    >
      <div className={`w-full max-w-4xl bg-slate-900/95 border ${meta.borderGlow} rounded-3xl overflow-hidden flex flex-col max-h-[94vh] shadow-2xl relative`}>

        {/* Modal Top Header */}
        <div className="p-3.5 sm:p-5 border-b border-slate-800 flex justify-between items-center bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${meta.themeColor} border border-white/20 flex items-center justify-center text-2xl shadow-md`}>
              {meta.icon}
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-200 bg-clip-text text-transparent">
                {lang === 'ar' ? meta.titleAr : meta.titleEn}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 line-clamp-1">
                {lang === 'ar' ? meta.subtitleAr : meta.subtitleEn}
              </p>
            </div>
          </div>

          {/* User Balance, Replay Intro & Close */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Play Intro Button ("الدخلة الأسطورية") */}
            {onOpenIntro && (
              <button
                type="button"
                onClick={onOpenIntro}
                className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-yellow-500/20 hover:from-amber-500/30 hover:to-yellow-500/30 border border-amber-400/40 hover:border-amber-400 text-amber-300 hover:text-amber-200 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                title={lang === 'ar' ? 'مشاهدة الدخلة الأسطورية للعبة 🎬' : 'Watch Cinematic Intro 🎬'}
              >
                <span>🎬</span>
                <span className="hidden sm:inline">{lang === 'ar' ? 'عرض الدخلة' : 'Play Intro'}</span>
              </button>
            )}

            <div className="bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-black text-amber-300 shadow-sm">
              <span className="text-sm">🪙</span>
              <span>{profile.gold_coins.toLocaleString()}</span>
            </div>

            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/50 hover:bg-rose-950/70 border border-slate-700/60 hover:border-rose-600 transition-all cursor-pointer text-xs font-bold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Searching / Loading Overlay */}
        {isSearching ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-6 min-h-[380px] bg-gradient-to-b from-slate-900 to-slate-950">
            <div className="relative w-28 h-28 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-amber-500/20 border-t-amber-400 animate-spin" />
              <div className="absolute w-20 h-20 rounded-full border-2 border-amber-400/30 animate-ping" />
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 border-2 border-white shadow-[0_0_30px_rgba(251,191,36,0.8)] flex items-center justify-center text-3xl animate-bounce">
                {meta.icon}
              </div>
            </div>

            <div className="text-center space-y-2 max-w-sm">
              <h3 className="text-base sm:text-lg font-black text-white">{searchTitle}</h3>
              <p className="text-xs text-amber-400 font-bold">
                {lang === 'ar' ? `أهلاً بك في ${meta.titleAr}!` : `Welcome to ${meta.titleEn}!`}
              </p>

              {/* Gathered Players Slots */}
              {foundPlayers.length > 0 && (
                <div className={`grid gap-3 pt-2 w-full max-w-md mx-auto ${targetPlayerCount <= 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {Array.from({ length: targetPlayerCount }).map((_, idx) => {
                    const p = foundPlayers[idx];
                    return p ? (
                      <div
                        key={p.id || idx}
                        className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-slate-900/90 border border-cyan-400/50 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                      >
                        <img
                          src={getPlayerAvatar(p.username, p.avatar)}
                          alt={p.username}
                          className="w-12 h-12 rounded-full object-cover border-2 border-amber-400"
                        />
                        <span className="text-[11px] font-black text-white truncate max-w-full">
                          {p.username}
                        </span>
                        <span className="text-[9px] font-bold text-emerald-400">
                          {lang === 'ar' ? 'جاهز ✓' : 'Ready ✓'}
                        </span>
                        {p.id !== profile.id && onAddFriend && (
                          <button
                            type="button"
                            disabled={addedFriendIds.includes(p.id)}
                            onClick={() => {
                              onAddFriend(p.username, p.avatar);
                              setAddedFriendIds((prev) => [...prev, p.id]);
                            }}
                            className={`mt-0.5 px-2 py-0.5 rounded-lg text-[9px] font-black cursor-pointer transition ${
                              addedFriendIds.includes(p.id)
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 border border-sky-400/40'
                            }`}
                          >
                            {addedFriendIds.includes(p.id)
                              ? (lang === 'ar' ? '✓ تمت الإضافة' : '✓ Added')
                              : (lang === 'ar' ? '➕ إضافة صديق' : '➕ Add Friend')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div
                        key={`empty-${idx}`}
                        className="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl bg-slate-950/60 border border-dashed border-slate-700 animate-pulse"
                      >
                        <div className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-500 text-lg">
                          ?
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">
                          {lang === 'ar' ? 'جاري البحث...' : 'Searching...'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {countdown !== null && (
                <div className="text-3xl font-black text-amber-400 animate-pulse pt-2">
                  {countdown}
                </div>
              )}
              {mmCancelRef.current && (
                <button
                  type="button"
                  onClick={() => {
                    mmCancelRef.current?.();
                    mmCancelRef.current = null;
                    setIsSearching(false);
                  }}
                  className="mt-3 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء البحث' : 'Cancel Search'}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Normal Configuration: 3-Card Clean Home OR Random Setup OR Rooms View */
          <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
            {viewMode === 'home' ? (
              <div className="py-4 sm:py-6 flex flex-col justify-center">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Card 1: Random Online Match (Cyan/Blue Neon) */}
                  <button
                    type="button"
                    onClick={() => setViewMode('random_setup')}
                    className="group relative min-h-[170px] sm:min-h-[190px] rounded-2xl p-5 bg-gradient-to-b from-[#0d1f52] via-[#091538] to-[#060b1f] border-2 border-cyan-400/80 shadow-[0_0_28px_rgba(34,211,238,0.3)] hover:shadow-[0_0_40px_rgba(34,211,238,0.55)] hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center text-center gap-3 overflow-hidden cursor-pointer active:scale-[0.98]"
                  >
                    <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-36 h-20 rounded-full bg-cyan-400/35 blur-2xl group-hover:bg-cyan-300/50 transition-all" />
                    <div className="relative z-10 text-4xl sm:text-5xl drop-shadow-[0_0_18px_rgba(34,211,238,0.9)] group-hover:scale-110 transition-transform">
                      ⚡
                    </div>
                    <div className="relative z-10 space-y-1">
                      <div className="text-base sm:text-lg font-black text-white">
                        {lang === 'ar' ? '⚡ لعب عشوائي الآن' : '⚡ Quick Random Match'}
                      </div>
                      <div className="text-xs text-cyan-200/85 font-semibold">
                        {lang === 'ar' ? 'ضد لاعب أونلاين (50 🪙)' : 'Vs online player (50 🪙)'}
                      </div>
                    </div>
                  </button>

                  {/* Card 2: Local Same-Device Play (Emerald Neon) */}
                  <button
                    type="button"
                    onClick={() =>
                      onStartGame({
                        roomId: `local-${gameKey}-${Date.now()}`,
                        gameKey,
                        roomName: lang === 'ar' ? 'لعب محلي (نفس الجهاز)' : 'Local Pass & Play',
                        role: 'player',
                        playerCount: meta.defaultPlayers,
                        entryFee: 0,
                        prizeAmount: 0,
                        subType: 'local_pass_play',
                        isHost: true,
                        hostId: profile.id,
                        hostName: profile.username,
                        hostAvatar: getPlayerAvatar(profile.username, profile.avatar_url),
                      })
                    }
                    className="group relative min-h-[170px] sm:min-h-[190px] rounded-2xl p-5 bg-gradient-to-b from-[#073f2d] via-[#05291d] to-[#031811] border-2 border-emerald-400/80 shadow-[0_0_28px_rgba(52,211,153,0.3)] hover:shadow-[0_0_40px_rgba(52,211,153,0.55)] hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center text-center gap-3 overflow-hidden cursor-pointer active:scale-[0.98]"
                  >
                    <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-36 h-20 rounded-full bg-emerald-400/35 blur-2xl group-hover:bg-emerald-300/50 transition-all" />
                    <div className="relative z-10 text-4xl sm:text-5xl drop-shadow-[0_0_18px_rgba(52,211,153,0.9)] group-hover:scale-110 transition-transform">
                      📱
                    </div>
                    <div className="relative z-10 space-y-1">
                      <div className="text-base sm:text-lg font-black text-white">
                        {lang === 'ar' ? '📱 لعب على نفس الجهاز' : '📱 Local Same Device'}
                      </div>
                      <div className="text-xs text-emerald-200/85 font-semibold">
                        {lang === 'ar' ? 'أنت وأصحابك مجاناً' : 'Pass & Play (Free)'}
                      </div>
                    </div>
                  </button>

                  {/* Card 3: Rooms & Create Room (Gold/Amber Neon) */}
                  <button
                    type="button"
                    onClick={() => setViewMode('rooms')}
                    className="group relative min-h-[170px] sm:min-h-[190px] rounded-2xl p-5 bg-gradient-to-b from-[#4a350b] via-[#2f2106] to-[#191103] border-2 border-amber-400/85 shadow-[0_0_28px_rgba(251,191,36,0.3)] hover:shadow-[0_0_40px_rgba(251,191,36,0.55)] hover:-translate-y-1 transition-all duration-300 flex flex-col items-center justify-center text-center gap-3 overflow-hidden cursor-pointer active:scale-[0.98]"
                  >
                    <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 w-36 h-20 rounded-full bg-amber-400/35 blur-2xl group-hover:bg-amber-300/50 transition-all" />
                    <div className="relative z-10 text-4xl sm:text-5xl drop-shadow-[0_0_18px_rgba(251,191,36,0.9)] group-hover:scale-110 transition-transform">
                      👑
                    </div>
                    <div className="relative z-10 space-y-1">
                      <div className="text-base sm:text-lg font-black text-white">
                        {lang === 'ar' ? '👑 الغرف وإنشاء غرفة' : '👑 Rooms & Create Room'}
                      </div>
                      <div className="text-xs text-amber-200/85 font-semibold">
                        {lang === 'ar' ? 'ادعُ أصدقاءك أو استقبل لاعبين' : 'Invite friends or host'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            ) : viewMode === 'random_setup' ? (
              <div className="max-w-lg mx-auto py-3 space-y-5">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setViewMode('home')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    {lang === 'ar' ? '→ رجوع' : '← Back'}
                  </button>
                  <div className="text-sm font-black text-cyan-300">
                    ⚡ {lang === 'ar' ? 'تجهيز جيم عشوائي' : 'Setup Random Match'}
                  </div>
                </div>

                {/* Player Count */}
                {meta.supportedPlayers.length > 1 && (
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-300 block">
                      {lang === 'ar' ? '👥 عدد اللاعبين في الطاولة:' : '👥 Number of Players:'}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {meta.supportedPlayers.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setRandomPlayers(cnt)}
                          className={`py-3 rounded-2xl border-2 font-black text-sm cursor-pointer transition ${
                            randomPlayers === cnt
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_18px_rgba(34,211,238,0.3)]'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {cnt} {lang === 'ar' ? 'لاعبين' : 'Players'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ludo Core Settings */}
                {gameKey === 'ludo' && (
                  <>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-300 block">
                        {lang === 'ar' ? '♟️ عدد القطع:' : '♟️ Pieces Count:'}
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setRandomPieceCount(2)}
                          className={`py-2.5 rounded-xl border-2 font-black text-xs cursor-pointer transition ${
                            randomPieceCount === 2
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          ⚡ {lang === 'ar' ? '2 قطع (سريعة)' : '2 Pieces (Fast)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRandomPieceCount(4)}
                          className={`py-2.5 rounded-xl border-2 font-black text-xs cursor-pointer transition ${
                            randomPieceCount === 4
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          👑 {lang === 'ar' ? '4 قطع (كلاسيك)' : '4 Pieces (Classic)'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-300 block">
                        {lang === 'ar' ? '🏆 قاعدة الفوز:' : '🏆 Win Rule:'}
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setRandomWinRule('all')}
                          className={`py-2.5 rounded-xl border-2 font-black text-xs cursor-pointer transition ${
                            randomWinRule === 'all'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {lang === 'ar' ? 'كل القطع تصل' : 'All Pieces Home'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRandomWinRule('first')}
                          className={`py-2.5 rounded-xl border-2 font-black text-xs cursor-pointer transition ${
                            randomWinRule === 'first'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {lang === 'ar' ? 'أول قطعة تصل (سريع)' : 'First Piece Home'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-300 block">
                        {lang === 'ar' ? '🎨 شكل اللوحة:' : '🎨 Board Theme:'}
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { id: 'classic', labelAr: 'كلاسيك', labelEn: 'Classic' },
                          { id: 'space', labelAr: 'فضاء', labelEn: 'Space' },
                          { id: 'underwater', labelAr: 'أعماق', labelEn: 'Ocean' },
                          { id: 'ancient', labelAr: 'فرعوني', labelEn: 'Ancient' },
                        ].map((skin) => (
                          <button
                            key={skin.id}
                            type="button"
                            onClick={() => setRandomBoardSkin(skin.id)}
                            className={`py-2 rounded-xl border font-bold text-xs cursor-pointer transition ${
                              randomBoardSkin === skin.id
                                ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {lang === 'ar' ? skin.labelAr : skin.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Entry Stake */}
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-300 block">
                    {lang === 'ar' ? '🪙 قيمة الدخول (الرهان):' : '🪙 Entry Stake:'}
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[50, 100, 250, 500].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRandomStake(val)}
                        className={`py-2.5 rounded-xl border font-black text-xs cursor-pointer transition ${
                          randomStake === val
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        🪙 {val}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                  <span>{lang === 'ar' ? '🏆 الجائزة المتوقعة:' : '🏆 Expected Prize:'}</span>
                  <span className="font-black text-emerald-400">
                    🪙 {Math.round(randomStake * (randomPlayers === 2 ? 1.9 : 3.8))}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleStartRandomMatchmaking}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-500 hover:from-cyan-300 hover:to-indigo-400 text-slate-950 font-black text-sm shadow-[0_0_24px_rgba(34,211,238,0.45)] cursor-pointer active:scale-95 transition"
                >
                  🔍 {lang === 'ar' ? 'ابحث عن لاعبين وابدأ الجيم' : 'Find Players & Start Match'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode('home')}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-black text-slate-200 cursor-pointer transition flex items-center gap-1.5"
                  >
                    <span>{lang === 'ar' ? '→ رجوع للخيارات الرئيسية' : '← Back to Modes'}</span>
                  </button>
                </div>

            {/* Main Tabs: Active Live Rooms vs Create Room */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab('browse')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    tab === 'browse'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-slate-950 shadow-lg shadow-amber-950/50 border border-amber-400'
                      : 'bg-slate-800/60 text-slate-400 hover:text-white border border-slate-700/50'
                  }`}
                >
                  <span>👥</span>
                  <span>{lang === 'ar' ? 'الغرف المتاحة حالياً' : 'Available Rooms'}</span>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-1.5 py-0.5 rounded-full border border-emerald-500/30">
                    {(myPermanentRoom ? 1 : 0) + liveLudoRooms.length + meta.activeTables.filter((t) => t.id !== myPermanentRoom?.id && !liveLudoRooms.some((lr) => lr.id === t.id)).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    tab === 'create'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-slate-950 shadow-lg shadow-amber-950/50 border border-amber-400'
                      : 'bg-slate-800/60 text-slate-400 hover:text-white border border-slate-700/50'
                  }`}
                >
                  <span>👑</span>
                  <span>{lang === 'ar' ? 'إنشاء غرفة باسمك' : 'Create Room In Your Name'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Host Quick Settings Button if Player has a Permanent Room */}
                {myPermanentRoom && (
                  <button
                    type="button"
                    onClick={() => openRoomSettings(myPermanentRoom)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/70 hover:bg-slate-700 border border-slate-600 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                  >
                    <span>⚙️</span>
                    <span>{lang === 'ar' ? 'خلفيات وإعدادات غرفتي' : 'Room Settings & Wallpaper'}</span>
                  </button>
                )}

                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-800">
                  <span>🎙️</span>
                  <span>{lang === 'ar' ? 'متاح دخول لاعبين ومتفرجين' : 'Players & Spectators'}</span>
                </div>
              </div>
            </div>

            {/* TAB 1: STREAMLINED CREATE TABLE */}
            {tab === 'create' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setShowCustomize((v) => !v)}
                  className="w-full py-2 px-3.5 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 flex items-center justify-between cursor-pointer transition"
                >
                  <span>🎨 {lang === 'ar' ? 'تخصيص اسم الغرفة والخلفية والإعلان (اختياري)' : 'Customize Name, Wallpaper & Greeting (Optional)'}</span>
                  <span className="text-amber-400">{showCustomize ? '▲' : '▼'}</span>
                </button>

                {showCustomize && (
                  <div className="space-y-4 p-3 rounded-2xl bg-slate-950/40 border border-slate-800/80">
                    {/* 1. Room Name & Announcement */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <span>👑</span>
                          <span>{lang === 'ar' ? 'اسم الغرفة / المجلس:' : 'Room Name:'}</span>
                        </label>
                        <input
                          type="text"
                          value={roomNameInput}
                          onChange={(e) => setRoomNameInput(e.target.value)}
                          maxLength={40}
                          className="w-full bg-slate-950/80 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400 transition-all font-medium"
                          placeholder={lang === 'ar' ? 'اكتب اسم الغرفة...' : 'Enter room name...'}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                          <span>🎙️</span>
                          <span>{lang === 'ar' ? 'رسالة الترحيب وإعلان الغرفة:' : 'Welcome Announcement:'}</span>
                        </label>
                        <input
                          type="text"
                          value={roomAnnouncementInput}
                          onChange={(e) => setRoomAnnouncementInput(e.target.value)}
                          maxLength={80}
                          className="w-full bg-slate-950/80 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-amber-400 transition-all font-medium"
                          placeholder={lang === 'ar' ? 'اكتب رسالة لرواد الغرفة والمتفرجين...' : 'Welcome message for players and spectators...'}
                        />
                      </div>
                    </div>

                    {/* 2. Room Wallpaper / Theme Selector */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <label className="font-bold text-slate-300 flex items-center gap-1.5">
                          <span>🎨</span>
                          <span>{lang === 'ar' ? 'اختر خلفية وثيم الروم:' : 'Choose Room Wallpaper & Theme:'}</span>
                        </label>
                        <span className="text-[11px] text-amber-400 font-bold">
                          {getRoomWallpaper(selectedWallpaperId).nameAr}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-[200px] overflow-y-auto p-1 border border-slate-800/80 rounded-2xl bg-slate-950/60">
                        {ROOM_WALLPAPERS.map((wp) => {
                          const isSelected = selectedWallpaperId === wp.id;
                          return (
                            <div
                              key={wp.id}
                              onClick={() => setSelectedWallpaperId(wp.id)}
                              className={`group relative rounded-xl overflow-hidden cursor-pointer border-2 transition-all p-2 flex flex-col justify-between aspect-[16/10] bg-slate-900 ${
                                isSelected
                                  ? 'border-amber-400 ring-2 ring-amber-400/40 shadow-[0_0_20px_rgba(245,158,11,0.4)]'
                                  : 'border-slate-800 hover:border-slate-600 opacity-80 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={wp.image}
                                alt={wp.nameAr}
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className={`absolute inset-0 bg-gradient-to-t ${wp.themeGradient} opacity-85 group-hover:opacity-75 transition-opacity`} />

                              <div className="relative z-10 flex justify-between items-start">
                                <span className="text-sm sm:text-base filter drop-shadow">{wp.icon}</span>
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-slate-950/80 border border-white/20 text-white">
                                  {wp.tagAr}
                                </span>
                              </div>

                              <div className="relative z-10">
                                <div className="text-[11px] font-black text-white line-clamp-1 group-hover:text-amber-300 transition-colors">
                                  {wp.nameAr}
                                </div>
                                {isSelected && (
                                  <div className="text-[9px] text-amber-300 font-bold flex items-center gap-1 mt-0.5">
                                    <span>✓</span>
                                    <span>{lang === 'ar' ? 'الخلفية المختارة' : 'Selected'}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Table Stake / Entry Fee */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <label className="font-bold text-slate-300 flex items-center gap-1.5">
                      <span>🪙</span>
                      <span>{lang === 'ar' ? 'رسوم الدخول والرهان على الطاولة:' : 'Table Entry Fee & Stakes:'}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {[50, 100, 250, 500].map((fee) => {
                      const isDisabled = profile.gold_coins < fee;
                      const isSelected = entryFee === fee;
                      return (
                        <button
                          key={fee}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => setEntryFee(fee)}
                          className={`p-2.5 rounded-xl border transition-all cursor-pointer text-center ${
                            isSelected
                              ? 'bg-gradient-to-br from-amber-500/30 to-yellow-600/30 border-amber-400 text-amber-300 shadow-md'
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                          } ${isDisabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                        >
                          <div className="text-xs font-black flex items-center justify-center gap-1">
                            <span>🪙</span>
                            <span>{fee}</span>
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            {fee === 50 ? (lang === 'ar' ? 'مبتدئين' : 'Casual') : fee === 100 ? (lang === 'ar' ? 'هواة' : 'Amateur') : fee === 250 ? (lang === 'ar' ? 'محترفين' : 'Pro') : (lang === 'ar' ? 'ملوكي VIP' : 'VIP')}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Table Size */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <span>👥</span>
                    <span>{lang === 'ar' ? 'عدد مقاعد طاولة اللعب:' : 'Table Player Count:'}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPlayerCount(2)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer text-xs font-black flex items-center justify-center gap-2 ${
                        playerCount === 2
                          ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-md'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>⚡</span>
                      <span>{lang === 'ar' ? 'لاعبان (مواجهة ثنائية سريعة)' : '2 Players (1v1 Duel)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayerCount(4)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer text-xs font-black flex items-center justify-center gap-2 ${
                        playerCount === 4
                          ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-md'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{meta.seatIcon}</span>
                      <span>{lang === 'ar' ? '4 لاعبين (طاولة كاملة)' : '4 Players (Full Table)'}</span>
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-400 hover:to-yellow-500 text-slate-950 font-black text-sm sm:text-base shadow-[0_0_25px_rgba(245,158,11,0.4)] active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>👑</span>
                    <span>
                      {lang === 'ar' ? `فتح الغرفة وبدء المجلس (الرهان: ${entryFee} 🪙)` : `Open Room & Start Table (${entryFee} 🪙)`}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: GAME-THEMED ROOM CARDS + JOIN BY CODE */}
            {tab === 'browse' && (
              <div className="space-y-3">
                {/* Join Friend's Room by Code */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = joinCodeInput.trim();
                    if (!code) return;
                    startEntryFlow({
                      roomId: code,
                      gameKey,
                      roomName: lang === 'ar' ? `غرفة ${code}` : `Room ${code}`,
                      role: 'player',
                      playerCount: meta.defaultPlayers,
                      entryFee: 50,
                      prizeAmount: 50 * (meta.defaultPlayers === 2 ? 1.9 : 3.8),
                      hostId: profile.id,
                      hostName: profile.username,
                      hostAvatar: getPlayerAvatar(profile.username, profile.avatar_url),
                    });
                  }}
                  className="flex items-center gap-2 p-2.5 rounded-2xl bg-slate-950/75 border border-slate-800"
                >
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder={lang === 'ar' ? '🔑 أدخل كود غرفة صديقك للانضمام فوراً...' : '🔑 Enter friend room code to join...'}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer transition"
                  >
                    {lang === 'ar' ? 'دخول بالكود' : 'Join Code'}
                  </button>
                </form>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {[
                    ...(myPermanentRoom ? [myPermanentRoom] : []),
                    ...liveLudoRooms.filter((lr) => lr.id !== myPermanentRoom?.id),
                    ...meta.activeTables.filter(
                      (t) => t.id !== myPermanentRoom?.id && !liveLudoRooms.some((lr) => lr.id === t.id)
                    ),
                  ].map((room) => {
                    const amIOwnerCard =
                      room.hostId === profile.id || room.id === getOwnerRoomId(profile.id, gameKey);
                    const isFull = room.currentPlayers >= room.playerCount;
                    const isInGame = room.status === 'in_game';
                    const wp = getRoomWallpaper(room.backgroundId);

                    return (
                      <div
                        key={room.id}
                        className={`rounded-3xl overflow-hidden transition-all duration-300 shadow-xl group relative border flex flex-col justify-between ${
                          amIOwnerCard
                            ? 'bg-slate-900/90 border-amber-400/80 shadow-[0_0_30px_rgba(245,158,11,0.3)] hover:border-amber-300 ring-1 ring-amber-400/50'
                            : isInGame
                            ? 'bg-slate-900/90 border-purple-500/60 shadow-[0_0_25px_rgba(168,85,247,0.2)] hover:border-purple-400'
                            : 'bg-slate-900/90 border-slate-700/80 hover:border-amber-400/70 shadow-lg'
                        }`}
                      >
                        {/* 1. Game Themed Header Banner (خلفية اللعبة وثيم الروم) */}
                        <div className="relative h-20 sm:h-22 w-full overflow-hidden bg-slate-950 flex items-start justify-between p-3">
                          <img
                            src={wp.image}
                            alt={wp.nameAr}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className={`absolute inset-0 bg-gradient-to-b ${wp.themeGradient} opacity-85`} />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-black/40" />

                          {/* Top-Right: Game Category Tag */}
                          <div className="relative z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-md border border-white/20 text-[10px] font-black text-amber-300 shadow">
                            <span>{wp.icon}</span>
                            <span>{wp.tagAr}</span>
                          </div>

                          {/* Top-Left: Status & Settings Button */}
                          <div className="relative z-10 flex items-center gap-1.5">
                            {amIOwnerCard && (
                              <button
                                type="button"
                                onClick={() => openRoomSettings(room)}
                                className="px-2 py-1 rounded-lg bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-black text-[10px] flex items-center gap-1 shadow-md cursor-pointer transition-all active:scale-95"
                                title="اضغط لتغيير خلفية وإعدادات الروم"
                              >
                                <span>⚙️</span>
                                <span>{lang === 'ar' ? 'الخلفيات' : 'Wallpaper'}</span>
                              </button>
                            )}

                            <span
                              className={`text-[10px] font-black px-2.5 py-1 rounded-full border backdrop-blur-md flex items-center gap-1 ${
                                isInGame
                                  ? 'bg-purple-950/80 border-purple-400/60 text-purple-200 animate-pulse'
                                  : 'bg-emerald-950/80 border-emerald-400/60 text-emerald-200'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${isInGame ? 'bg-purple-400 animate-ping' : 'bg-emerald-400 animate-ping'}`} />
                              <span>{isInGame ? (lang === 'ar' ? 'المباراة جارية ⚔️' : 'Live Match') : (lang === 'ar' ? 'في انتظار لاعبين' : 'Waiting')}</span>
                            </span>
                          </div>
                        </div>

                        {/* 2. Host Profile Section (صورة البروفايل اللى اختاره اللاعب) */}
                        <div className="px-4 pt-1 pb-3 space-y-3 relative z-10">
                          <div className="flex items-center gap-3">
                            {/* Host Avatar with Golden VIP Ring */}
                            <div
                              onClick={() => {
                                if (amIOwnerCard) openRoomSettings(room);
                              }}
                              className={`relative cursor-pointer transition-transform group-hover:scale-105 ${
                                amIOwnerCard ? 'ring-2 ring-amber-400 rounded-full' : ''
                              }`}
                              title={amIOwnerCard ? 'اضغط لتغيير خلفيات وإعدادات الروم 🎨' : room.hostName}
                            >
                              <div className="w-13 h-13 rounded-full p-0.5 bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-600 shadow-[0_0_15px_rgba(245,158,11,0.5)]">
                                <img
                                  src={room.hostAvatar}
                                  alt={room.hostName}
                                  className="w-full h-full rounded-full object-cover bg-slate-950 border border-slate-900"
                                />
                              </div>
                              <span className="absolute -bottom-1 -right-1 text-xs filter drop-shadow">
                                {room.flag}
                              </span>
                              {amIOwnerCard && (
                                <span className="absolute -top-1 -left-1 bg-amber-500 text-slate-950 text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow">
                                  👑
                                </span>
                              )}
                            </div>

                            {/* Host Name, Room Title & Level */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="text-xs sm:text-sm font-black text-white truncate">
                                  {lang === 'ar' ? room.nameAr : room.nameEn}
                                </h3>
                                {amIOwnerCard && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-black text-[9px] border border-amber-400/40">
                                    👑 {lang === 'ar' ? 'غرفتك الدائمة' : 'Your Room'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span className="font-bold text-amber-200">
                                  {lang === 'ar' ? `المضيف: ${room.hostName}` : `Host: ${room.hostName}`}
                                </span>
                                {room.roomLevel && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-black text-[9px] border border-amber-400/30">
                                    ⭐ Lv.{room.roomLevel}
                                  </span>
                                )}
                                {room.isOpen === false && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 font-black text-[9px] border border-rose-400/40">
                                    🔒 مقفلة مؤقتاً
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Room Announcement Speech Bubble */}
                          {room.announcement && (
                            <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-1.5 line-clamp-1 italic">
                              <span className="text-amber-400">🎙️</span>
                              <span>&ldquo;{room.announcement}&rdquo;</span>
                            </div>
                          )}

                          {/* 3. Visual Game Table & Seats (مقاعد اللعب المرئية والمتفرجين) */}
                          <div className="bg-slate-950/60 p-2.5 rounded-2xl border border-slate-800/70 flex items-center justify-between gap-2">
                            {/* Visual Seats representation */}
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-slate-400 font-bold ml-1">
                                {lang === 'ar' ? meta.tableLabelAr : meta.tableLabelEn}
                              </span>
                              <div className="flex items-center gap-1">
                                {Array.from({ length: room.playerCount }).map((_, seatIdx) => {
                                  const isOccupied = seatIdx < room.currentPlayers;
                                  const seatColors = ['text-emerald-400', 'text-sky-400', 'text-amber-400', 'text-rose-400'];
                                  return (
                                    <div
                                      key={seatIdx}
                                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] border transition-all ${
                                        isOccupied
                                          ? `bg-slate-900 border-amber-400/70 shadow-sm ${seatColors[seatIdx % 4]}`
                                          : 'bg-slate-950/80 border-dashed border-slate-700 text-slate-600'
                                      }`}
                                      title={isOccupied ? `لاعب ${seatIdx + 1}` : 'مقعد شاغر'}
                                    >
                                      {isOccupied ? meta.seatIcon : '+'}
                                    </div>
                                  );
                                })}
                              </div>
                              <span className={`text-[11px] font-bold mr-1 ${isInGame ? 'text-purple-300' : isFull ? 'text-amber-400' : 'text-emerald-400'}`}>
                                {room.currentPlayers}/{room.playerCount}
                              </span>
                            </div>

                            {/* Voice Spectators Count */}
                            <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-300 bg-cyan-950/40 px-2 py-1 rounded-xl border border-cyan-800/40">
                              <span>🎙️</span>
                              <span>{room.spectatorsCount + (room.currentPlayers > 1 ? room.currentPlayers : 1)}</span>
                              <span className="text-[9px] text-slate-400 hidden sm:inline">{lang === 'ar' ? 'متفرج' : 'watching'}</span>
                            </div>

                            {/* Stake & Prize Info */}
                            <div className="text-right">
                              <div className="text-[9px] text-slate-400">{lang === 'ar' ? 'رسوم الدخول' : 'Entry'}</div>
                              <div className="font-black text-amber-300 text-xs">🪙 {room.entryFee}</div>
                            </div>
                          </div>

                          {/* 4. Action Buttons: Enter + Share + WhatsApp */}
                          <div className="pt-0.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleJoinActiveRoom(room)}
                              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-98 ${
                                amIOwnerCard
                                  ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 hover:from-amber-400 hover:to-yellow-300 text-slate-950 border border-amber-200 shadow-amber-950/50'
                                  : isInGame || isFull
                                  ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white border border-purple-400/50 shadow-purple-950/40'
                                  : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 border border-emerald-300 shadow-emerald-950/40'
                              }`}
                            >
                              <span>{amIOwnerCard ? '👑' : isInGame || isFull ? '🎙️' : '🚪'}</span>
                              <span className="truncate">
                                {amIOwnerCard
                                  ? (lang === 'ar' ? 'ادخل غرفتك الآن' : 'Enter Your Room')
                                  : isInGame
                                  ? (lang === 'ar' ? 'مشاهدة المباراة' : 'Spectate')
                                  : isFull
                                  ? (lang === 'ar' ? 'استمع بالمايك 🎙️' : 'Spectate')
                                  : (lang === 'ar' ? `دخول (${room.entryFee} 🪙)` : `Join (${room.entryFee} 🪙)`)}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleShareRoom(room.id, lang === 'ar' ? room.nameAr : room.nameEn, false)}
                              className="py-2.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-bold cursor-pointer transition shrink-0"
                              title={lang === 'ar' ? 'نسخ رابط الدعوة والمشاركة' : 'Share Invite Link'}
                            >
                              📤
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleShareRoom(room.id, lang === 'ar' ? room.nameAr : room.nameEn, true)}
                              className="py-2.5 px-2.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/50 text-emerald-300 text-xs font-bold cursor-pointer transition shrink-0"
                              title={lang === 'ar' ? 'مشاركة على واتساب' : 'Share on WhatsApp'}
                            >
                              💬
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
              </>
            )}

          </div>
        )}

        {/* 5. ROOM SETTINGS & WALLPAPERS MODAL (إعدادات وخلفيات الروم مثل برامج الدردشة) */}
        {showRoomSettingsModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 animate-fadeIn">
            <div className="w-full max-w-2xl bg-slate-900 border border-amber-400/70 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
              {/* Settings Header */}
              <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/90">
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">⚙️</span>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-amber-300">
                      {lang === 'ar' ? 'إعدادات وخلفيات الروم' : 'Room Settings & Wallpaper'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {lang === 'ar' ? 'تخصيص ثيم وخلفية الغرفة والاسم والرسالة الترحيبية' : 'Customize room theme, wallpaper, name & welcome message'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowRoomSettingsModal(false)}
                  className="text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/60 hover:bg-rose-950/60 text-xs font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Settings Body */}
              <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
                {/* Live Preview Card */}
                <div className="relative rounded-2xl overflow-hidden border border-amber-400/50 shadow-lg h-28 flex flex-col justify-end p-3">
                  <img
                    src={getRoomWallpaper(editWallpaperId).image}
                    alt="Preview"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className={`absolute inset-0 bg-gradient-to-t ${getRoomWallpaper(editWallpaperId).themeGradient} opacity-85`} />
                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-full border-2 border-amber-400 overflow-hidden shadow">
                        <img src={getPlayerAvatar(profile.username, profile.avatar_url)} alt="Avatar" className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-black text-white flex items-center gap-1">
                          <span>{editRoomName || profile.username}</span>
                          <span className="text-xs">👑</span>
                        </div>
                        <div className="text-[10px] text-amber-300 font-bold">
                          {getRoomWallpaper(editWallpaperId).nameAr}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-950/80 border border-white/20 text-white">
                      معاينة حية للمجلس 👁️
                    </span>
                  </div>
                </div>

                {/* Wallpapers Gallery */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span>🎨</span>
                      <span>{lang === 'ar' ? 'اختر خلفية الروم (اضغط لتغيير الخلفية):' : 'Select Room Wallpaper:'}</span>
                    </span>
                    <span className="text-amber-400 font-bold text-[11px]">
                      {getRoomWallpaper(editWallpaperId).nameAr}
                    </span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[190px] overflow-y-auto p-1 border border-slate-800 rounded-xl bg-slate-950/60">
                    {ROOM_WALLPAPERS.map((wp) => {
                      const isSel = editWallpaperId === wp.id;
                      return (
                        <div
                          key={wp.id}
                          onClick={() => setEditWallpaperId(wp.id)}
                          className={`relative rounded-xl overflow-hidden cursor-pointer border-2 transition-all p-2 flex flex-col justify-between aspect-[16/10] ${
                            isSel
                              ? 'border-amber-400 ring-2 ring-amber-400/50 shadow-lg'
                              : 'border-slate-800 opacity-75 hover:opacity-100 hover:border-slate-600'
                          }`}
                        >
                          <img src={wp.image} alt={wp.nameAr} className="absolute inset-0 w-full h-full object-cover" />
                          <div className={`absolute inset-0 bg-gradient-to-t ${wp.themeGradient} opacity-85`} />
                          <div className="relative z-10 flex justify-between items-start">
                            <span className="text-sm">{wp.icon}</span>
                            {isSel && <span className="text-amber-300 text-xs font-black">✓</span>}
                          </div>
                          <div className="relative z-10 text-[10px] font-bold text-white line-clamp-1">
                            {wp.nameAr}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Edit Room Name */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <span>✏️</span>
                    <span>{lang === 'ar' ? 'اسم الغرفة:' : 'Room Name:'}</span>
                  </label>
                  <input
                    type="text"
                    value={editRoomName}
                    onChange={(e) => setEditRoomName(e.target.value)}
                    maxLength={40}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 font-medium"
                  />
                </div>

                {/* Edit Announcement */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <span>🎙️</span>
                    <span>{lang === 'ar' ? 'رسالة ترحيبية / إعلان الغرفة:' : 'Room Announcement:'}</span>
                  </label>
                  <input
                    type="text"
                    value={editAnnouncement}
                    onChange={(e) => setEditAnnouncement(e.target.value)}
                    maxLength={90}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400 font-medium"
                    placeholder={lang === 'ar' ? 'أهلاً بكم في مجلسنا.. نورتونا!' : 'Welcome everyone!'}
                  />
                </div>

                {/* Edit Stake & Table Size */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-300">{lang === 'ar' ? 'رسوم الدخول:' : 'Stake:'}</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[50, 100, 250, 500].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setEditStake(s)}
                          className={`py-1.5 rounded-lg border text-xs font-black transition-all ${
                            editStake === s
                              ? 'bg-amber-500/30 border-amber-400 text-amber-300'
                              : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          🪙 {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-300">{lang === 'ar' ? 'المقاعد والخصوصية:' : 'Seats & Privacy:'}</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditMaxPlayers(2)}
                        className={`py-1.5 rounded-lg border text-xs font-black ${
                          editMaxPlayers === 2
                            ? 'bg-amber-500/30 border-amber-400 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        ⚡ 2 لاعبين
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMaxPlayers(4)}
                        className={`py-1.5 rounded-lg border text-xs font-black ${
                          editMaxPlayers === 4
                            ? 'bg-amber-500/30 border-amber-400 text-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        🎲 4 لاعبين
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditIsOpen(!editIsOpen)}
                      className={`w-full py-1.5 mt-1 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                        editIsOpen
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                          : 'bg-rose-950/40 border-rose-500/50 text-rose-300'
                      }`}
                    >
                      <span>{editIsOpen ? '🌐' : '🔒'}</span>
                      <span>{editIsOpen ? (lang === 'ar' ? 'الغرفة عامة ومفتوحة للجميع' : 'Room is Public') : (lang === 'ar' ? 'الغرفة مقفلة مؤقتاً' : 'Room is Locked')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Settings Footer */}
              <div className="p-3.5 border-t border-slate-800 bg-slate-950/90 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRoomSettingsModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveRoomSettings}
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 text-xs font-black shadow-md transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                >
                  <span>💾</span>
                  <span>{lang === 'ar' ? 'حفظ وتطبيق التغييرات' : 'Save & Apply'}</span>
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
