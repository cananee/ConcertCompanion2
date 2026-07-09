import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { isValidRoomCode } from "../../lib/roomCode";

// Reached via a shared invite link, e.g. #/join/AB2K?n=Beach%20Trip
// Auto-joins the room, then drops the user straight onto the live map.
export function JoinRoomRoute() {
  const { code = "" } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { joinGroup } = useApp();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isValidRoomCode(code)) {
      setFailed(true);
      return;
    }
    const name = searchParams.get("n") ?? undefined;
    joinGroup(code, name ?? undefined);
    navigate("/", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (!failed) {
    return (
      <div className="h-screen w-full max-w-[390px] mx-auto bg-[#0A0A0F] text-white flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-lime-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-[#A0A0B8] text-sm">Joining room…</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-full max-w-[390px] mx-auto bg-[#0A0A0F] text-white flex flex-col">
      <div className="p-6 pt-12">
        <button
          onClick={() => navigate("/")}
          className="w-10 h-10 rounded-full bg-[#141420] border border-white/10 flex items-center justify-center"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
        <AlertCircle className="w-10 h-10 text-[#E05C5C] mb-4" />
        <h1 className="text-2xl font-bold mb-2">Invite link looks broken</h1>
        <p className="text-[#A0A0B8] mb-8 max-w-sm">
          "{code}" isn't a valid room code. Ask whoever shared it to send the link again, or enter a code manually.
        </p>
        <button
          onClick={() => navigate("/")}
          className="w-full max-w-sm px-8 py-4 bg-lime-400 text-black rounded-2xl font-semibold shadow-lg shadow-lime-400/30"
        >
          Back to the app
        </button>
      </div>
    </div>
  );
}
