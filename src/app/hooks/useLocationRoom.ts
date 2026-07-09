import { useEffect, useRef, useState } from "react";
import { joinRoom, selfId } from "trystero/nostr";
import type { MessageAction } from "trystero/nostr";

// Namespaces the room topic so our 4-char codes don't collide with other
// apps/rooms on the shared public Nostr relays used for signaling.
const APP_ID = "concert-companion-v1";

export type ShareMode = "precise" | "approximate" | "ghost";
export type RoomConnectionState = "idle" | "connecting" | "connected";

export interface PeerLocation {
  id: string;
  name: string;
  avatar: string;
  lat: number;
  lng: number;
  lastUpdated: number;
}

export interface RoomEvent {
  id: string;
  type: "join" | "leave";
  name: string;
  at: number;
}

interface LocationPayload {
  groupName: string;
  name: string;
  avatar: string;
  lat: number;
  lng: number;
  ts: number;
}

function cacheKey(roomCode: string) {
  return `cc_room_cache_${roomCode}`;
}

function loadCache(roomCode: string): Record<string, PeerLocation> {
  try {
    const raw = sessionStorage.getItem(cacheKey(roomCode));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCache(roomCode: string, peers: Record<string, PeerLocation>) {
  try {
    sessionStorage.setItem(cacheKey(roomCode), JSON.stringify(peers));
  } catch {
    // storage full or unavailable — non-fatal, just means no cold-start cache
  }
}

// Stable per-session jitter so "approximate" mode fuzzes a real spot on the
// map instead of making the pin dance around on every update.
function stableJitter(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const angle = (Math.abs(h) % 360) * (Math.PI / 180);
  const magnitudeMeters = 250 + (Math.abs(h) % 250); // 250-500m, deterministic
  return { angle, magnitudeMeters };
}

function applyShareMode(
  loc: { lat: number; lng: number },
  mode: ShareMode
): { lat: number; lng: number } | null {
  if (mode === "ghost") return null;
  if (mode === "precise") return loc;
  const { angle, magnitudeMeters } = stableJitter(selfId);
  const metersPerDegLat = 111320;
  const metersPerDegLng = 111320 * Math.cos((loc.lat * Math.PI) / 180);
  return {
    lat: loc.lat + (Math.sin(angle) * magnitudeMeters) / metersPerDegLat,
    lng: loc.lng + (Math.cos(angle) * magnitudeMeters) / metersPerDegLng,
  };
}

export interface SelfProfile {
  name: string;
  avatar: string;
}

export function useLocationRoom(
  roomCode: string | null,
  groupName: string,
  self: SelfProfile,
  selfLocation: { lat: number; lng: number } | null,
  shareMode: ShareMode
) {
  const [peers, setPeers] = useState<Record<string, PeerLocation>>({});
  const [connectionState, setConnectionState] = useState<RoomConnectionState>("idle");
  const [roomEvents, setRoomEvents] = useState<RoomEvent[]>([]);
  const [resolvedGroupName, setResolvedGroupName] = useState<string | null>(null);

  const actionRef = useRef<MessageAction<LocationPayload> | null>(null);
  const namesRef = useRef<Record<string, string>>({});
  const latestRef = useRef({ groupName, self, selfLocation, shareMode });
  latestRef.current = { groupName, self, selfLocation, shareMode };

  // Join / leave the room whenever the code changes
  useEffect(() => {
    if (!roomCode) {
      setPeers({});
      setConnectionState("idle");
      setRoomEvents([]);
      setResolvedGroupName(null);
      return;
    }

    setPeers(loadCache(roomCode));
    setConnectionState("connecting");
    setRoomEvents([]);
    namesRef.current = {};

    let room: ReturnType<typeof joinRoom>;
    try {
      room = joinRoom({ appId: APP_ID }, roomCode);
    } catch {
      setConnectionState("idle");
      return;
    }

    const action = room.makeAction<LocationPayload>("loc");
    actionRef.current = action;

    action.onMessage = (data, context) => {
      setConnectionState("connected");
      namesRef.current[context.peerId] = data.name;
      setResolvedGroupName((prev) => prev ?? data.groupName);
      setPeers((prev) => {
        const next: Record<string, PeerLocation> = {
          ...prev,
          [context.peerId]: {
            id: context.peerId,
            name: data.name,
            avatar: data.avatar,
            lat: data.lat,
            lng: data.lng,
            lastUpdated: data.ts,
          },
        };
        saveCache(roomCode, next);
        return next;
      });
    };

    room.onPeerJoin = (peerId) => {
      setConnectionState("connected");
      setRoomEvents((prev) => [
        ...prev.slice(-4),
        { id: `${peerId}-join-${Date.now()}`, type: "join", name: namesRef.current[peerId] ?? "Someone", at: Date.now() },
      ]);
      // Greet the new peer immediately instead of waiting for the next natural update
      const { groupName: gn, self: s, selfLocation: loc, shareMode: mode } = latestRef.current;
      const shared = loc ? applyShareMode(loc, mode) : null;
      if (shared) {
        action
          .send(
            { groupName: gn, name: s.name, avatar: s.avatar, lat: shared.lat, lng: shared.lng, ts: Date.now() },
            { target: peerId }
          )
          .catch(() => {});
      }
    };

    room.onPeerLeave = (peerId) => {
      setRoomEvents((prev) => [
        ...prev.slice(-4),
        { id: `${peerId}-leave-${Date.now()}`, type: "leave", name: namesRef.current[peerId] ?? "Someone", at: Date.now() },
      ]);
      setPeers((prev) => {
        const next = { ...prev };
        delete next[peerId];
        saveCache(roomCode, next);
        return next;
      });
      delete namesRef.current[peerId];
    };

    return () => {
      room.leave().catch(() => {});
      actionRef.current = null;
    };
  }, [roomCode]);

  // Broadcast our own location whenever it changes (gated by share mode)
  useEffect(() => {
    if (!roomCode || !actionRef.current || !selfLocation) return;
    const shared = applyShareMode(selfLocation, shareMode);
    if (!shared) return; // ghost mode — don't broadcast
    actionRef.current
      .send({ groupName, name: self.name, avatar: self.avatar, lat: shared.lat, lng: shared.lng, ts: Date.now() })
      .catch(() => {});
  }, [roomCode, selfLocation, shareMode, groupName, self.name, self.avatar]);

  return { peers, connectionState, roomEvents, resolvedGroupName, selfId };
}
