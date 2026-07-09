import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  Plus, Eye, ChevronRight, MapPin, Navigation, Locate,
  MessageCircle, Radio, Camera, Zap, X,
  Music, Clock, Users, WifiOff,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { CreateGroupSheet } from "./group/CreateGroupSheet";
import { MyGroupsSheet } from "./group/MyGroupsSheet";
import { GroupActionsSheet } from "./group/GroupActionsSheet";
import { InviteSheet } from "./group/InviteSheet";
import { GroupSettingsSheet } from "./group/GroupSettingsSheet";
import { JoinGroupScreen } from "./group/JoinGroupScreen";
import { FestivalMapLayer } from "./MapLayers";
import { RealMapView, MapMember } from "./RealMapView";
import { ARCameraView } from "./ARCameraView";
import { OfflineBanner } from "./shared";
import { OfflineState } from "./OfflineState";
import { haversineMeters, formatDistance, formatRelativeTime, isStalePeer } from "../lib/geo";
import { DEFAULT_LOCATION } from "../hooks/useGeolocation";
import type { PeerLocation } from "../hooks/useLocationRoom";

// The festival SVG is a stylised illustration, not a geo-referenced tile —
// this maps real lat/lng onto it (centred on the island) so member markers
// land in roughly the right spot instead of not appearing at all.
function geoToFestivalPercent(lat: number, lng: number): { x: number; y: number } {
  const spanLat = 0.012;
  const spanLng = 0.010;
  const x = 50 + ((lng - DEFAULT_LOCATION.lng) / spanLng) * 45;
  const y = 50 - ((lat - DEFAULT_LOCATION.lat) / spanLat) * 45;
  return { x: Math.min(92, Math.max(8, x)), y: Math.min(88, Math.max(14, y)) };
}

function peerToFriend(peer: PeerLocation, myLocation: { lat: number; lng: number }) {
  return {
    id: peer.id,
    name: peer.name,
    avatar: peer.avatar,
    status: (isStalePeer(peer.lastUpdated) ? "offline" : "online") as "online" | "offline",
    distance: formatDistance(haversineMeters(myLocation, peer)),
    lastSeen: formatRelativeTime(peer.lastUpdated),
  };
}

