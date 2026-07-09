import { createHashRouter } from "react-router";
import { Layout } from "./components/Layout";
import { PeopleMap } from "./components/PeopleMap";
import { Discover } from "./components/Discover";
import { MyEvents } from "./components/MyEvents";
import { Profile } from "./components/Profile";
import { EventHub } from "./components/EventHub";
import { JoinRoomRoute } from "./components/group/JoinRoomRoute";

export const router = createHashRouter([
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: PeopleMap },
      { path: "discover", Component: Discover },
      { path: "events", Component: MyEvents },
      { path: "profile", Component: Profile },
      { path: "event/:eventId", Component: EventHub },
    ],
  },
  // Deliberately outside Layout: joining a shared room shouldn't wait on the
  // onboarding gate. The room is persisted immediately, then we hand off to
  // "/" — onboarding still runs for first-time users, but they land back in
  // the same room once it's done.
  { path: "join/:code", Component: JoinRoomRoute },
]);
