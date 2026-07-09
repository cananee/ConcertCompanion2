import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from "react";
import { useGeolocation, GeoLocation, GeoStatus } from "../hooks/useGeolocation";
import { useLocationRoom, PeerLocation, RoomConnectionState, RoomEvent } from "../hooks/useLocationRoom";
import { generateRoomCode, normalizeRoomCode, isValidRoomCode } from "../lib/roomCode";

interface Friend {
  id: string;
  name: string;
  avatar: string;
  status: "online" | "offline";
  location?: { x: number; y: number };
  distance?: string;
  lastSeen?: string;
  currentEvent?: string;
}

interface Event {
  id: string;
  name: string;
  date: string;
  location: string;
  imageUrl?: string;
  stages: Stage[];
  artists: Artist[];
  isActive: boolean;
  hasOfflineMap: boolean;
}

interface Stage {
  id: string;
  name: string;
  location: { x: number; y: number };
  color: string;
}

interface Artist {
  id: string;
  name: string;
  stage: string;
  time: string;
  genre: string;
}

export interface Group {
  id: string;
  name: string;
  memberCount: number;
  visibility: string;
  inviteCode: string;
}

type VisibilityMode = "precise" | "approximate" | "ghost";

interface JoinedGroup {
  code: string;
  name: string;
}

const JOINED_GROUPS_KEY = "joined_groups";
const ACTIVE_GROUP_CODE_KEY = "active_group_code";

