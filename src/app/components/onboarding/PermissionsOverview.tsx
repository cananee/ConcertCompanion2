import { MapPin, Camera, Bell, ChevronRight } from "lucide-react";
import { OnboardingBackButton } from "./OnboardingBackButton";

interface PermissionsOverviewProps {
  onNext: () => void;
  onBack?: () => void;
}

export function PermissionsOverview({ onNext, onBack }: PermissionsOverviewProps) {
  // Just a preview of what's coming and when — none of these are requested
  // here. Location comes next; camera and notifications are asked for later,
  // right when AR and rally pins are first used (H1.1).
  const permissions = [
    {
      icon: MapPin,
      title: "Location",
      description: "Asked for next, so friends can find you and navigate to meetup points",
    },
    {
      icon: Camera,
      title: "Camera",
      description: "Only asked the first time you open AR navigation to find a friend",
    },
    {
      icon: Bell,
      title: "Notifications",
      description: "Only asked the first time you send a rally point to your crew",
    },
  ];

  return (
    <div className="h-full bg-gradient-to-b from-zinc-900 to-black text-white flex flex-col p-8">
      <OnboardingBackButton onBack={onBack} />
      <div className="flex-1 flex flex-col justify-center">
        <h1 className="text-3xl mb-3 text-center">Allow the App These Permissions</h1>
        <p className="text-zinc-400 text-center mb-10">
          We need a few permissions to help you find your friends
        </p>

        <div className="space-y-4 max-w-md mx-auto w-full">
          {permissions.map((permission, idx) => (
            <div
              key={idx}
              className="flex items-start gap-4 p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
            >
              <div className="w-12 h-12 bg-lime-400/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                <permission.icon className="w-6 h-6 text-lime-400" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg mb-1">{permission.title}</h3>
                <p className="text-sm text-zinc-400">{permission.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <button
          onClick={onNext}
          className="w-full px-8 py-4 bg-lime-400 text-black rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-lime-400/30"
        >
          <span>Continue</span>
          <ChevronRight className="w-5 h-5" />
        </button>
        <p className="text-xs text-center text-zinc-500">
          You can change these settings anytime in your profile
        </p>
      </div>
    </div>
  );
}
