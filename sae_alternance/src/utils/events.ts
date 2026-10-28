import type { ParticipantStatus } from "../services/Api";


export const participantStyle: Record<ParticipantStatus, { label: string; badge: string }> = {
  invited: { label: "Invited", badge: "bg-secondary" },
  accepted: { label: "Going", badge: "bg-success" },
  declined: { label: "Declined", badge: "bg-danger" },
};
