//Link between REACT and DJANGO

//SENDS HTTP REQUEST TO OUR DJANGO API REST

/*SUMMARY of our Api interactions: ex creating an activity

    - A React component gathers form info
    - It calls createActivity(input) from api.ts
    - createActivity() calls authFetch() with the route /activities/ and POST method
    - authFetch() adds access token and transmits request to Django via our Rest API
    - Django treats the data, checks them and saves them if they pass validation
    - Django sends back a JSON answer to createActivity() which transmits the object to the React component
    - The component can now updates its states in order to display the new activity or an error if needs be.

* */

//=================================INFRASTRUCTURE==========================================

const API_URL = "http://127.0.0.1:8000/api"; //Our django address and port


const ACCESS_KEY = "access_token";
const REFRESH_KEY = "refresh_token";

//POST JSON sans authentification (login, refresh, register...) : boilerplate partagé
async function postJson(path: string, data: unknown): Promise<Response> {
    return fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
}

//Reads the error messages sent by Django ({"field": ["message"]}) into one readable string
async function readError(response: Response, fallback: string): Promise<string> {
    return (await readFieldErrors(response, fallback)).message;
}

//Error carrying the per-field messages sent by Django ({"field": ["message"]}),
//so the UI can display each message under its input instead of one opaque blob
export class ApiValidationError extends Error {
    fields: Record<string, string>;

    constructor(fields: Record<string, string>, fallback: string) {
        const messages = Object.entries(fields).map(([field, msg]) => `${field}: ${msg}`);
        super(messages.length > 0 ? messages.join(" | ") : fallback);
        this.name = "ApiValidationError";
        this.fields = fields;
    }
}

//Reads Django's field errors ({"field": ["message"]}) into an ApiValidationError
async function readFieldErrors(response: Response, fallback: string): Promise<ApiValidationError> {
    try {
        const data: Record<string, string[] | string> = await response.json();
        const fields: Record<string, string> = {};
        for (const [field, msg] of Object.entries(data)) {
            fields[field] = Array.isArray(msg) ? msg.join(" ") : msg;
        }
        return new ApiValidationError(fields, fallback);
    } catch {
        return new ApiValidationError({}, fallback);
    }
}

async function refreshAccessToken(): Promise<boolean> {
    const refresh = localStorage.getItem(REFRESH_KEY);
    if (!refresh) return false;

    const response = await postJson("/token/refresh/", { refresh });

    if (!response.ok) return false;

    const data: { access: string } = await response.json();
    localStorage.setItem(ACCESS_KEY, data.access);
    return true;
}

//centralizes authentified requests => builds URL, adds Authorization token and sends the request to the server
async function authFetch(path: string, options: RequestInit = {}): Promise<Response> {
    const send = () =>
        fetch(`${API_URL}${path}`, {
            ...options,
            headers: {
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                Authorization: `Bearer ${localStorage.getItem(ACCESS_KEY)}`,
            },
        });

    let response = await send();

    if (response.status === 401) {
        if (await refreshAccessToken()) {
            response = await send();
        } else {
            logout();
            throw new Error("Session expired");
        }
    }

    return response;
}

//Identification functions => deals with our connexion and secures our requests
export function isLoggedIn(): boolean {
    return localStorage.getItem(REFRESH_KEY) !== null;
}

export function logout(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
}

//==============================SHARED DOMAIN TYPES=========================================

export interface User {
    id: number;
    username: string;
    email: string;
}

export type FriendUser = Pick<User, "id" | "username">;

export interface Me {
    username: string;
    is_coach: boolean;
}

export interface Profile {
    birth_date: string | null;
    height_cm: number | null;
    weight_kg: string | null;
    main_sport: string;
}

export interface ProfileInput {
    birth_date?: string | null;
    height_cm?: number | null;
    weight_kg?: number | null;
    main_sport?: string;
}

//=================================AUTH & REGISTRATION======================================

export interface RegisterInput extends ProfileInput {
    username: string;
    password: string;
    email: string;
}

export interface RegisterResponse {
    user: User;
    profile: Profile;
    access: string;
    refresh: string;
}

export async function validateAccount(userData: RegisterInput): Promise<void> {
    const response = await postJson("/register/validate/", userData);

    if (!response.ok) {
        throw await readFieldErrors(response, "Could not verify your information.");
    }
}

