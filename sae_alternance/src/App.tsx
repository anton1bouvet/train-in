//Main front thread => defines the routes of the app; navigation now goes through URLs.
//Pages are lazy-loaded: each route's code is only fetched when the user navigates to it
//(React Router + React.lazy + Suspense), so the initial bundle stays small.
//Links app pages

//Hooks: so the component can memorize some information and execute various actions.
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router";

//Shell components (always mounted once logged in, no need to split them)
import Sidebar from "./components/Sidebar/Sidebar.tsx";
import TopBar from "./components/TopBar.tsx";

//Api service=> so App can communicate with our backend
import { getMe, isLoggedIn, logout } from "./services/Api";
import type { NotificationItem } from "./services/Api";

//Pages (one lazy chunk each: loaded on first navigation to the page)
const Dashboard = lazy(() => import("./components/Dashboard.tsx"));
const Activities = lazy(() => import("./components/Activities.tsx"));
const TrainingPlanning = lazy(() => import("./components/TrainingPlanning.tsx"));
const ActivityReview = lazy(() => import("./components/ActivityReview.tsx"));
const PerformanceStats = lazy(() => import("./components/PerformanceStats.tsx"));
const Calendar = lazy(() => import("./components/Calendar.tsx"));
const Nutrition = lazy(() => import("./components/Nutrition.tsx"));
const Students = lazy(() => import("./components/Students.tsx"));
const Friends = lazy(() => import("./components/Friends.tsx"));
const Messages = lazy(() => import("./components/Messages.tsx"));
const Teams = lazy(() => import("./components/Teams.tsx"));
const Events = lazy(() => import("./components/Events.tsx"));
const Profile = lazy(() => import("./components/Profile.tsx"));
const Login = lazy(() => import("./components/Login.tsx"));
const Register = lazy(() => import("./components/Register.tsx"));

import "bootstrap-icons/font/bootstrap-icons.css";

//===========================NAVIGATION TABLES==========================================

//Sidebar labels (menuData.ts, also used by onNavigate call sites) => their route
const PAGE_TO_PATH: Record<string, string> = {
  "Home": "/",
  "Calendar": "/calendar",
  "Profile": "/profile",
  "Activities": "/activities",
  "Performance Stats": "/performance",
  "Training and planning": "/planning",
  "Nutrition": "/nutrition",
  "My students": "/students",
  "Friends": "/friends",
  "Messages": "/messages",
  "Teams": "/teams",
  "Events": "/events",
};

//GET /activities/<id>/review => dedicated page (was a state flag before routing)
const REVIEW_PATH_PATTERN = /^\/activities\/\d+\/review\/?$/;

//Derives the sidebar page name from the current URL, so the highlight follows
//the real route (deep links, /messages/<id>... highlight Messages).
function pageFromPathname(pathname: string): string {
  if (pathname === "/") return "Home";
  const match = Object.entries(PAGE_TO_PATH).find(
    ([, path]) => pathname === path || pathname.startsWith(path + "/")
  );
  return match ? match[0] : "Home";
}

//TopBar title: "Activity review" on the review page, else the page name.
function titleFromPathname(pathname: string): string {
  return REVIEW_PATH_PATTERN.test(pathname) ? "Activity review" : pageFromPathname(pathname);
}

//Numeric URL params: only trust pure digits (else NaN would leak into keys/fetches)
function numericParam(value: string | undefined): number | null {
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : null;
}

//opens the review page of an activity (shared by most pages)
function useOpenReview(): (id: number) => void {
  const navigate = useNavigate();
  return useCallback((id: number) => { void navigate(`/activities/${id}/review`); }, [navigate]);
}

//Called by every page when the API answers 401 without a usable refresh token
function useSessionExpired(): () => void {
  const navigate = useNavigate();
  return useCallback(() => {
    logout();
    void navigate("/login", { replace: true });
  }, [navigate]);
}

