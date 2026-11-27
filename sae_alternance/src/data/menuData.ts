//defines displayed sidebar elements
//it only stores useful data which can be used to build sidebar components
export interface MenuItem {
    icon: string;
    label: string;
    coachOnly?: boolean;
}

export const mainMenu: MenuItem[] = [
    { icon: "bi-house", label: "Home" },
    { icon: "bi-calendar3", label: "Calendar" },
    { icon: "bi-person", label: "Profile" },
];

export const activityMenu: MenuItem[] = [
    { icon: "bi-lightning-charge", label: "Activities" },
    { icon: "bi-bar-chart-line", label: "Performance Stats" },
    { icon: "bi-clipboard-check", label: "Training and planning" },
    { icon: "bi-cup-hot", label: "Nutrition" },

];

export const socialMenu: MenuItem[] = [
    { icon: "bi-mortarboard", label: "My students", coachOnly: true },
    { icon: "bi-people", label: "Friends" },
    { icon: "bi-chat-dots", label: "Messages" },
    { icon: "bi-people-fill", label: "Teams" },
    { icon: "bi-calendar-event", label: "Events" },
];
