import { useState } from "react";
import { X } from "lucide-react";

interface CreateGroupSheetProps {
  onClose: () => void;
  onCreate: (groupName: string) => void;
  initialName?: string;
  mode?: "create" | "rename";
}

export function CreateGroupSheet({ onClose, onCreate, initialName, mode = "create" }: CreateGroupSheetProps) {
  const [groupName, setGroupName] = useState(initialName ?? "");
  const [touched, setTouched] = useState(false);
  const isValid = groupName.trim().length > 0;

  const handleCreate = () => {
    setTouched(true);
    if (isValid) {
      onCreate(groupName.trim());
    }
  };

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-zinc-900 rounded-t-3xl p-6 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl text-white">{mode === "rename" ? "Rename group" : "Name your group"}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-6">
          <input
            type="text"
            value={groupName}
            onChange={(e) => { setGroupName(e.target.value); setTouched(false); }}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder="Tomorrowland´26"
            autoFocus
            className={`w-full px-4 py-4 bg-zinc-800 border rounded-2xl text-white placeholder-zinc-500 focus:outline-none transition-colors ${
              touched && !isValid ? "border-[#E05C5C]" : "border-zinc-700 focus:border-lime-400"
            }`}
          />
          {touched && !isValid ? (
            <p className="text-xs text-[#E05C5C] mt-2">Give your group a name to continue</p>
          ) : (
            <p className="text-xs text-zinc-500 mt-2">You can always change this later</p>
          )}
        </div>

        <button
          onClick={handleCreate}
          className={`w-full px-8 py-4 rounded-2xl transition-all ${
            isValid
              ? "bg-lime-400 text-black shadow-lg shadow-lime-400/30"
              : "bg-zinc-800 text-zinc-500"
          }`}
        >
          {mode === "rename" ? "Save" : "Continue"}
        </button>
      </div>
    </div>
  );
}
