import { Plus, Users, Share2, X } from "lucide-react";

interface GroupActionsSheetProps {
  hasGroup: boolean;
  onClose: () => void;
  onJoin: () => void;
  onCreate: () => void;
  onInvite: () => void;
}

// Tapping "+" used to jump straight to invite, which read as a dead end to
// anyone who didn't already have a group. This makes the three real actions
// explicit and labeled (C2.3).
export function GroupActionsSheet({ hasGroup, onClose, onJoin, onCreate, onInvite }: GroupActionsSheetProps) {
  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-zinc-900 rounded-t-3xl p-6"
        style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom, 0px))" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl text-white">Groups</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <button
            onClick={onJoin}
            className="w-full flex items-center gap-4 p-4 min-h-11 bg-zinc-800 border border-zinc-700 rounded-2xl text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-11 h-11 rounded-xl bg-lime-400/10 flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5 text-lime-400" />
            </div>
            <div>
              <p className="text-white">Join a group</p>
              <p className="text-zinc-400 text-sm">Enter a friend's invite code</p>
            </div>
          </button>

          <button
            onClick={onCreate}
            className="w-full flex items-center gap-4 p-4 min-h-11 bg-zinc-800 border border-zinc-700 rounded-2xl text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-11 h-11 rounded-xl bg-lime-400/10 flex items-center justify-center flex-shrink-0">
              <Plus className="w-5 h-5 text-lime-400" />
            </div>
            <div>
              <p className="text-white">Create a group</p>
              <p className="text-zinc-400 text-sm">Start a new crew and invite people</p>
            </div>
          </button>

          <button
            onClick={onInvite}
            disabled={!hasGroup}
            className={`w-full flex items-center gap-4 p-4 min-h-11 rounded-2xl text-left transition-transform ${
              hasGroup
                ? "bg-zinc-800 border border-zinc-700 active:scale-[0.98]"
                : "bg-zinc-800/40 border border-zinc-800 cursor-not-allowed"
            }`}
          >
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${hasGroup ? "bg-lime-400/10" : "bg-white/5"}`}>
              <Share2 className={`w-5 h-5 ${hasGroup ? "text-lime-400" : "text-zinc-600"}`} />
            </div>
            <div>
              <p className={hasGroup ? "text-white" : "text-zinc-500"}>Invite to a group</p>
              <p className="text-zinc-400 text-sm">
                {hasGroup ? "Share your invite link or code" : "Create or join a group first"}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