export async function register(userData: RegisterInput): Promise<RegisterResponse> {
    const response = await postJson("/register/", userData);

    if (!response.ok) {
        //On lance une ApiValidationError avec les erreurs champ par champ (ex: "password": [...]),
        //pour que Register.tsx puisse les afficher sous chaque input
        throw await readFieldErrors(response, "Registration failed");
    }

    const data: RegisterResponse = await response.json();

    localStorage.setItem(ACCESS_KEY, data.access);
    localStorage.setItem(REFRESH_KEY, data.refresh);

    return data;
}

export async function login(username: string, password: string): Promise<void> {
    const response = await postJson("/token/", { username, password });

    if (!response.ok) {
        throw new Error("Invalid username or password.");
    }

    const data: { access: string; refresh: string } = await response.json();
    localStorage.setItem(ACCESS_KEY, data.access);
    localStorage.setItem(REFRESH_KEY, data.refresh);
}

export async function getMe(): Promise<Me> {
    const response = await authFetch("/me/");

    if (!response.ok) throw new Error("Could not load your profile");

    return response.json();
}

//=====================================PROFILE==============================================

export async function getProfile(): Promise<Profile> {
    const response = await authFetch("/profile/");

    if (!response.ok) throw new Error("Could not load your profile");

    return response.json();
}

