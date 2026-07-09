import { useState } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft, Download, MapPin, Users, MessageCircle, Image as ImageIcon, Star, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import { ArtistSheet } from "./ArtistSheet";

export function EventHub() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { events, updateEventOfflineMap, setActiveEvent } = useApp();
  const event = events.find(e => e.id === eventId);
  const [activeTab, setActiveTab] = useState<"overview" | "map" | "social">("overview");
  const [selectedArtist, setSelectedArtist] = useState<{ id: string; name: string; stage: string; time: string; genre: string } | null>(null);
  const [showDownloadToast, setShowDownloadToast] = useState(false);
  const [favoritedArtists, setFavoritedArtists] = useState<Set<string>>(new Set());

  const toggleFavoriteArtist = (artistId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoritedArtists(prev => {
      const next = new Set(prev);
      next.has(artistId) ? next.delete(artistId) : next.add(artistId);
      return next;
    });
  };

  if (!event) {
    return <div className="h-screen bg-black text-white flex items-center justify-center">Event not found</div>;
  }

  // updateEventOfflineMap already auto-activates + persists festival mode for
  // this specific event id — no separate setFestivalMode call needed (and
  // calling it here would race against a stale `activeEvent` closure if this
  // isn't the currently-active event).
  const handleDownloadMap = () => {
    updateEventOfflineMap(event.id, true);
    setShowDownloadToast(true);
    setTimeout(() => setShowDownloadToast(false), 3500);
  };

  const tabs = [
    { id: "overview" as const, label: "Overview" },
    { id: "map" as const, label: "Map" },
    { id: "social" as const, label: "Social" },
  ];

  return (
    <div className="min-h-screen bg-black text-white pb-24">
      <div className="relative h-64 bg-gradient-to-br from-lime-400/30 to-cyan-400/30">
        <div className="absolute inset-0 flex items-center justify-center text-8xl">
          🎪
        </div>
        <button
          onClick={() => navigate(-1)}
          className="absolute top-6 left-4 w-10 h-10 bg-black/50 backdrop-blur-lg rounded-full flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-6">
        <h1 className="text-3xl mb-2">{event.name}</h1>
        <div className="flex items-center gap-4 text-zinc-400 mb-6">
          <div className="flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            <span className="text-sm">{event.location}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-sm">{event.date}</span>
          </div>
        </div>

        <div className="flex gap-2 mb-6 border-b border-zinc-800">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 transition-all relative ${
                activeTab === tab.id
                  ? "text-lime-400"
                  : "text-zinc-400"
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-lime-400"></div>
              )}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl text-white mb-4">Lineup</h3>
              <div className="space-y-3">
                {event.artists.map(artist => (
                  <div
                    key={artist.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedArtist(artist)}
                    onKeyDown={(e) => e.key === "Enter" && setSelectedArtist(artist)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-white">{artist.name}</h4>
                      <button
                        onClick={(e) => toggleFavoriteArtist(artist.id, e)}
                        aria-label={favoritedArtists.has(artist.id) ? `Unfavorite ${artist.name}` : `Favorite ${artist.name}`}
                        aria-pressed={favoritedArtists.has(artist.id)}
                        className="w-9 h-9 -m-2 flex items-center justify-center active:scale-90 transition-transform"
                      >
                        <Star className={`w-5 h-5 ${favoritedArtists.has(artist.id) ? "text-[#F5A623] fill-[#F5A623]" : "text-zinc-600"}`} />
                      </button>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-zinc-400">
                      <span>{artist.time}</span>
                      <span>•</span>
                      <span>{artist.stage}</span>
                    </div>
                    <div className="mt-2">
                      <span className="px-2 py-1 bg-[#7B5EA7]/10 border border-[#7B5EA7]/20 rounded-lg text-[#7B5EA7] text-xs">
                        {artist.genre}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "map" && (
          <div className="space-y-4">
            {showDownloadToast && (
              <div className="flex items-center gap-2 px-4 py-3 bg-lime-400/10 border border-lime-400/30 rounded-2xl">
                <Zap className="w-4 h-4 text-lime-400 flex-shrink-0" />
                <span className="text-lime-400 text-sm font-medium">Festival mode on — offline map ready</span>
              </div>
            )}
            {!event.hasOfflineMap ? (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center">
                <MapPin className="w-16 h-16 text-lime-400 mx-auto mb-4" />
                <h3 className="text-xl text-white mb-2">Offline Map</h3>
                <p className="text-zinc-400 mb-6">Download the festival map for offline navigation</p>
                <button
                  onClick={handleDownloadMap}
                  className="w-full px-6 py-4 min-h-11 bg-lime-400 rounded-xl text-black flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  <span>Download for Offline Use</span>
                </button>
              </div>
            ) : (
              <div className="bg-lime-400/10 border border-lime-400/20 rounded-2xl p-6 text-center">
                <div className="w-16 h-16 bg-lime-400 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Zap className="w-8 h-8 text-black" />
                </div>
                <h3 className="text-xl text-lime-400 mb-2">Festival Mode Ready</h3>
                <p className="text-zinc-400 mb-6">Offline map downloaded. Jump into the Map tab to see it live.</p>
                <button
                  onClick={() => {
                    setActiveEvent(event);
                    navigate('/');
                  }}
                  className="w-full px-6 py-4 min-h-11 bg-lime-400 rounded-xl text-black"
                >
                  Open Festival Map
                </button>
              </div>
            )}

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
              <h4 className="text-white mb-3">Stages</h4>
              <div className="space-y-2">
                {event.stages.map(stage => (
                  <div key={stage.id} className="flex items-center gap-3 p-3 bg-zinc-800 rounded-xl">
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: stage.color }}
                    >
                      <MapPin className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-white">{stage.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedArtist && (
          <ArtistSheet
            artist={selectedArtist}
            onClose={() => setSelectedArtist(null)}
          />
        )}

        {activeTab === "social" && (
          <div className="space-y-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
              <div className="flex items-center gap-3 mb-4">
                <Users className="w-5 h-5 text-lime-400" />
                <h4 className="text-white">Friends Attending</h4>
              </div>
              <div className="space-y-3">
                {["Mert", "Lina"].map(friend => (
                  <div key={friend} className="flex items-center gap-3 p-3 bg-zinc-800 rounded-xl">
                    <div className="w-10 h-10 rounded-full bg-lime-400 flex items-center justify-center">
                      {friend === "Mert" ? "🎸" : "🎭"}
                    </div>
                    <span className="text-white">{friend}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 opacity-70">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <MessageCircle className="w-5 h-5 text-lime-400" />
                  <h4 className="text-white">Event Chat</h4>
                </div>
                <span className="text-xs px-2 py-1 bg-white/5 text-zinc-400 rounded-lg">Coming soon</span>
              </div>
              <p className="text-zinc-400 text-sm">Connect with other festival-goers</p>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 opacity-70">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <ImageIcon className="w-5 h-5 text-lime-400" />
                  <h4 className="text-white">Event Feed</h4>
                </div>
                <span className="text-xs px-2 py-1 bg-white/5 text-zinc-400 rounded-lg">Coming soon</span>
              </div>
              <p className="text-zinc-400 text-sm">Photos and updates from attendees</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