//Context shared by the shell layout to its child routes
interface ShellContext {
  isCoach: boolean;
}

//===========================ROUTE WRAPPERS==========================================
//One tiny component per page: translates the page's navigation callback props
//into useNavigate() calls. The page components themselves stay untouched.
//All are module-level (never inside App) so they don't remount on each render.

function DashboardRoute() {
  const navigate = useNavigate();
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  return (
    <Dashboard
      onNavigate={(page) => { void navigate(PAGE_TO_PATH[page] ?? "/"); }}
      onOpenReview={onOpenReview}
      onOpenEvent={(id) => { void navigate(`/events/${id}`); }}
      onSessionExpired={onSessionExpired}
    />
  );
}

function ActivitiesRoute() {
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  return <Activities onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />;
}

function TrainingPlanningRoute() {
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  return <TrainingPlanning onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />;
}

function ActivityReviewRoute() {
  const navigate = useNavigate();
  const onSessionExpired = useSessionExpired();
  const id = numericParam(useParams().id);
  if (id === null) return <Navigate to="/activities" replace />;
  return (
    //key: remount when the URL's activity changes (matches previous key={reviewId})
    <ActivityReview
      key={id}
      id={id}
      onBack={() => { void navigate(-1); }}
      onSessionExpired={onSessionExpired}
    />
  );
}

function PerformanceRoute() {
  const onSessionExpired = useSessionExpired();
  return <PerformanceStats onSessionExpired={onSessionExpired} />;
}

function CalendarRoute() {
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  return <Calendar onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />;
}

function NutritionRoute() {
  const onSessionExpired = useSessionExpired();
  return <Nutrition onSessionExpired={onSessionExpired} />;
}

function StudentsRoute() {
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  const { isCoach } = useOutletContext<ShellContext>();
  return isCoach ? (
    <Students onOpenReview={onOpenReview} onSessionExpired={onSessionExpired} />
  ) : (
    <p className="text-muted">You have no students.</p>
  );
}

function FriendsRoute() {
  const navigate = useNavigate();
  const onSessionExpired = useSessionExpired();
  return (
    <Friends
      onSessionExpired={onSessionExpired}
      onMessage={(userId) => { void navigate(`/messages/${userId}`); }}
    />
  );
}

function MessagesRoute() {
  const onSessionExpired = useSessionExpired();
  const userId = numericParam(useParams().userId);
  return (
    //key: remount when the conversation changes (matches previous key={chatWith ?? "none"})
    <Messages key={userId ?? "none"} initialUserId={userId} onSessionExpired={onSessionExpired} />
  );
}

function TeamsRoute() {
  const onSessionExpired = useSessionExpired();
  return <Teams onSessionExpired={onSessionExpired} />;
}

function EventsRoute() {
  const onSessionExpired = useSessionExpired();
  const onOpenReview = useOpenReview();
  const eventId = numericParam(useParams().eventId);
  return (
    //key: remount when switching list/detail (matches previous key={eventId ?? "list"})
    <Events
      key={eventId ?? "list"}
      initialEventId={eventId}
      onOpenReview={onOpenReview}
      onSessionExpired={onSessionExpired}
    />
  );
}

function ProfileRoute() {
  const onSessionExpired = useSessionExpired();
  return <Profile onSessionExpired={onSessionExpired} />;
}

function LoginRoute() {
  const navigate = useNavigate();
  return (
    <Login
      onSuccess={() => { void navigate("/", { replace: true }); }}
      onSwitchToRegister={() => { void navigate("/register"); }}
    />
  );
}

function RegisterRoute() {
  const navigate = useNavigate();
  return (
    <Register
      onSuccess={() => { void navigate("/", { replace: true }); }}
      onSwitchToLogin={() => { void navigate("/login"); }}
    />
  );
}

//===========================SHELL & GUARDS==========================================