export async function updateProfile(input: ProfileInput): Promise<Profile> {
    const response = await authFetch("/profile/", {
        method: "PATCH",
        body: JSON.stringify(input),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not update your profile"));

    return response.json();
}

//===================================ACTIVITIES=============================================

//Type script types => describes expected data from our backend
export type ActivityStatus = "planned" | "done";

export interface Activity {
    id: number;
    sport_type: string;
    sport_label: string;
    status: ActivityStatus;
    title: string;
    started_at: string;
    duration_minutes: number;
    distance_km: number | null;
    avg_heart_rate: number | null;
    max_heart_rate: number | null;
    calories: number | null;
    elevation_gain_m: number | null;
    perceived_effort: number | null;
    notes: string;
    planned_activity: number | null;
    completed_by: number | null;
    owner: string;
    proposed_by: string | null;
    shared_by: string | null;
}

export interface ActivityInput {
    status: ActivityStatus;
    sport_type: string;
    title: string;
    started_at: string;
    duration_minutes: number;
    distance_km: number | null;
    notes: string;
    avg_heart_rate?: number | null;
    max_heart_rate?: number | null;
    calories?: number | null;
    elevation_gain_m?: number | null;
    perceived_effort?: number | null;
    planned_activity?: number | null;
}

export interface ActivityReview {
    planned: Activity | null;
    done: Activity | null;
    is_owner: boolean;
}

export interface ActivityComment {
    id: number;
    activity: number;
    author: string;
    author_is_coach: boolean;
    kind: "comment" | "review";
    rating: number | null;
    text: string;
    created_at: string;
}

//functions "metier" => from our server response
export async function getLatestActivity(): Promise<Activity | null> {
    const response = await authFetch("/activities/latest/");

    if (response.status === 204) return null;
    if (!response.ok) throw new Error("Could not load latest activity");

    return response.json();
}

export async function getActivities(): Promise<Activity[]> {
    const response = await authFetch("/activities/");

    if (!response.ok) throw new Error("Could not load activities");

    return response.json();
}

export async function getPlannedActivities(): Promise<Activity[]> {
    const response = await authFetch("/activities/planned/");

    if (!response.ok) throw new Error("Could not load planned activities");

    return response.json();
}

export async function createActivity(input: ActivityInput): Promise<Activity> {
    const response = await authFetch("/activities/", {
        method: "POST",
        body: JSON.stringify(input),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not create the activity"));

    return response.json();
}

export async function updateActivity(id: number, input: Partial<ActivityInput>): Promise<Activity> {
    const response = await authFetch(`/activities/${id}/`, {
        method: "PATCH",
        body: JSON.stringify(input),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not update the activity"));

    return response.json();
}

export async function deleteActivity(id: number): Promise<void> {
    const response = await authFetch(`/activities/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not delete the activity");
}

export async function getActivityReview(id: number): Promise<ActivityReview> {
    const response = await authFetch(`/activities/${id}/review/`);


    if (!response.ok) throw new Error(await readError(response, `Could not load the review (HTTP ${response.status})`));

    return response.json();
}

export async function getComments(activityId: number): Promise<ActivityComment[]> {
    const response = await authFetch(`/activities/${activityId}/comments/`);

    if (!response.ok) throw new Error("Could not load comments");

    return response.json();
}

export async function createComment(
    activityId: number,
    input: { kind: "comment" | "review"; rating: number | null; text: string }
): Promise<ActivityComment> {
    const response = await authFetch(`/activities/${activityId}/comments/`, {
        method: "POST",
        body: JSON.stringify(input),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not post the comment"));

    return response.json();
}

export async function deleteComment(id: number): Promise<void> {
    const response = await authFetch(`/comments/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not delete the comment");
}

export interface ShareResult {
    shared: string[];
    skipped: { id: number; reason: string }[];
}

export async function getShares(activityId: number): Promise<FriendUser[]> {
    const response = await authFetch(`/activities/${activityId}/share/`);

    if (!response.ok) throw new Error("Could not load the shares");

    const data: { shared_with: FriendUser[] } = await response.json();
    return data.shared_with;
}

export async function shareActivity(activityId: number, friendIds: number[]): Promise<ShareResult> {
    const response = await authFetch(`/activities/${activityId}/share/`, {
        method: "POST",
        body: JSON.stringify({ friend_ids: friendIds }),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not share the activity"));

    return response.json();
}

//==================================PERFORMANCE=============================================

export type Period = "week" | "month" | "year";

export interface PeriodTotals {
    sessions: number;
    duration_minutes: number;
    distance_km: number;
    calories: number;
    avg_heart_rate: number | null;
    avg_effort: number | null;
}

export interface SeriesPoint {
    key: string;
    sessions: number;
    duration_minutes: number;
    distance_km: number;
    calories: number;
}

export interface SportStat {
    sport_type: string;
    sport_label: string;
    sessions: number;
    duration_minutes: number;
    distance_km: number;
}

export interface PerformanceData {
    period: Period;
    start: string;
    end: string;
    totals: PeriodTotals;
    previous: PeriodTotals;
    series: SeriesPoint[];
    by_sport: SportStat[];
    plan: { planned: number; completed: number };
}

export async function getPerformance(period: Period): Promise<PerformanceData> {
    const response = await authFetch(`/performance/?period=${period}`);

    if (!response.ok) throw new Error("Could not load performance stats");

    return response.json();
}

//===================================NOTES (POST-IT)========================================

export type NoteColor = "yellow" | "pink" | "blue" | "green";

export interface Note {
    id: number;
    date: string; // "2026-10-23"
    text: string;
    color: NoteColor;
    created_at: string;
}

export async function getNotes(start: string, end: string): Promise<Note[]> {
    const response = await authFetch(`/notes/?start=${start}&end=${end}`);

    if (!response.ok) throw new Error("Could not load notes");

    return response.json();
}

export async function createNote(input: { date: string; text: string; color: NoteColor }): Promise<Note> {
    const response = await authFetch("/notes/", { method: "POST", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not create the note"));

    return response.json();
}

export async function updateNote(id: number, input: { text?: string; color?: NoteColor }): Promise<Note> {
    const response = await authFetch(`/notes/${id}/`, { method: "PATCH", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not update the note"));

    return response.json();
}

export async function deleteNote(id: number): Promise<void> {
    const response = await authFetch(`/notes/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not delete the note");
}

//====================================NUTRITION=============================================

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface Meal {
    id: number;
    date: string; // "2026-10-23"
    meal_type: MealType;
    meal_label: string;
    name: string;
    notes: string;
    calories: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    eaten: boolean;
}

export interface MealInput {
    date: string;
    meal_type: MealType;
    name: string;
    notes: string;
    calories: number | null;
    protein_g: number | null;
    carbs_g: number | null;
    fat_g: number | null;
    eaten?: boolean;
}

export async function getMeals(start: string, end: string): Promise<Meal[]> {
    const response = await authFetch(`/meals/?start=${start}&end=${end}`);

    if (!response.ok) throw new Error("Could not load meals");

    return response.json();
}

export async function createMeal(input: MealInput): Promise<Meal> {
    const response = await authFetch("/meals/", { method: "POST", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not create the meal"));

    return response.json();
}

export async function updateMeal(id: number, input: Partial<MealInput>): Promise<Meal> {
    const response = await authFetch(`/meals/${id}/`, { method: "PATCH", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not update the meal"));

    return response.json();
}

export async function deleteMeal(id: number): Promise<void> {
    const response = await authFetch(`/meals/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not delete the meal");
}

//======================================COACH===============================================

export interface Coach {
    id: number;
    username: string;
}

export interface CoachFeedback extends ActivityComment {
    activity_title: string;
}

export interface Student {
    id: number;
    username: string;
    last_activity: { id: number; title: string; started_at: string } | null;
    upcoming_planned: number;
}

async function coachRequest(method: string, body?: object): Promise<Coach | null> {
    const response = await authFetch("/coach/", { method, body: body ? JSON.stringify(body) : undefined });

    if (!response.ok) throw new Error(await readError(response, "Could not update your coach"));

    const data: { coach: Coach | null } = await response.json();
    return data.coach;
}

export const getMyCoach = () => coachRequest("GET");
export const setMyCoach = (username: string) => coachRequest("PUT", { username });
export const removeMyCoach = () => coachRequest("DELETE");

export async function getCoachFeedback(): Promise<CoachFeedback[]> {
    const response = await authFetch("/coach/feedback/");

    if (!response.ok) throw new Error("Could not load coach feedback");

    return response.json();
}

export async function getStudents(): Promise<Student[]> {
    const response = await authFetch("/coach/students/");

    if (!response.ok) throw new Error("Could not load students");

    return response.json();
}

export async function getStudentActivities(studentId: number): Promise<Activity[]> {
    const response = await authFetch(`/coach/students/${studentId}/activities/`);

    if (!response.ok) throw new Error("Could not load the student's activities");

    return response.json();
}

export async function proposeActivity(studentId: number, input: ActivityInput): Promise<Activity> {
    const response = await authFetch(`/coach/students/${studentId}/activities/`, {
        method: "POST",
        body: JSON.stringify(input),
    });

    if (!response.ok) throw new Error(await readError(response, "Could not propose the activity"));

    return response.json();
}

//=====================================FRIENDS==============================================

export interface FriendItem {
    id: number;
    user: FriendUser;
}

export interface FriendsData {
    friends: FriendItem[];
    incoming: FriendItem[];
    outgoing: FriendItem[];
}

export async function getFriends(): Promise<FriendsData> {
    const response = await authFetch("/friends/");

    if (!response.ok) throw new Error("Could not load your friends");

    return response.json();
}

export async function sendFriendRequest(username: string): Promise<FriendsData> {
    const response = await authFetch("/friends/", { method: "POST", body: JSON.stringify({ username }) });

    if (!response.ok) throw new Error(await readError(response, "Could not send the request"));

    return response.json();
}

export async function acceptFriendRequest(id: number): Promise<FriendsData> {
    const response = await authFetch(`/friends/${id}/accept/`, { method: "POST" });

    if (!response.ok) throw new Error("Could not accept the request");

    return response.json();
}

export async function removeFriend(id: number): Promise<FriendsData> {
    const response = await authFetch(`/friends/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not remove this friend");

    return response.json();
}

//=====================================MESSAGES=============================================

export interface ChatMessage {
    id: number;
    from_me: boolean;
    text: string;
    created_at: string;
}

export interface Conversation {
    user: FriendUser;
    last_message: ChatMessage | null;
    unread: number;
}

export async function getConversations(): Promise<Conversation[]> {
    const response = await authFetch("/messages/");

    if (!response.ok) throw new Error("Could not load your conversations");

    return response.json();
}

export async function getThread(userId: number): Promise<ChatMessage[]> {
    const response = await authFetch(`/messages/${userId}/`);

    if (!response.ok) throw new Error("Could not load this conversation");

    return response.json();
}

export async function sendMessage(userId: number, text: string): Promise<ChatMessage> {
    const response = await authFetch(`/messages/${userId}/`, { method: "POST", body: JSON.stringify({ text }) });

    if (!response.ok) throw new Error(await readError(response, "Could not send the message"));

    return response.json();
}

//=======================================TEAMS==============================================

export interface Team {
    id: number;
    name: string;
    members: FriendUser[];
}

export async function getTeams(): Promise<Team[]> {
    const response = await authFetch("/teams/");

    if (!response.ok) throw new Error("Could not load your teams");

    return response.json();
}

export async function createTeam(input: { name: string; member_ids: number[] }): Promise<Team> {
    const response = await authFetch("/teams/", { method: "POST", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not create the team"));

    return response.json();
}

export async function updateTeam(id: number, input: { name?: string; member_ids?: number[] }): Promise<Team> {
    const response = await authFetch(`/teams/${id}/`, { method: "PATCH", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not update the team"));

    return response.json();
}

export async function deleteTeam(id: number): Promise<void> {
    const response = await authFetch(`/teams/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error("Could not delete the team");
}

//=======================================EVENTS=============================================

export type ParticipantStatus = "invited" | "accepted" | "declined";

export interface EventParticipantItem {
    user: FriendUser;
    status: ParticipantStatus;
}

export interface EventData {
    id: number;
    title: string;
    sport_type: string;
    sport_label: string;
    started_at: string;
    duration_minutes: number;
    distance_km: number | null;
    location: string;
    notes: string;
    organizer: FriendUser;
    is_organizer: boolean;
    my_status: ParticipantStatus | null;
    participants: EventParticipantItem[];
    activity: number | null;
    can_chat: boolean;
    started: boolean;
    review: string;
    review_updated_at: string | null;
}

export interface EventInput {
    title: string;
    sport_type: string;
    started_at: string;
    duration_minutes: number;
    distance_km: number | null;
    location: string;
    notes: string;
    team_ids?: number[];
    friend_ids?: number[];
}

export interface EventChatMessage {
    id: number;
    author: FriendUser;
    from_me: boolean;
    text: string;
    created_at: string;
}

export async function getEvents(): Promise<EventData[]> {
    const response = await authFetch("/events/");

    if (!response.ok) throw new Error("Could not load your events");

    return response.json();
}

export async function getEvent(id: number): Promise<EventData> {
    const response = await authFetch(`/events/${id}/`);

    if (!response.ok) throw new Error(await readError(response, "Could not load this event"));

    return response.json();
}

export async function createEvent(input: EventInput): Promise<EventData> {
    const response = await authFetch("/events/", { method: "POST", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not create the event"));

    return response.json();
}

export async function updateEvent(id: number, input: Partial<EventInput>): Promise<EventData> {
    const response = await authFetch(`/events/${id}/`, { method: "PATCH", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not update the event"));

    return response.json();
}

export async function cancelEvent(id: number): Promise<void> {
    const response = await authFetch(`/events/${id}/`, { method: "DELETE" });

    if (!response.ok) throw new Error(await readError(response, "Could not cancel the event"));
}

export async function respondToEvent(id: number, status: "accepted" | "declined"): Promise<EventData> {
    const response = await authFetch(`/events/${id}/respond/`, { method: "POST", body: JSON.stringify({ status }) });

    if (!response.ok) throw new Error(await readError(response, "Could not send your answer"));

    return response.json();
}

export async function inviteToEvent(id: number, input: { team_ids: number[]; friend_ids: number[] }): Promise<EventData> {
    const response = await authFetch(`/events/${id}/invite/`, { method: "POST", body: JSON.stringify(input) });

    if (!response.ok) throw new Error(await readError(response, "Could not invite these friends"));

    return response.json();
}

export async function saveEventReview(id: number, text: string): Promise<EventData> {
    const response = await authFetch(`/events/${id}/review/`, { method: "PUT", body: JSON.stringify({ text }) });

    if (!response.ok) throw new Error(await readError(response, "Could not save the review"));

    return response.json();
}

export async function getEventMessages(id: number): Promise<EventChatMessage[]> {
    const response = await authFetch(`/events/${id}/messages/`);

    if (!response.ok) throw new Error("Could not load the discussion");

    return response.json();
}

export async function sendEventMessage(id: number, text: string): Promise<EventChatMessage> {
    const response = await authFetch(`/events/${id}/messages/`, { method: "POST", body: JSON.stringify({ text }) });

    if (!response.ok) throw new Error(await readError(response, "Could not send the message"));

    return response.json();
}

//====================================NOTIFICATIONS=========================================

export type NotificationKind =
    | "friend_request"
    | "friend_accepted"
    | "message"
    | "shared_activity"
    | "comment"
    | "review"
    | "proposed_activity"
    | "coach_added"
    | "event_invite"
    | "event_accepted"
    | "event_declined"
    | "event_message"
    | "event_review"
    | "event_updated"
    | "event_cancelled";

export interface NotificationItem {
    id: number;
    kind: NotificationKind;
    text: string;
    created_at: string;
    read: boolean;
    actor: FriendUser;
    activity: number | null;
    event: number | null;
}

export interface NotificationsData {
    unread: number;
    items: NotificationItem[];
}

export async function getNotifications(): Promise<NotificationsData> {
    const response = await authFetch("/notifications/");

    if (!response.ok) throw new Error("Could not load notifications");

    return response.json();
}

export async function markNotificationsRead(ids?: number[]): Promise<NotificationsData> {
    const response = await authFetch("/notifications/read/", {
        method: "POST",
        body: JSON.stringify(ids ? { ids } : {}),
    });

    if (!response.ok) throw new Error("Could not update notifications");

    return response.json();
}
