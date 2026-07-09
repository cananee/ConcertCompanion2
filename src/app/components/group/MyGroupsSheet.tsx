import { Plus, Users, Settings, CheckCircle2 } from "lucide-react";

interface MyGroupsSheetProps {
  groups: Array<{ id: string; name: string; memberCount: number; visibility: string }>;
  activeGroupId: string | null;
  onClose: () => void;
  onCreateGroup: () => void;
  onJoinGroup: () => void;
  onSwitchGroup: (groupId: string) => void;
  onGroupSettings: (groupId: string) => void;
}

export function MyGroupsSheet({ groups, activeGroupId, onClose, onCreateGroup, onJoinGroup, onSwitchGroup, onGroupSettings }: MyGroupsSheetProps) {
  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-zinc-900 rounded-t-3xl p-6 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-zinc-700 rounded-full mx-auto mb-6"></div>

        <h2 className="text-2xl text-white mb-1">My Groups</h2>
        {groups.length > 1 && (
          <p className="text-sm text-zinc-400 mb-6">Tap a group to make it your active, live-sharing one</p>
        )}
        {groups.length <= 1 && <div className="mb-6" />}

        {groups.length === 0 && (
          <div className="text-center py-8 mb-2">
            <Users className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
            <p className="text-white">You haven't joined any groups yet</p>
            <p className="text-zinc-400 text-sm mt-1">Create one or join with a friend's code</p>
          </div>
        )}

        <div className="space-y-3 mb-6">
          {groups.map(group => {
            const isActive = group.id === activeGroupId;
            return (
              <div
                key={group.id}
                className={`rounded-2xl p-4 border transition-colors ${
                  isActive ? "bg-lime-400/10 border-lime-400/40" : "bg-zinc-800 border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <button
                    onClick={() => onSwitchGroup(group.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-11"
                  >
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${isActive ? "bg-lime-400/20" : "bg-white/5"}`}>
                      <Users className={`w-6 h-6 ${isActive ? "text-lime-400" : "text-zinc-400"}`} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-white truncate">{group.name}</h3>
                      <p className="text-sm text-zinc-400">{group.memberCount} members</p>
                    </div>
                  </button>
                  <button
                    onClick={() => onGroupSettings(group.id)}
                    aria-label={`${group.name} settings`}
                    className="w-11 h-11 rounded-xl bg-zinc-700 flex items-center justify-center text-zinc-400 flex-shrink-0"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </div>

                {isActive ? (
                  <div className="flex items-center gap-2 px-3 py-2 bg-lime-400/10 border border-lime-400/20 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 text-lime-400" />
                    <span className="text-sm text-lime-400">Active · live-sharing your location</span>
                  </div>
                ) : (
                  <button
                    onClick={() => onSwitchGroup(group.id)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-11 bg-white/5 border border-white/10 rounded-xl text-sm text-white"
                  >
                    Switch to this group
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onCreateGroup}
            className="px-6 py-4 min-h-11 bg-zinc-800 border border-zinc-700 text-white rounded-2xl flex items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" />
            <span>Create</span>
          </button>
          <button
            onClick={onJoinGroup}
            className="px-6 py-4 min-h-11 bg-lime-400 text-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-lime-400/30"
          >
            <Users className="w-5 h-5" />
            <span>Join Group</span>
          </button>
        </div>
      </div>
    </div>
  );
}