export function PeopleMap() {
  const {
    currentUser,
    activeEvent,
    festivalMode,
    setFestivalMode,
    selectedFriend,
    setSelectedFriend,
    showNavigation,
    setShowNavigation,
    showReunion,
    setShowReunion,
    visibilityMode,
    setVisibilityMode,
    hasGroup,
    userGroups,
    activeGroupId,
    createGroup,
    joinGroup,
    switchActiveGroup,
    renameGroup,
    leaveGroup,
    myLocation,
    geoStatus,
    roomPeers,
    roomConnectionState,
    roomEvents,
  } = useApp();

  const [recenterTrigger, setRecenterTrigger]   = useState(0);
  const [showCreateSheet, setShowCreateSheet]   = useState(false);
  const [renamingGroupId, setRenamingGroupId]   = useState<string | null>(null);
  const [showGroupSheet, setShowGroupSheet]     = useState(false);
  const [showGroupActions, setShowGroupActions] = useState(false);
  const [invitingGroupId, setInvitingGroupId]   = useState<string | null>(null);
  const [showGroupSettings, setShowGroupSettings] = useState<string | null>(null);
  const [showJoinScreen, setShowJoinScreen]     = useState(false);
  const [showVisibilitySheet, setShowVisibilitySheet] = useState(false);
  const [showFriendActions, setShowFriendActions] = useState(false);
  const [navMode, setNavMode]                   = useState<"map" | "ar">("map");
  const [showOfflineState, setShowOfflineState] = useState(false);
  const [showPeopleSheet, setShowPeopleSheet]   = useState(false);
  const [isOffline, setIsOffline]               = useState(false);
  const [selectedStage, setSelectedStage]       = useState<string | null>(null);
  const [focusMemberId, setFocusMemberId]       = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger]         = useState(0);
  const [toast, setToast]                       = useState<{ id: string; text: string } | null>(null);
  const [festivalToast, setFestivalToast]       = useState(false);

  const activeGroup = userGroups.find((g) => g.id === activeGroupId) ?? null;
  const canUseFestivalMode = !!activeEvent?.hasOfflineMap;

  // Auto-activate + confirm the moment a downloaded map makes festival mode
  // available while already on this screen (C1.2).
  const prevHasOfflineMap = useRef(activeEvent?.hasOfflineMap ?? false);
  useEffect(() => {
    const has = activeEvent?.hasOfflineMap ?? false;
    if (has && !prevHasOfflineMap.current) {
      setFestivalToast(true);
      const t = setTimeout(() => setFestivalToast(false), 3500);
      prevHasOfflineMap.current = has;
      return () => clearTimeout(t);
    }
    prevHasOfflineMap.current = has;
  }, [activeEvent?.hasOfflineMap]);

  const userLat = myLocation.lat;
  const userLng = myLocation.lng;

  const mapMembers: MapMember[] = useMemo(() => {
    const self: MapMember = {
      id: currentUser.id,
      name: currentUser.name,
      avatar: currentUser.avatar,
      lat: userLat,
      lng: userLng,
      isCurrentUser: true,
      status: "online",
    };
    const others: MapMember[] = roomPeers.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      lat: p.lat,
      lng: p.lng,
      isCurrentUser: false,
      distance: formatDistance(haversineMeters({ lat: userLat, lng: userLng }, p)),
      status: isStalePeer(p.lastUpdated) ? "offline" : "online",
    }));
    return [self, ...others];
  }, [currentUser, roomPeers, userLat, userLng]);

  const focusTarget = useMemo((): [number, number] | null => {
    const target = mapMembers.find((m) => m.id === focusMemberId);
    return target ? [target.lat, target.lng] : null;
  }, [mapMembers, focusMemberId]);

  // Live position of whichever friend is selected for walk-to-friend — looked
  // up fresh each render so the route line tracks their real movement.
  const selectedFriendPeer = selectedFriend ? roomPeers.find((p) => p.id === selectedFriend.id) : undefined;
  const routeTarget: [number, number] | null = selectedFriendPeer
    ? [selectedFriendPeer.lat, selectedFriendPeer.lng]
    : null;

  const handleMemberClick = useCallback(
    (id: string) => {
      if (id === currentUser.id) return;
      const peer = roomPeers.find((p) => p.id === id);
      if (!peer) return;
      setSelectedFriend(peerToFriend(peer, { lat: userLat, lng: userLng }));
      setShowFriendActions(true);
    },
    [roomPeers, currentUser.id, userLat, userLng, setSelectedFriend]
  );

  const handleFocusMember = useCallback((id: string) => {
    setFocusMemberId(id);
    setFocusTrigger((n) => n + 1);
    setShowPeopleSheet(false);
  }, []);

  // Transient "so-and-so joined/left" toast
  useEffect(() => {
    if (roomEvents.length === 0) return;
    const latest = roomEvents[roomEvents.length - 1];
    setToast({ id: latest.id, text: `${latest.name} ${latest.type === "join" ? "joined" : "left"} the room` });
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [roomEvents]);

  // Re-render periodically so "last seen Xm ago" / stale-peer status stay
  // accurate even when no new location messages are arriving.
  const [, forceTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceTick((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const handleOnMyWay = () => {
    setShowFriendActions(false);
    setNavMode("map");
    setShowNavigation(true);
  };

  // Notifications are requested here — the first genuine moment they'd pay
  // off — rather than up front during onboarding (H1.1).
  const requestNotificationPermission = async () => {
    try {
      if ("Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {
      // unsupported or blocked — proceed anyway
    }
  };

  const handlePoke = async (friendName: string) => {
    await requestNotificationPermission();
    setShowFriendActions(false);
    setToast({ id: `poke-${Date.now()}`, text: `Poked ${friendName} 👋` });
    setTimeout(() => setToast(null), 3000);
  };

  const handleRallyPin = async (friendName: string) => {
    await requestNotificationPermission();
    setShowFriendActions(false);
    setToast({ id: `rally-${Date.now()}`, text: `Rally pin sent to ${friendName}` });
    setTimeout(() => setToast(null), 3000);
  };

  const handleReunited = () => {
    setNavMode("map");
    setShowNavigation(false);
    setShowReunion(true);
    setTimeout(() => setShowReunion(false), 3500);
  };

  // Shared by both "Create a group" and "Rename group" — CreateGroupSheet
  // adapts its copy based on which one is in flight.
  const handleCreateOrRenameGroup = (name: string) => {
    if (renamingGroupId) {
      renameGroup(renamingGroupId, name);
      setRenamingGroupId(null);
      setShowCreateSheet(false);
      return;
    }
    const group = createGroup(name);
    setShowCreateSheet(false);
    setTimeout(() => setInvitingGroupId(group.id), 300);
  };

  const handleJoinGroup = (code: string) => {
    const ok = joinGroup(code);
    setShowJoinScreen(false);
    return ok;
  };

  const handleToggleFestivalMode = (wantsFestival: boolean) => {
    if (wantsFestival && !canUseFestivalMode) {
      setToast({ id: `locked-${Date.now()}`, text: "Download the festival map in My Events to unlock this" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setFestivalMode(wantsFestival);
  };

  if (showJoinScreen) {
    return (
      <JoinGroupScreen
        onBack={() => setShowJoinScreen(false)}
        onJoin={handleJoinGroup}
      />
    );
  }

  const showFestivalLayer = festivalMode && canUseFestivalMode;

  return (
    <div className="relative h-full bg-[#0A0A0F] overflow-hidden">

      {/* ── Map layer ── */}
      {showFestivalLayer ? (
        <div className="absolute inset-0">
          <FestivalMapLayer />
          {/* Festival stage markers */}
          <div className="absolute inset-0 mt-20 mb-24 pointer-events-none">
            {activeEvent?.stages.map((stage) => (
              <div
                key={stage.id}
                className="absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 pointer-events-auto"
                style={{ left: `${stage.location.x}%`, top: `${stage.location.y}%` }}
              >
                <button
                  onClick={() => setSelectedStage(stage.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-xs shadow-lg border border-white/20 backdrop-blur-md active:scale-95 transition-transform"
                  style={{ backgroundColor: stage.color + "dd" }}
                >
                  <Music className="w-3 h-3" />
                  <span>Lineup</span>
                </button>
                <div
                  className="w-5 h-5 rounded-full border-2 border-[#0A0A0F] shadow-lg"
                  style={{ backgroundColor: stage.color }}
                />
              </div>
            ))}
          </div>

          {/* Member markers (self + peers), positioned by real lat/lng — so
              "you" are always visible in festival mode too, not just stages. */}
          <div className="absolute inset-0 mt-20 mb-24 pointer-events-none">
            {mapMembers.map((m) => {
              const pos = geoToFestivalPercent(m.lat, m.lng);
              return (
                <div
                  key={m.id}
                  className={`absolute flex flex-col items-center gap-1 -translate-x-1/2 -translate-y-1/2 ${
                    m.isCurrentUser ? "pointer-events-none" : "pointer-events-auto"
                  }`}
                  style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                >
                  <button
                    type="button"
                    disabled={m.isCurrentUser}
                    onClick={() => handleMemberClick(m.id)}
                    aria-label={m.isCurrentUser ? "Your location" : `${m.name}, tap for options`}
                    className="relative flex flex-col items-center gap-1 active:scale-95 transition-transform"
                  >
                    {m.isCurrentUser && (
                      <div className="absolute w-11 h-11 rounded-full bg-lime-400/25 animate-ping" />
                    )}
                    <div
                      className={`relative w-11 h-11 rounded-full flex items-center justify-center text-xl border-2 shadow-lg ${
                        m.isCurrentUser ? "bg-lime-400 border-lime-300" : "bg-[#1E1E2E] border-white/20"
                      }`}
                    >
                      {m.avatar}
                      {!m.isCurrentUser && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-white/15 border border-white/30 flex items-center justify-center">
                          <ChevronRight className="w-2.5 h-2.5 text-white" />
                        </span>
                      )}
                    </div>
                    <div className="px-2 py-0.5 rounded-md bg-[#0E0E18]/90 border border-white/10 whitespace-nowrap">
                      <span className={`text-[10px] font-semibold ${m.isCurrentUser ? "text-lime-300" : "text-white"}`}>
                        {m.isCurrentUser ? `${m.name} · You` : m.name}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <RealMapView
          mode="default"
          center={[userLat, userLng]}
          zoom={16}
          members={mapMembers}
          onMemberClick={handleMemberClick}
          recenterTrigger={recenterTrigger}
          focusTarget={focusTarget}
          focusTrigger={focusTrigger}
        />
      )}

      {/* ── GPS / room status pills ── */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
        {geoStatus === "loading" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#141420]/90 backdrop-blur-md rounded-full border border-white/10">
            <div className="w-3 h-3 border-2 border-[#4CAF77] border-t-transparent rounded-full animate-spin" />
            <span className="text-white/70 text-xs">Finding your location…</span>
          </div>
        )}
        {geoStatus === "denied" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#F5A623]/15 backdrop-blur-md rounded-full border border-[#F5A623]/30">
            <WifiOff className="w-3 h-3 text-[#F5A623]" />
            <span className="text-[#F5A623] text-xs">Location off — showing a default spot</span>
          </div>
        )}
        {hasGroup && (
          <button
            onClick={() => setShowPeopleSheet(true)}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#141420]/90 backdrop-blur-md rounded-full border border-white/10"
          >
            {roomConnectionState === "connecting" ? (
              <>
                <div className="w-3 h-3 border-2 border-lime-400 border-t-transparent rounded-full animate-spin" />
                <span className="text-white/70 text-xs">Looking for peers…</span>
              </>
            ) : roomPeers.length === 0 ? (
              <>
                <Users className="w-3 h-3 text-[#A0A0B8]" />
                <span className="text-white/70 text-xs">Just you — share the invite link</span>
              </>
            ) : (
              <>
                <Users className="w-3 h-3 text-lime-400" />
                <span className="text-white/70 text-xs">{roomPeers.length} {roomPeers.length === 1 ? "person" : "people"} nearby</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* ── Join/leave toast ── */}
      {toast && (
        <div key={toast.id} className="absolute top-40 left-1/2 -translate-x-1/2 z-20 animate-slide-up">
          <div className="px-4 py-2 bg-[#141420]/95 backdrop-blur-md rounded-full border border-lime-400/30 shadow-lg">
            <span className="text-lime-400 text-xs">{toast.text}</span>
          </div>
        </div>
      )}

      {/* ── Festival mode confirmation banner (C1.2) ── */}
      {festivalToast && (
        <div className="absolute top-40 left-1/2 -translate-x-1/2 z-30 animate-slide-up">
          <div className="flex items-center gap-2 px-4 py-2.5 bg-lime-400 rounded-full shadow-lg shadow-lime-400/30">
            <Zap className="w-4 h-4 text-black" />
            <span className="text-black text-xs font-semibold">Festival mode on — offline map ready</span>
          </div>
        </div>
      )}

      {/* ── Top bar ── */}
      <div className="absolute top-0 left-0 right-0 z-20 pt-12 px-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          {/* My Groups — always a neutral entry point, never a specific group's identity (C2.2) */}
          <button
            onClick={() => setShowGroupSheet(true)}
            className="flex items-center gap-2 px-3 py-2.5 bg-[#141420]/90 backdrop-blur-lg border border-white/10 rounded-2xl shadow-lg min-w-0 min-h-11"
          >
            <div className="w-7 h-7 rounded-full bg-lime-400/15 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-lime-400" />
            </div>
            <span className="text-white text-sm truncate">My Groups</span>
            {hasGroup && (
              <span className="text-[#A0A0B8] text-xs bg-white/5 px-1.5 py-0.5 rounded-md flex-shrink-0">
                {userGroups.length}
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-[#A0A0B8] flex-shrink-0" />
          </button>

          {/* Right side controls */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {isOffline && (
              <OfflineBanner onTap={() => setShowOfflineState(true)} />
            )}
            <button
              onClick={() => setIsOffline((o) => !o)}
              className={`px-2.5 py-2 min-h-11 rounded-xl text-xs border backdrop-blur-lg ${
                isOffline
                  ? "bg-[#F5A623]/15 border-[#F5A623]/30 text-[#F5A623]"
                  : "bg-[#141420]/90 border-white/10 text-[#A0A0B8]"
              }`}
              title="Simulate offline"
              aria-label={isOffline ? "Offline simulation on — tap to go back online" : "Simulate offline mode"}
            >
              {isOffline ? "📵" : "📶"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Default ⇄ Festival toggle — always visible once a map is downloaded, docked ── */}
      {/* low enough for a thumb to reach without stretching (C1.1) */}
      {canUseFestivalMode && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20">
          <div className="inline-flex bg-[#141420]/90 backdrop-blur-lg border border-white/10 rounded-2xl p-1 shadow-lg">
            <button
              onClick={() => handleToggleFestivalMode(false)}
              aria-pressed={!festivalMode}
              className={`px-4 min-h-11 rounded-xl text-sm font-medium transition-all ${
                !festivalMode ? "bg-white/10 text-white" : "text-[#A0A0B8]"
              }`}
            >
              Default
            </button>
            <button
              onClick={() => handleToggleFestivalMode(true)}
              aria-pressed={festivalMode}
              className={`flex items-center gap-1.5 px-4 min-h-11 rounded-xl text-sm font-medium transition-all ${
                festivalMode ? "bg-lime-400 text-black" : "text-[#A0A0B8]"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Festival
            </button>
          </div>
        </div>
      )}

      {/* ── FABs (right) ── */}
      <div className="absolute bottom-44 right-4 z-20 flex flex-col gap-3">
        <button
          onClick={() => setRecenterTrigger((n) => n + 1)}
          aria-label="Recenter map on my location"
          className="w-12 h-12 bg-[#141420]/90 backdrop-blur-lg border border-white/10 rounded-2xl flex items-center justify-center text-[#A0A0B8] shadow-lg active:scale-95 transition-transform"
        >
          <Locate className="w-5 h-5" />
        </button>
        <button
          onClick={() => setShowVisibilitySheet(true)}
          aria-label={`Change my visibility — currently ${visibilityMode}`}
          className="w-12 h-12 bg-[#141420]/90 backdrop-blur-lg border border-white/10 rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          <Eye className={`w-5 h-5 ${
            visibilityMode === "ghost" ? "text-[#A0A0B8]"
            : visibilityMode === "approximate" ? "text-[#F5A623]"
            : "text-[#4CAF77]"
          }`} />
        </button>
      </div>

      {/* ── "+" FAB (left) — opens Join/Create/Invite chooser rather than jumping straight to invite (C2.3) ── */}
      <div className="absolute bottom-44 left-4 z-20">
        <button
          onClick={() => setShowGroupActions(true)}
          aria-label="Group actions — join, create, or invite"
          className="w-12 h-12 bg-lime-400 rounded-2xl flex items-center justify-center shadow-lg shadow-lime-400/30 active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6 text-black" />
        </button>
      </div>

      {/* ── Stage lineup sheet ── */}
      {selectedStage && activeEvent && (() => {
        const stage = activeEvent.stages.find((s) => s.id === selectedStage);
        const artists = activeEvent.artists.filter((a) => a.stage === stage?.name);
        if (!stage) return null;
        return (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setSelectedStage(null)}>
            <div className="absolute bottom-0 left-0 right-0 bg-[#141420] rounded-t-3xl p-6 pb-12" onClick={(e) => e.stopPropagation()}>
              <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-5" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: stage.color + "33", border: `2px solid ${stage.color}` }}>
                  <Music className="w-5 h-5" style={{ color: stage.color }} />
                </div>
                <div>
                  <h2 className="text-white text-xl font-semibold">{stage.name}</h2>
                  <p className="text-[#A0A0B8] text-xs">Today's lineup</p>
                </div>
                <button onClick={() => setSelectedStage(null)} className="ml-auto w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">
                  <X className="w-4 h-4 text-white/70" />
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {artists.map((artist) => (
                  <div key={artist.id} className="flex items-center justify-between p-3.5 bg-[#1E1E2E] rounded-xl border border-white/8">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-8 rounded-full" style={{ backgroundColor: stage.color }} />
                      <div>
                        <p className="text-white text-sm">{artist.name}</p>
                        <p className="text-[#A0A0B8] text-xs">{artist.genre}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#A0A0B8]">
                      <Clock className="w-3.5 h-3.5" />
                      <span className="text-xs">{artist.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── Sheets ── */}
      {showGroupActions && (
        <GroupActionsSheet
          hasGroup={hasGroup}
          onClose={() => setShowGroupActions(false)}
          onJoin={() => { setShowGroupActions(false); setShowJoinScreen(true); }}
          onCreate={() => { setShowGroupActions(false); setRenamingGroupId(null); setShowCreateSheet(true); }}
          onInvite={() => {
            setShowGroupActions(false);
            if (activeGroup) setInvitingGroupId(activeGroup.id);
          }}
        />
      )}
      {showCreateSheet && (
        <CreateGroupSheet
          mode={renamingGroupId ? "rename" : "create"}
          initialName={renamingGroupId ? userGroups.find((g) => g.id === renamingGroupId)?.name : undefined}
          onClose={() => { setShowCreateSheet(false); setRenamingGroupId(null); }}
          onCreate={handleCreateOrRenameGroup}
        />
      )}
      {invitingGroupId && (() => {
        const group = userGroups.find((g) => g.id === invitingGroupId);
        if (!group) return null;
        return (
          <InviteSheet
            groupName={group.name}
            inviteCode={group.inviteCode}
            onClose={() => setInvitingGroupId(null)}
          />
        );
      })()}
      {showGroupSheet && (
        <MyGroupsSheet
          groups={userGroups}
          activeGroupId={activeGroupId}
          onClose={() => setShowGroupSheet(false)}
          onCreateGroup={() => { setShowGroupSheet(false); setRenamingGroupId(null); setShowCreateSheet(true); }}
          onJoinGroup={() => { setShowGroupSheet(false); setShowJoinScreen(true); }}
          onSwitchGroup={(id) => switchActiveGroup(id)}
          onGroupSettings={(id) => { setShowGroupSheet(false); setShowGroupSettings(id); }}
        />
      )}
      {showGroupSettings && (() => {
        const group = userGroups.find((g) => g.id === showGroupSettings);
        if (!group) return null;
        return (
          <GroupSettingsSheet
            groupName={group.name}
            visibility={group.visibility}
            memberCount={group.memberCount}
            isOnlyGroup={userGroups.length === 1}
            onClose={() => setShowGroupSettings(null)}
            onChangeVisibility={() => { setShowGroupSettings(null); setShowVisibilitySheet(true); }}
            onChangeName={() => { setRenamingGroupId(group.id); setShowGroupSettings(null); setShowCreateSheet(true); }}
            onInvite={() => { setShowGroupSettings(null); setInvitingGroupId(group.id); }}
            onViewMembers={() => { setShowGroupSettings(null); switchActiveGroup(group.id); setShowPeopleSheet(true); }}
            onLeave={() => { leaveGroup(group.id); setShowGroupSettings(null); }}
          />
        );
      })()}

      {/* People in room sheet */}
      {showPeopleSheet && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setShowPeopleSheet(false)}>
          <div
            className="absolute bottom-0 left-0 right-0 bg-[#141420] rounded-t-3xl p-6 max-h-[70vh] overflow-y-auto"
            style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom, 0px))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-5" />
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-white text-xl font-semibold">People in room</h2>
                <p className="text-[#A0A0B8] text-xs mt-0.5">
                  {1 + roomPeers.length} {roomPeers.length === 0 ? "person" : "people"} · {activeGroup?.name ?? "No group"}
                </p>
              </div>
              <button onClick={() => setShowPeopleSheet(false)} className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">
                <X className="w-4 h-4 text-white/70" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-3 p-3.5 bg-[#1E1E2E] rounded-xl border border-white/8">
                <div className="w-10 h-10 rounded-full bg-lime-400 flex items-center justify-center text-lg flex-shrink-0">
                  {currentUser.avatar}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-white text-sm">{currentUser.name} · You</p>
                  <p className="text-[#A0A0B8] text-xs capitalize">{visibilityMode} sharing</p>
                </div>
              </div>
              {roomPeers.length === 0 && (
                <div className="text-center py-8">
                  <Users className="w-8 h-8 text-[#A0A0B8]/40 mx-auto mb-2" />
                  <p className="text-[#A0A0B8] text-sm">Nobody else has joined yet.</p>
                  <p className="text-[#A0A0B8]/60 text-xs mt-1">Share the invite link to bring your crew in.</p>
                </div>
              )}
              {roomPeers.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleFocusMember(p.id)}
                  className="w-full flex items-center gap-3 p-3.5 bg-[#1E1E2E] rounded-xl border border-white/8 text-left active:scale-[0.98] transition-transform"
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-[#2A2A3C] flex items-center justify-center text-lg">
                      {p.avatar}
                    </div>
                    <div
                      className={`absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#1E1E2E] ${
                        isStalePeer(p.lastUpdated) ? "bg-zinc-500" : "bg-[#4CAF77]"
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-white text-sm">{p.name}</p>
                    <p className="text-[#A0A0B8] text-xs">
                      {formatDistance(haversineMeters({ lat: userLat, lng: userLng }, p))} · {formatRelativeTime(p.lastUpdated)}
                    </p>
                  </div>
                  <Locate className="w-4 h-4 text-[#A0A0B8] flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Visibility sheet */}
      {showVisibilitySheet && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setShowVisibilitySheet(false)}>
          <div className="absolute bottom-0 left-0 right-0 bg-[#141420] rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />
            <h2 className="text-xl text-white font-semibold mb-5">My Visibility</h2>
            <div className="space-y-3">
              {(["precise", "approximate", "ghost"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => { setVisibilityMode(mode); setShowVisibilitySheet(false); }}
                  className={`w-full p-4 rounded-xl border transition-all ${
                    visibilityMode === mode
                      ? "bg-[#4CAF77]/10 border-[#4CAF77] text-[#4CAF77]"
                      : "bg-[#1E1E2E] border-white/10 text-white"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <p className="capitalize font-medium">{mode}</p>
                      <p className="text-xs mt-0.5 opacity-70">
                        {mode === "precise" ? "Exact location shared"
                          : mode === "approximate" ? "Within ~500m area"
                          : "Hidden from everyone"}
                      </p>
                    </div>
                    {visibilityMode === mode && <div className="w-2.5 h-2.5 bg-[#4CAF77] rounded-full" />}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Friend actions sheet */}
      {showFriendActions && selectedFriend && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setShowFriendActions(false)}>
          <div className="absolute bottom-0 left-0 right-0 bg-[#141420] rounded-t-3xl p-6 pb-10" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-5" />
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 rounded-full bg-[#1E1E2E] flex items-center justify-center text-3xl border-2 border-white/10">
                {selectedFriend.avatar}
              </div>
              <div>
                <h2 className="text-xl text-white font-semibold">{selectedFriend.name}</h2>
                <p className="text-[#4CAF77] text-sm">{selectedFriend.distance} away</p>
                <p className="text-[#A0A0B8] text-sm">{selectedFriend.lastSeen}</p>
              </div>
            </div>
            <div className="space-y-3">
              <button
                onClick={handleOnMyWay}
                className="w-full p-4 bg-lime-400 rounded-xl text-black flex items-center justify-center gap-2 font-semibold active:scale-[0.98] transition-transform"
              >
                <Navigation className="w-5 h-5" />
                <span>On my way</span>
              </button>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handlePoke(selectedFriend.name)}
                  className="p-4 min-h-11 bg-[#1E1E2E] border border-white/10 rounded-xl text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                >
                  <MessageCircle className="w-5 h-5" />
                  <span>Poke</span>
                </button>
                <button
                  onClick={() => handleRallyPin(selectedFriend.name)}
                  className="p-4 min-h-11 bg-[#1E1E2E] border border-white/10 rounded-xl text-white flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
                >
                  <MapPin className="w-5 h-5" />
                  <span>Rally Pin</span>
                </button>
              </div>
              <button
                onClick={() => {
                  setShowFriendActions(false);
                  // Honest copy: no real cross-device alert channel is wired
                  // up yet (only live location broadcasts are real P2P
                  // messages) — say so rather than claiming delivery.
                  setToast({ id: `sos-${Date.now()}`, text: "SOS noted — real-time crew alerts aren't wired up in this preview" });
                  setTimeout(() => setToast(null), 3500);
                }}
                className="w-full p-4 min-h-11 bg-[#E05C5C]/15 border border-[#E05C5C]/40 rounded-xl text-[#E05C5C] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Radio className="w-5 h-5" />
                <span>Lost Friend / SOS</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Walk-to-friend navigation — Map route is the default (cheaper and more
          reliable to render than a live camera feed); AR is one tap away and
          stays glanceable (distance/direction shown, arrow doesn't fill the
          screen) rather than requiring a continuous hold (H2). */}
      {showNavigation && selectedFriend && navMode === "map" && (
        <div className="absolute inset-0 z-50 bg-[#0A0A0F] flex flex-col">
          {/* Map/AR segmented switch */}
          <div className="absolute top-12 left-1/2 -translate-x-1/2 z-10">
            <div className="inline-flex bg-[#141420]/95 backdrop-blur-lg border border-white/10 rounded-2xl p-1 shadow-lg">
              <button
                aria-pressed="true"
                className="px-4 min-h-11 rounded-xl text-sm font-medium bg-white/10 text-white"
              >
                Map
              </button>
              <button
                onClick={() => setNavMode("ar")}
                aria-pressed="false"
                className="flex items-center gap-1.5 px-4 min-h-11 rounded-xl text-sm font-medium text-[#A0A0B8]"
              >
                <Camera className="w-3.5 h-3.5" />
                AR
              </button>
            </div>
          </div>

          <button
            onClick={() => setShowNavigation(false)}
            aria-label="Cancel walk to friend"
            className="absolute top-12 right-4 z-10 w-11 h-11 rounded-full bg-[#141420]/90 border border-white/10 flex items-center justify-center"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>

          {/* Real drawn route on the 2D map */}
          <div className="flex-1 relative">
            <RealMapView
              mode="default"
              center={[userLat, userLng]}
              zoom={16}
              members={mapMembers.filter((m) => m.isCurrentUser || m.id === selectedFriend.id)}
              routeFrom={[userLat, userLng]}
              routeTo={routeTarget}
            />
          </div>

          <div className="relative bg-[#0A0A0F] p-6 pt-5">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-full bg-[#1E1E2E] flex items-center justify-center text-2xl border-2 border-lime-400 shadow-lg shadow-lime-400/20 flex-shrink-0">
                {selectedFriend.avatar}
              </div>
              <div className="min-w-0">
                <h2 className="text-white font-bold truncate">To {selectedFriend.name}</h2>
                <p className="text-lime-400 text-2xl font-bold leading-tight">{selectedFriend.distance}</p>
              </div>
              <p className="text-[#A0A0B8] text-sm ml-auto flex-shrink-0">ETA ~3 min</p>
            </div>
            <button
              onClick={() => setShowNavigation(false)}
              className="w-full p-4 bg-[#1E1E2E] border border-white/10 rounded-xl text-white active:scale-[0.98] transition-transform"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* AR camera view — closing it returns to the map route rather than
          exiting the whole flow, so a quick glance doesn't cost your place */}
      {showNavigation && selectedFriend && navMode === "ar" && (
        <ARCameraView
          friendName={selectedFriend.name}
          friendAvatar={selectedFriend.avatar}
          distance={selectedFriend.distance}
          onClose={() => setNavMode("map")}
          onReunited={handleReunited}
        />
      )}

      {/* Reunion overlay */}
      {showReunion && (
        <div className="absolute inset-0 bg-black/95 backdrop-blur-lg z-50 flex items-center justify-center">
          <div className="text-center p-6">
            <div className="w-32 h-32 rounded-full bg-lime-400 flex items-center justify-center text-6xl mx-auto mb-6 animate-bounce shadow-2xl shadow-lime-400/50">
              🎉
            </div>
            <h2 className="text-3xl text-white font-bold mb-3">Reunion!</h2>
            <p className="text-lime-400 text-xl mb-8">You found {selectedFriend?.name}!</p>
            <button
              onClick={() => setShowReunion(false)}
              className="px-8 py-4 bg-lime-400 rounded-xl text-black font-semibold active:scale-[0.98] transition-transform"
            >
              Back to Map
            </button>
          </div>
        </div>
      )}

      {/* Offline detail screen */}
      {showOfflineState && <OfflineState onClose={() => setShowOfflineState(false)} />}
    </div>
  );
}
