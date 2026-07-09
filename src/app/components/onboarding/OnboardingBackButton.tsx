import { ArrowLeft } from "lucide-react";

interface OnboardingBackButtonProps {
  onBack?: () => void;
  light?: boolean; // use dark icon on light backgrounds
}

// Every onboarding step but the very first renders this so the flow is
// reversible end to end (H1.2) — the study flagged there being no way back.
export function OnboardingBackButton({ onBack, light }: OnboardingBackButtonProps) {
  if (!onBack) return null;
  return (
    <button
      onClick={onBack}
      aria-label="Back"
      className={`absolute top-6 left-6 z-20 w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-lg border ${
        light ? "bg-black/10 border-black/10 text-black" : "bg-white/10 border-white/10 text-white"
      }`}
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
  );
}