//Blocks the page routes when no token is stored; remembers the asked URL to
//redirect back after login.
function RequireAuth() {
  const location = useLocation();
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

//Spinner shown while a lazy page chunk is downloading
function PageLoader() {
  return (
    <div className="d-flex justify-content-center align-items-center vh-100">
      <output className="spinner-border text-primary">
        <span className="visually-hidden">Loading…</span>
      </output>
    </div>
  );
}

//Logged-in layout: sidebar + top bar + the routed page
function Shell() {
  const [isCoach, setIsCoach] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  //deals with log-out
  const handleLogout = useCallback(() => {
    logout();
    void navigate("/login", { replace: true });
  }, [navigate]);

  //React Hook => verifies if the logged-in user is a coach
  useEffect(() => {
    getMe()
      .then((me) => setIsCoach(me.is_coach))
      .catch((err: Error) => {
        if (err.message === "Session expired") handleLogout();
      });
  }, [handleLogout]);

  //click on a notification brings user to corresponding page
  const handleNotification = useCallback(
    (notification: NotificationItem) => {
      switch (notification.kind) {
        case "friend_request":
        case "friend_accepted":
          void navigate("/friends");
          break;
        case "message":
          void navigate(`/messages/${notification.actor.id}`);
          break;
        case "coach_added":
          void navigate("/students");
          break;
        case "event_invite":
        case "event_accepted":
        case "event_declined":
        case "event_message":
        case "event_review":
        case "event_updated":
        case "event_cancelled":
          if (notification.event !== null) void navigate(`/events/${notification.event}`);
          else void navigate("/events");
          break;
        default:
          if (notification.activity !== null) void navigate(`/activities/${notification.activity}/review`);
      }
    },
    [navigate]
  );

  return (
    <div className="container-fluid">
      <div className="row">
        <Sidebar
          active={pageFromPathname(location.pathname)}
          onSelect={(label) => { void navigate(PAGE_TO_PATH[label] ?? "/"); }}
          isCoach={isCoach}
        />
        {/* min-width: 0: a flex item refuses to shrink below its content size by default,
            which pushed the whole page wider than the viewport on mobile (tables, long rows).
            With it, inner overflow containers (.table-responsive, the week strip) scroll locally. */}
        <main className="col p-0" style={{ minWidth: 0 }}>
          <TopBar
            title={titleFromPathname(location.pathname)}
            onLogout={handleLogout}
            onNotificationClick={handleNotification}
            onSessionExpired={handleLogout}
            onProfileClick={() => { void navigate("/profile"); }}
          />
          <div className="p-4">
            <Outlet context={{ isCoach } satisfies ShellContext} />
          </div>
        </main>
      </div>
    </div>
  );
}

//===========================ROUTES==========================================

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* public pages */}
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/register" element={<RegisterRoute />} />

        {/* authenticated pages (sidebar + top bar layout) */}
        <Route element={<RequireAuth />}>
          <Route element={<Shell />}>
            <Route index element={<DashboardRoute />} />
            <Route path="/activities" element={<ActivitiesRoute />} />
            <Route path="/activities/:id/review" element={<ActivityReviewRoute />} />
            <Route path="/planning" element={<TrainingPlanningRoute />} />
            <Route path="/students" element={<StudentsRoute />} />
            <Route path="/friends" element={<FriendsRoute />} />
            <Route path="/teams" element={<TeamsRoute />} />
            <Route path="/events" element={<EventsRoute />} />
            <Route path="/events/:eventId" element={<EventsRoute />} />
            <Route path="/messages" element={<MessagesRoute />} />
            <Route path="/messages/:userId" element={<MessagesRoute />} />
            <Route path="/nutrition" element={<NutritionRoute />} />
            <Route path="/calendar" element={<CalendarRoute />} />
            <Route path="/performance" element={<PerformanceRoute />} />
            <Route path="/profile" element={<ProfileRoute />} />
          </Route>
        </Route>

        {/* unknown URLs => home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
