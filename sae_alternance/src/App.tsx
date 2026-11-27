//Main front thread => defines which pages are displayed; navigation...
//transmits info to children
//links app pages

//Hooks: so the component can memorize some information and execute various actions.
import { useCallback, useEffect, useState } from "react";

//Our app components
import Sidebar from "./components/Sidebar/Sidebar.tsx";
import Register from "./components/Register.tsx";
import Login from "./components/Login.tsx";
import TopBar from "./components/TopBar.tsx";
import Dashboard from "./components/Dashboard.tsx";
import Activities from "./components/Activities.tsx";
import TrainingPlanning from "./components/TrainingPlanning.tsx";
import ActivityReview from "./components/ActivityReview.tsx";
import PerformanceStats from "./components/PerformanceStats.tsx";
import Calendar from "./components/Calendar.tsx";
import Nutrition from "./components/Nutrition.tsx";
import Students from "./components/Students.tsx";
import Friends from "./components/Friends.tsx";
import Messages from "./components/Messages.tsx";
import Teams from "./components/Teams.tsx";
import Events from "./components/Events.tsx";
import Profile from "./components/Profile.tsx";

//Api service=> so App can communicate with our backend
import { getMe, isLoggedIn, logout } from "./services/Api";
import type { NotificationItem } from "./services/Api";


import "bootstrap-icons/font/bootstrap-icons.css";

export default function App() {
    //state variables => so React can track useful information between components renders
  const [active, setActive] = useState("Home");
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [chatWith, setChatWith] = useState<number | null>(null);
  const [eventId, setEventId] = useState<number | null>(null);
  const [pageKey, setPageKey] = useState(0);
  const [loggedIn, setLoggedIn] = useState(isLoggedIn());
  const [isCoach, setIsCoach] = useState(false);
  const [showRegister, setShowRegister] = useState(false); // Ajoute cette ligne près des autres useState
  //[actual state, set new state] if changes occur the component is rerendered so changes can be visible

    //deals with log-out
  const handleLogout = useCallback(() => {
    logout();
    setLoggedIn(false);
    setIsCoach(false);
  }, []);



  //React Hooks => verifies if the logged-in user is a coach
  useEffect(() => {
    if (!loggedIn) return;
    getMe()
      .then((me) => setIsCoach(me.is_coach))
      .catch((err: Error) => {
        if (err.message === "Session expired") handleLogout();
      });
  }, [loggedIn, handleLogout]);

  //navigation between pages
  const goTo = (page: string) => {
    setActive(page);
    setReviewId(null);
    setChatWith(null);
    setEventId(null);
    setPageKey((k) => k + 1);
  };

  const openChat = (userId: number) => {
    setActive("Messages");
    setReviewId(null);
    setChatWith(userId);
    setPageKey((k) => k + 1);
  };

  const openEvent = (id: number) => {
    setActive("Events");
    setReviewId(null);
    setChatWith(null);
    setEventId(id);
    setPageKey((k) => k + 1);
  };

  const openReview = (id: number) => {
    setReviewId(id);
    setPageKey((k) => k + 1);
  };

  //click on a notification brings user to corresponding page
  const handleNotification = (notification: NotificationItem) => {
    switch (notification.kind) {
      case "friend_request":
      case "friend_accepted":
        goTo("Friends");
        break;
      case "message":
        openChat(notification.actor.id);
        break;
      case "coach_added":
        goTo("My students");
        break;
      case "event_invite":
      case "event_accepted":
      case "event_declined":
      case "event_message":
      case "event_review":
      case "event_updated":
      case "event_cancelled":

        if (notification.event !== null) openEvent(notification.event);
        else goTo("Events");
        break;
      default:

        if (notification.activity !== null) openReview(notification.activity);
    }
  };

  //if not connected=> login page
  if (!loggedIn) {
    return showRegister ? (
        <Register
            onSuccess={() => setLoggedIn(true)}
            onSwitchToLogin={() => setShowRegister(false)}
        />
    ) : (
        <Login
            onSuccess={() => setLoggedIn(true)}
            onSwitchToRegister={() => setShowRegister(true)}  // Ajoute cette prop
        />
    );
  }
//which page to render
  const renderPage = () => {
    if (reviewId !== null) {
      return <ActivityReview key={reviewId} id={reviewId} onBack={() => setReviewId(null)} onSessionExpired={handleLogout} />;
    }
    switch (active) {
      case "Home":
        return <Dashboard onNavigate={goTo} onOpenReview={setReviewId} onOpenEvent={openEvent} onSessionExpired={handleLogout} />;
      case "Activities":
        return <Activities onOpenReview={setReviewId} onSessionExpired={handleLogout} />;
      case "Training and planning":
        return <TrainingPlanning onOpenReview={setReviewId} onSessionExpired={handleLogout} />;
      case "My students":
        return isCoach ? <Students onOpenReview={setReviewId} onSessionExpired={handleLogout} /> : <p className="text-muted">Coming soon</p>;
      case "Friends":
        return <Friends onSessionExpired={handleLogout} onMessage={openChat} />;
      case "Teams":
        return <Teams onSessionExpired={handleLogout} />;
      case "Events":
        return <Events key={eventId ?? "list"} initialEventId={eventId} onOpenReview={setReviewId} onSessionExpired={handleLogout} />;
      case "Messages":
        return <Messages key={chatWith ?? "none"} initialUserId={chatWith} onSessionExpired={handleLogout} />;
      case "Nutrition":
        return <Nutrition onSessionExpired={handleLogout} />;
      case "Calendar":
        return <Calendar onOpenReview={setReviewId} onSessionExpired={handleLogout} />;
      case "Performance Stats":
        return <PerformanceStats onSessionExpired={handleLogout} />;
      case "Profile":
        return <Profile onSessionExpired={handleLogout} />;
      default:
        // Pages pas encore développées
        return <p className="text-muted">Coming soon</p>;
    }
  };

  return (
    <div className="container-fluid">
      <div className="row">
        <Sidebar active={active} onSelect={goTo} isCoach={isCoach} />
        <main className="col p-0">
          <TopBar
            title={reviewId !== null ? "Activity review" : active}
            onLogout={handleLogout}
            onNotificationClick={handleNotification}
            onSessionExpired={handleLogout}
            onProfileClick={() => goTo("Profile")}
          />
          <div key={pageKey} className="p-4">{renderPage()}</div>
        </main>
      </div>
    </div>
  );
}
