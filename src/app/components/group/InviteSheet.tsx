import { Copy, Share2, Check, Link2 } from "lucide-react";
import { useState } from "react";

interface InviteSheetProps {
  groupName: string;
  inviteCode: string;
  onClose: () => void;
}

function buildInviteLink(groupName: string, inviteCode: string): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/join/${inviteCode}?n=${encodeURIComponent(groupName)}`;
}

export function InviteSheet({ groupName, inviteCode, onClose }: InviteSheetProps) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const inviteLink = buildInviteLink(groupName, inviteCode);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(inviteCode);
    setCopied("code");
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied("link");
    setTimeout(() => setCopied(null), 2000);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `Join ${groupName} on ConcertCompanion`,
        text: `Join "${groupName}" and see where everyone is, live.`,
        url: inviteLink,
      });
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-zinc-900 rounded-t-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1 bg-zinc-700 rounded-full mx-auto mb-6"></div>

        <div className="flex items-center justify-center mb-6">
          <div className="relative">
            <div className="w-24 h-24 bg-lime-400 rounded-3xl flex items-center justify-center text-4xl">
              👥
            </div>
            <div className="absolute -top-2 -right-2 w-16 h-16 bg-cyan-400 rounded-2xl flex items-center justify-center text-2xl">
              👤
            </div>
            <div className="absolute -bottom-2 -left-2 w-16 h-16 bg-purple-400 rounded-2xl flex items-center justify-center text-2xl">
              👤
            </div>
          </div>
        </div>

        <h2 className="text-2xl text-white mb-2 text-center">Invite friends to {groupName}</h2>
        <p className="text-zinc-400 text-center mb-8 max-w-sm mx-auto">
          Anyone who opens the link joins {groupName} instantly — live location sharing starts as soon as they land on the map.
        </p>

        <div className="bg-zinc-800 border border-zinc-700 rounded-2xl p-6 mb-3">
          <p className="text-xs text-zinc-400 text-center mb-2">Room Code</p>
          <div className="flex items-center justify-center gap-3">
            <p className="text-4xl text-white tracking-widest font-mono">{inviteCode}</p>
            <button
              onClick={handleCopyCode}
              className="w-10 h-10 rounded-xl bg-zinc-700 flex items-center justify-center text-lime-400"
            >
              {copied === "code" ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <button
          onClick={handleCopyLink}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 mb-6 bg-zinc-800/60 border border-zinc-700 rounded-xl text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-4 h-4 text-zinc-400 shrink-0" />
            <span className="text-zinc-400 text-sm truncate">{inviteLink.replace(/^https?:\/\//, "")}</span>
          </div>
          {copied === "link" ? (
            <Check className="w-4 h-4 text-lime-400 shrink-0" />
          ) : (
            <span className="text-lime-400 text-sm shrink-0">Copy</span>
          )}
        </button>

        <button
          onClick={handleShare}
          className="w-full px-8 py-4 bg-lime-400 text-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-lime-400/30 mb-3"
        >
          <Share2 className="w-5 h-5" />
          <span>Share Invite Link</span>
        </button>

        <button
          onClick={onClose}
          className="w-full px-8 py-4 bg-transparent text-zinc-400 rounded-2xl"
        >
          Close
        </button>
      </div>
    </div>
  );
}