function loadJoinedGroups(): JoinedGroup[] {
  try {
    const raw = localStorage.getItem(JOINED_GROUPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveJoinedGroups(groups: JoinedGroup[]) {
  try {
    localStorage.setItem(JOINED_GROUPS_KEY, JSON.stringify(groups));
  } catch {
    // storage full or unavailable — non-fatal
  }
}

interface EventMapState {
  hasOfflineMap: boolean;
  festivalMode: boolean;
}

const MAP_STATE_KEY = "event_map_state";

function loadMapState(): Record<string, EventMapState> {
  try {
    const raw = localStorage.getItem(MAP_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveMapState(state: Record<string, EventMapState>) {
  try {
    localStorage.setItem(MAP_STATE_KEY, JSON.stringify(state));
  } catch {
    // storage full or unavailable — non-fatal
  }
}

function visibilityLabel(mode: VisibilityMode): string {
  switch (mode) {
    case "precise":
      return "Sharing exact location";
    case "approximate":
      return "Sharing approximate area";
    case "ghost":
      return "Hidden — not sharing location";
  }
}

interface AppContextType {
  currentUser: Friend;
  festivalMode: boolean;
  setFestivalMode: (mode: boolean) => void;
  visibilityMode: VisibilityMode;
  setVisibilityMode: (mode: VisibilityMode) => void;
  activeEvent: Event | null;
  setActiveEvent: (event: Event | null) => void;
  events: Event[];
  updateEventOfflineMap: (eventId: string, hasMap: boolean) => void;
  selectedFriend: Friend | null;
  setSelectedFriend: (friend: Friend | null) => void;
  showNavigation: boolean;
  setShowNavigation: (show: boolean) => void;
  showReunion: boolean;
  setShowReunion: (show: boolean) => void;
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;
  // Groups — a user can belong to several; only one is "active" (live-sharing)
  // at a time, since the P2P layer connects to a single room.
  userGroups: Group[];
  hasGroup: boolean;
  activeGroupId: string | null;
  createGroup: (name: string) => Group;
  joinGroup: (code: string, name?: string) => boolean;
  switchActiveGroup: (code: string) => void;
  renameGroup: (code: string, newName: string) => void;
  leaveGroup: (code?: string) => void;
  // Live location
  myLocation: GeoLocation;
  geoStatus: GeoStatus;
  // Live P2P room
  roomPeers: PeerLocation[];
  roomConnectionState: RoomConnectionState;
  roomEvents: RoomEvent[];
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [mapState, setMapState] = useState<Record<string, EventMapState>>(() => loadMapState());
  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>("precise");
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [showNavigation, setShowNavigation] = useState(false);
  const [showReunion, setShowReunion] = useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(() => {
    return localStorage.getItem("onboarding_completed") === "true";
  });
  const [joinedGroups, setJoinedGroupsState] = useState<JoinedGroup[]>(() => loadJoinedGroups());
  const [activeGroupCode, setActiveGroupCodeState] = useState<string | null>(() => {
    return localStorage.getItem(ACTIVE_GROUP_CODE_KEY);
  });

  const persistJoinedGroups = (groups: JoinedGroup[]) => {
    setJoinedGroupsState(groups);
    saveJoinedGroups(groups);
  };

  const setActiveGroupCode = (code: string | null) => {
    setActiveGroupCodeState(code);
    if (code) localStorage.setItem(ACTIVE_GROUP_CODE_KEY, code);
    else localStorage.removeItem(ACTIVE_GROUP_CODE_KEY);
  };

  const completeOnboarding = () => {
    localStorage.setItem("onboarding_completed", "true");
    setHasCompletedOnboarding(true);
  };

  const currentUser: Friend = {
    id: "ada",
    name: "Ada",
    avatar: "🎨",
    status: "online",
    location: { x: 50, y: 50 },
  };

  const createGroup = (name: string): Group => {
    const code = generateRoomCode();
    persistJoinedGroups([...joinedGroups, { code, name }]);
    setActiveGroupCode(code);
    return { id: code, name, memberCount: 1, visibility: visibilityLabel(visibilityMode), inviteCode: code };
  };

  const joinGroup = (code: string, name?: string): boolean => {
    const normalized = normalizeRoomCode(code);
    if (!isValidRoomCode(normalized)) return false;
    if (!joinedGroups.some(g => g.code === normalized)) {
      persistJoinedGroups([...joinedGroups, { code: normalized, name: name ?? `Room ${normalized}` }]);
    }
    setActiveGroupCode(normalized);
    return true;
  };

  // Switch which joined group is currently live-sharing. Leaves the old P2P
  // room and joins the new one (only one room can be connected at a time).
  const switchActiveGroup = (code: string) => {
    if (joinedGroups.some(g => g.code === code)) setActiveGroupCode(code);
  };

  const renameGroup = (code: string, newName: string) => {
    persistJoinedGroups(joinedGroups.map(g => (g.code === code ? { ...g, name: newName } : g)));
  };

  const leaveGroup = (code?: string) => {
    const target = code ?? activeGroupCode;
    if (!target) return;
    const remaining = joinedGroups.filter(g => g.code !== target);
    persistJoinedGroups(remaining);
    if (activeGroupCode === target) {
      setActiveGroupCode(remaining.length > 0 ? remaining[0].code : null);
    }
  };

  // ── Real device location (own position — used for map centering + P2P broadcast) ──
  const { location: myLocation, status: geoStatus, request: requestGeo, watch: watchGeo } = useGeolocation();

  useEffect(() => {
    if (geoStatus === "idle") requestGeo();
    const stop = watchGeo();
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeGroup = joinedGroups.find(g => g.code === activeGroupCode) ?? null;

  // ── Live P2P room (serverless WebRTC via Trystero, signaled over Nostr relays) ──
  // Only the active group is ever connected — switching groups leaves the old
  // room and joins the new one instead of holding multiple rooms open at once.
  const { peers, connectionState, roomEvents, resolvedGroupName } = useLocationRoom(
    activeGroup?.code ?? null,
    activeGroup?.name ?? "Crew",
    { name: currentUser.name, avatar: currentUser.avatar },
    myLocation,
    visibilityMode
  );

  const roomPeers = useMemo(
    () => Object.values(peers).sort((a, b) => a.name.localeCompare(b.name)),
    [peers]
  );

  // Every joined group is listed; only the active one has live peer data —
  // the rest show as "just you" until switched to.
  const userGroups: Group[] = useMemo(() => {
    return joinedGroups.map(g => {
      const isActive = g.code === activeGroupCode;
      return {
        id: g.code,
        name: isActive ? resolvedGroupName ?? g.name : g.name,
        memberCount: isActive ? 1 + roomPeers.length : 1,
        visibility: visibilityLabel(visibilityMode),
        inviteCode: g.code,
      };
    });
  }, [joinedGroups, activeGroupCode, resolvedGroupName, roomPeers.length, visibilityMode]);

  const szigetEvent: Event = {
    id: "sziget",
    name: "Sziget Festival 2026",
    date: "Aug 10–15, 2026",
    location: "Budapest, Hungary",
    isActive: true,
    hasOfflineMap: mapState["sziget"]?.hasOfflineMap ?? false,
    stages: [
      { id: "main",     name: "Main Stage",           location: { x: 50, y: 22 }, color: "#7c3aed" },
      { id: "heineken", name: "Heineken Music Hall",   location: { x: 28, y: 54 }, color: "#16a34a" },
      { id: "volt",     name: "Volt Stage",            location: { x: 72, y: 54 }, color: "#d97706" },
    ],
    artists: [
      { id: "1",  name: "Arctic Monkeys",       stage: "Main Stage",         time: "21:00 – 23:00", genre: "Rock" },
      { id: "2",  name: "Billie Eilish",         stage: "Main Stage",         time: "19:00 – 20:30", genre: "Pop" },
      { id: "3",  name: "Dua Lipa",              stage: "Main Stage",         time: "17:00 – 18:30", genre: "Pop" },
      { id: "4",  name: "Calvin Harris",         stage: "Main Stage",         time: "23:30 – 01:00", genre: "EDM" },
      { id: "5",  name: "The Chemical Brothers", stage: "Heineken Music Hall", time: "22:00 – 00:00", genre: "Electronic" },
      { id: "6",  name: "Jamie xx",              stage: "Heineken Music Hall", time: "20:00 – 21:30", genre: "Electronic" },
      { id: "7",  name: "Four Tet",              stage: "Heineken Music Hall", time: "18:00 – 19:30", genre: "Electronic" },
      { id: "8",  name: "Tame Impala",           stage: "Volt Stage",          time: "20:00 – 21:30", genre: "Psychedelic" },
      { id: "9",  name: "Glass Animals",         stage: "Volt Stage",          time: "18:00 – 19:30", genre: "Indie" },
      { id: "10", name: "Idles",                 stage: "Volt Stage",          time: "22:00 – 23:30", genre: "Post-Punk" },
    ],
  };

  const [events, setEvents] = useState<Event[]>([szigetEvent]);
  const [activeEvent, setActiveEvent] = useState<Event | null>(szigetEvent);

  // Downloading a map auto-activates festival mode for that event (C1.2) and
  // both flags persist per-event so they survive navigation/reload (C1.3).
  const updateEventOfflineMap = (eventId: string, hasMap: boolean) => {
    setEvents(prev =>
      prev.map(event =>
        event.id === eventId ? { ...event, hasOfflineMap: hasMap } : event
      )
    );
    if (activeEvent?.id === eventId) {
      setActiveEvent(prev => prev ? { ...prev, hasOfflineMap: hasMap } : null);
    }
    setMapState(prev => {
      const next = {
        ...prev,
        [eventId]: {
          hasOfflineMap: hasMap,
          festivalMode: hasMap ? true : (prev[eventId]?.festivalMode ?? false),
        },
      };
      saveMapState(next);
      return next;
    });
  };

  const festivalMode = activeEvent ? mapState[activeEvent.id]?.festivalMode ?? false : false;

  const setFestivalMode = (mode: boolean) => {
    if (!activeEvent) return;
    const eventId = activeEvent.id;
    setMapState(prev => {
      const next = {
        ...prev,
        [eventId]: {
          hasOfflineMap: prev[eventId]?.hasOfflineMap ?? activeEvent.hasOfflineMap,
          festivalMode: mode,
        },
      };
      saveMapState(next);
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        festivalMode,
        setFestivalMode,
        visibilityMode,
        setVisibilityMode,
        activeEvent,
        setActiveEvent,
        events,
        updateEventOfflineMap,
        selectedFriend,
        setSelectedFriend,
        showNavigation,
        setShowNavigation,
        showReunion,
        setShowReunion,
        hasCompletedOnboarding,
        completeOnboarding,
        userGroups,
        hasGroup: userGroups.length > 0,
        activeGroupId: activeGroupCode,
        createGroup,
        joinGroup,
        switchActiveGroup,
        renameGroup,
        leaveGroup,
        myLocation,
        geoStatus,
        roomPeers,
        roomConnectionState: connectionState,
        roomEvents,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}
