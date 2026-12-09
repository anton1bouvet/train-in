import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import { createActivity, getFriends, getPlannedActivities, getShares, proposeActivity, shareActivity, updateActivity } from "../services/Api";
import type { Activity, ActivityInput, ActivityStatus, FriendUser } from "../services/Api";
import { formatDateTime, sportOptions, toDateTimeLocal } from "../utils/activity";

interface ActivityFormProps {
  activity?: Activity;
  defaultStatus?: ActivityStatus;
  studentId?: number;
  onSaved: () => void;
  onCancel: () => void;
  onSessionExpired: () => void;
}

// "" -> null, otherwise the number
const numberOrNull = (value: string): number | null => (value.trim() === "" ? null : Number(value));
const asText = (value: number | null | undefined): string => (value === null || value === undefined ? "" : String(value));

export default function ActivityForm({
  activity,
  defaultStatus = "planned",
  studentId,
  onSaved,
  onCancel,
  onSessionExpired,
}: Readonly<ActivityFormProps>) {

  const [status, setStatus] = useState<ActivityStatus>(activity?.status ?? defaultStatus);
  const [sport, setSport] = useState(activity?.sport_type ?? "running");
  const [title, setTitle] = useState(activity?.title ?? "");
  const [startedAt, setStartedAt] = useState(toDateTimeLocal(activity?.started_at ?? new Date().toISOString()));
  const [duration, setDuration] = useState(asText(activity?.duration_minutes ?? 45));
  const [distance, setDistance] = useState(asText(activity?.distance_km));
  const [notes, setNotes] = useState(activity?.notes ?? "");
  const [avgHr, setAvgHr] = useState(asText(activity?.avg_heart_rate));
  const [maxHr, setMaxHr] = useState(asText(activity?.max_heart_rate));
  const [calories, setCalories] = useState(asText(activity?.calories));
  const [elevation, setElevation] = useState(asText(activity?.elevation_gain_m));
  const [effort, setEffort] = useState(asText(activity?.perceived_effort));
  const [plannedId, setPlannedId] = useState(asText(activity?.planned_activity));

  const [plannedOptions, setPlannedOptions] = useState<Activity[]>([]);


  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [alreadyShared, setAlreadyShared] = useState<number[]>([]);
  const [invited, setInvited] = useState<number[]>([]);
  const [savedId, setSavedId] = useState<number | null>(activity?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);


  useEffect(() => {
    getPlannedActivities()
      .then((all) =>
        setPlannedOptions(all.filter((p) => p.completed_by === null || p.completed_by === activity?.id))
      )
      .catch(() => setPlannedOptions([]));
  }, [activity?.id]);


  useEffect(() => {
    if (studentId !== undefined) return;
    Promise.all([getFriends(), activity ? getShares(activity.id) : Promise.resolve([] as FriendUser[])])
      .then(([data, shares]) => {
        setFriends(data.friends.map((fr) => fr.user));
        setAlreadyShared(shares.map((s) => s.id));
      })
      .catch(() => setFriends([]));
  }, [activity, studentId]);

  const toggleInvited = (id: number) =>
    setInvited((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);

    const input: ActivityInput = {
      status,
      sport_type: sport,
      title,
      started_at: new Date(startedAt).toISOString(),
      duration_minutes: Number(duration),
      distance_km: numberOrNull(distance),
      notes,
    };

    if (status === "done") {
      input.avg_heart_rate = numberOrNull(avgHr);
      input.max_heart_rate = numberOrNull(maxHr);
      input.calories = numberOrNull(calories);
      input.elevation_gain_m = numberOrNull(elevation);
      input.perceived_effort = numberOrNull(effort);
      input.planned_activity = plannedId === "" ? null : Number(plannedId);
    }

    try {
      let id = savedId;
      if (id !== null) await updateActivity(id, input);
      else if (studentId !== undefined) await proposeActivity(studentId, input);
      else id = (await createActivity(input)).id;
      if (id !== null) setSavedId(id);


      if (id !== null && invited.length > 0) await shareActivity(id, invited);
      onSaved();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
      setIsSaving(false);
    }
  };

  let formTitle = "Add an activity";
  if (activity !== undefined) formTitle = "Edit activity";
  else if (studentId !== undefined) formTitle = "Propose an activity";

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <form className="modal-content" onSubmit={handleSubmit}>
          <div className="modal-header">
            <h5 className="modal-title">{formTitle}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onCancel}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            {studentId === undefined && (
              <div className="mb-3">
                <label htmlFor="activity-status" className="form-label">Type</label>
                <select id="activity-status" className="form-select" value={status} onChange={(e) => setStatus(e.target.value as ActivityStatus)}>
                  <option value="planned">Planned (to do)</option>
                  <option value="done">Completed (done)</option>
                </select>
              </div>
            )}

            <div className="row g-3 mb-3">
              <div className="col-6">
                <label htmlFor="activity-sport" className="form-label">Sport</label>
                <select id="activity-sport" className="form-select" value={sport} onChange={(e) => setSport(e.target.value)}>
                  {sportOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-6">
                <label htmlFor="activity-title" className="form-label">Title</label>
                <input id="activity-title" className="form-control" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="activity-started-at" className="form-label">Date and time</label>
              <input
                id="activity-started-at"
                type="datetime-local"
                className="form-control"
                required
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
              />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-6">
                <label htmlFor="activity-duration" className="form-label">Duration (min)</label>
                <input id="activity-duration" type="number" min={1} required className="form-control" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
              <div className="col-6">
                <label htmlFor="activity-distance" className="form-label">Distance (km)</label>
                <input id="activity-distance" type="number" min={0} step="0.1" className="form-control" value={distance} onChange={(e) => setDistance(e.target.value)} />
              </div>
            </div>

            {status === "done" && (
              <>
                <div className="row g-3 mb-3">
                  <div className="col-6">
                    <label htmlFor="activity-avg-hr" className="form-label">Avg heart rate (bpm)</label>
                    <input id="activity-avg-hr" type="number" min={0} className="form-control" value={avgHr} onChange={(e) => setAvgHr(e.target.value)} />
                  </div>
                  <div className="col-6">
                    <label htmlFor="activity-max-hr" className="form-label">Max heart rate (bpm)</label>
                    <input id="activity-max-hr" type="number" min={0} className="form-control" value={maxHr} onChange={(e) => setMaxHr(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label htmlFor="activity-calories" className="form-label">Calories</label>
                    <input id="activity-calories" type="number" min={0} className="form-control" value={calories} onChange={(e) => setCalories(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label htmlFor="activity-elevation" className="form-label">Elevation (m)</label>
                    <input id="activity-elevation" type="number" min={0} className="form-control" value={elevation} onChange={(e) => setElevation(e.target.value)} />
                  </div>
                  <div className="col-4">
                    <label htmlFor="activity-effort" className="form-label">Effort (1-10)</label>
                    <input id="activity-effort" type="number" min={1} max={10} className="form-control" value={effort} onChange={(e) => setEffort(e.target.value)} />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="activity-planned" className="form-label">Planned session accomplished</label>
                  <select id="activity-planned" className="form-select" value={plannedId} onChange={(e) => setPlannedId(e.target.value)}>
                    <option value="">None</option>
                    {plannedOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {(p.title || p.sport_label) + " · " + formatDateTime(p.started_at, true)}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {studentId === undefined && friends.length > 0 && (
              <div className="mb-3">
                <div className="form-label">Invite friends</div>
                <div className="border rounded p-2">
                  {friends.map((fr) => {
                    const has = alreadyShared.includes(fr.id);
                    return (
                      <div key={fr.id} className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id={`invite-${fr.id}`}
                          disabled={has}
                          checked={has || invited.includes(fr.id)}
                          onChange={() => toggleInvited(fr.id)}
                        />
                        <label className="form-check-label" htmlFor={`invite-${fr.id}`}>
                          {fr.username}
                          {has && <span className="badge bg-success ms-2">Already invited</span>}
                        </label>
                      </div>
                    );
                  })}
                </div>
                <div className="form-text">Each friend gets their own copy of this activity.</div>
              </div>
            )}

            <div className="mb-0">
              <label htmlFor="activity-notes" className="form-label">Notes</label>
              <textarea id="activity-notes" className="form-control" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
