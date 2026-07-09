import { useState } from "react";
import { IntroScreen } from "./IntroScreen";
import { MapPreview } from "./MapPreview";
import { PermissionsOverview } from "./PermissionsOverview";
import { PermissionScreen } from "./PermissionScreen";
import { Personalization } from "./Personalization";
import { SoloMapScreen } from "./SoloMapScreen";
import { EmptyStateScreen } from "../group/EmptyStateScreen";
import { CreateGroupSheet } from "../group/CreateGroupSheet";
import { useApp } from "../../context/AppContext";

interface OnboardingFlowProps {
  onComplete: () => void;
}

// Only location is requested up front here, immediately before the screens
// that actually need it (joining/creating a group, then the live map).
// Camera is requested lazily by ARCameraView the first time AR is opened;
// notifications are requested the first time the user sends a rally pin.
// Bluetooth was requested but never used by any feature, and "background
// location" is the same browser permission as foreground — both removed
// rather than padding the flow with screens that ask for nothing real (H1.1).
const LOCATION_PERMISSION = {
  title: "Allow Location Services",
  description: "Share your live location — including while the app is in the background — so friends can find you at festivals.",
  illustration: "📍",
  request: (): Promise<void> =>
    new Promise((resolve) => {
      navigator.geolocation?.getCurrentPosition(
        () => resolve(),
        () => resolve(), // resolve even on deny so the flow continues
        { enableHighAccuracy: true, timeout: 8000 }
      );
      if (!navigator.geolocation) resolve();
    }),
};

const STEPS = ["intro", "preview", "overview", "location", "personalize", "solo", "empty"] as const;
type Step = (typeof STEPS)[number];

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [showCreateSheet, setShowCreateSheet] = useState(false);
  const [groupCreated, setGroupCreated] = useState(false);
  const { createGroup } = useApp();

  const step: Step = STEPS[stepIndex];
  const nextStep = () => setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const prevStep = () => setStepIndex((i) => Math.max(i - 1, 0));
  const onBack = stepIndex > 0 ? prevStep : undefined;

  const handlePermissionAllow = async (): Promise<void> => {
    await LOCATION_PERMISSION.request();
    nextStep();
  };

  const handleCreateGroup = (name: string) => {
    // Creates a real room right away — the invite link shared right after
    // onboarding is a genuine, working one, not a scripted demo.
    createGroup(name);
    setShowCreateSheet(false);
    setGroupCreated(true);
    setTimeout(() => {
      setGroupCreated(false);
      onComplete();
    }, 1200);
  };

  return (
    <div className="h-full bg-[#0A0A0F] overflow-hidden relative">
      {step === "intro" && <IntroScreen onNext={nextStep} />}
      {step === "preview" && <MapPreview onNext={nextStep} onBack={onBack} />}
      {step === "overview" && <PermissionsOverview onNext={nextStep} onBack={onBack} />}
      {step === "location" && (
        <PermissionScreen
          {...LOCATION_PERMISSION}
          onAllow={handlePermissionAllow}
          onSkip={nextStep}
          onBack={onBack}
        />
      )}
      {step === "personalize" && <Personalization onComplete={nextStep} onBack={onBack} />}
      {step === "solo" && <SoloMapScreen onNotificationTap={nextStep} onBack={onBack} />}
      {step === "empty" && (
        <EmptyStateScreen onCreateGroup={() => setShowCreateSheet(true)} onBack={onBack} />
      )}

      {showCreateSheet && (
        <CreateGroupSheet
          initialName="Crew"
          onClose={() => setShowCreateSheet(false)}
          onCreate={handleCreateGroup}
        />
      )}

      {groupCreated && (
        <div className="absolute inset-0 bg-[#0A0A0F]/95 backdrop-blur-sm flex flex-col items-center justify-center gap-5 z-50">
          <div className="w-16 h-16 rounded-2xl bg-lime-400/20 flex items-center justify-center mb-2 border border-lime-400/30">
            <span className="text-4xl">🎉</span>
          </div>
          <p className="text-white text-lg font-semibold">Room created!</p>
          <p className="text-[#A0A0B8] text-sm">Invite your crew next — live sharing starts the moment they join.</p>
        </div>
      )}
    </div>
  );
}
