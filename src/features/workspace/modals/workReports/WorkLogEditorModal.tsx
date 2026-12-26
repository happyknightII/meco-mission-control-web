import "./workLogEditor.css";
import { ReportParticipants, ReportTaskField } from "./ReportTaskField";
import { ModalDialog } from "@/components/ModalDialog";
import { useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import type { BootstrapPayload } from "@/types/bootstrap";
import { pendingQaHandoffs } from "../../shared/task/handoff";
import { getTaskStatusSignal } from "../../shared/task/taskPlanning";
import { isMemberActiveInSeason } from "@/lib/appUtils/common";
import type { WorkLogFollowUp, WorkLogPayload } from "@/types/payloads";
import { PhotoUploadField } from "@/features/workspace/shared/media/PhotoUploadField";
import { WorkReportEditorActions } from "./WorkReportEditorActions";

function draftTaskTitle(notes: string) {
  const next = notes.match(/\b(?:next(?: step)?|todo|follow[ -]?up)\s*[:–-]\s*([^\n]+)/i);
  return (next?.[1] ?? notes).trim().split(/\n/)[0].slice(0, 100);
}

const submitLabels = { qa: "Log work and request QA", help: "Log work and ask for help", task: "Log work and create task" };

interface WorkLogEditorModalProps {
  signedInMemberId?: string | null;
  requestedQaTaskIds?: readonly string[];
  bootstrap: BootstrapPayload;
  closeWorkLogModal: () => void;
  handleWorkLogSubmit: (milestone: FormEvent<HTMLFormElement>) => void;
  isSavingWorkLog: boolean;
  requestPhotoUpload: (projectId: string, file: File) => Promise<string>;
  setWorkLogDraft: Dispatch<SetStateAction<WorkLogPayload>>;
  workLogDraft: WorkLogPayload;
}

export function WorkLogEditorModal({
  bootstrap,
  signedInMemberId,
  requestedQaTaskIds,
  closeWorkLogModal: onClose,
  handleWorkLogSubmit,
  isSavingWorkLog,
  requestPhotoUpload,
  setWorkLogDraft,
  workLogDraft,
}: WorkLogEditorModalProps) {
  const initialDraft = useRef(JSON.stringify(workLogDraft));
  const closeWorkLogModal = () => {
    if (JSON.stringify(workLogDraft) !== initialDraft.current && !window.confirm("Discard unsaved changes?")) return;
    onClose();
  };
  const [minutes, setMinutesText] = useState(() => String(Math.round(workLogDraft.hours * 60)));
  function setMinutes(value: string) {
    setMinutesText(value);
    setWorkLogDraft((current) => ({ ...current, hours: Number(value) / 60 }));
  }
  const selectedTask = bootstrap.tasks.find((task) => task.id === workLogDraft.taskId);

  const participants = workLogDraft.participantIds.map(id =>
    bootstrap.members.find(member => member.id === id)?.name);
  const needsParticipant = !participants.some(Boolean);
  const [detailsOpen, setDetailsOpen] = useState(needsParticipant);
  const project = bootstrap.projects.find(row => row.id === selectedTask?.projectId);
  const active = project && signedInMemberId ? bootstrap.members.filter(member => isMemberActiveInSeason(member, project.seasonId)) : [];
  const actor = active.find(member => member.id === signedInMemberId);
  const canCreateTask = !!actor && ["lead", "mentor", "admin"].includes(actor.role);
  const canFollowUp = selectedTask && (canCreateTask || (actor?.role === "student" &&
    (selectedTask.ownerId === actor.id || selectedTask.assigneeIds.includes(actor.id))));
  const mentors = canFollowUp && getTaskStatusSignal(selectedTask, bootstrap) === "in-progress" &&
    !requestedQaTaskIds?.includes(selectedTask.id) && !pendingQaHandoffs(bootstrap, selectedTask.id).length
    ? active.filter(member => member.role === "mentor") : [];

  const { followUp, notes } = workLogDraft;
  const updateFollowUp = (value?: WorkLogFollowUp) => setWorkLogDraft(current => ({ ...current, followUp: value }));
  const invalidFollowUp = followUp && (!canFollowUp || notes.trim().length < 2 ||
    (followUp.kind === "task" && (!canCreateTask || followUp.title.trim().length < 3)) ||
    (followUp.kind === "qa" && !mentors.some(member => member.id === followUp.mentorId)));
  const suggestion = /\b(help|blocked|stuck)\b/i.test(notes) ? "help"
    : mentors.length && /\b(qa|inspect|inspection|review)\b/i.test(notes) ? "qa"
    : canCreateTask && /\b(next|todo|follow[ -]?up)\b/i.test(notes) ? "task" : null;

  return (
    <ModalDialog label="Add work log" onClose={closeWorkLogModal}>
      <section
        className="modal-card modal-panel-surface"
      >
        <div className="panel-header compact-header">
          <h2 style={{ color: "var(--text-title)" }}>Add work log</h2>
          <button
            className="icon-button"
            onClick={closeWorkLogModal}
            type="button"
            style={{ color: "var(--text-copy)", background: "transparent" }}
          >
            Close
          </button>
        </div>
        <form
          className="modal-form work-log-form"
          onSubmit={handleWorkLogSubmit}
          style={{ color: "var(--text-copy)" }}
        >
          <ReportTaskField
            bootstrap={bootstrap}
            selectedTask={selectedTask}
            showSummary={false}
            taskId={workLogDraft.taskId}
            photoUrl={workLogDraft.photoUrl}
            onSelect={(task, photoUrl) => setWorkLogDraft((current) => ({
              ...current, taskId: task.id, photoUrl,
              followUp: task.id === current.taskId ? current.followUp : undefined,
            }))}
          />
          <div className="field modal-wide">
            <label htmlFor="work-log-minutes">Minutes</label>
            {workLogDraft.submissionId && !workLogDraft.hours && <small>Less than one minute recorded. Enter the actual duration (minimum one minute).</small>}
            <div className="work-log-duration">
              <input
                id="work-log-minutes"
                min="1"
                inputMode="numeric"
                onChange={(event) => setMinutes(event.currentTarget.value)}
                required
                type="number"
                value={minutes}
              />
              <div role="group" aria-label="Quick duration">
                {[5, 15, 30, 60].map((value) => (
                  <button key={value} type="button" className="secondary-action"
                    aria-pressed={minutes === String(value)}
                    onClick={() => setMinutes(String(value))}>{value}m</button>
                ))}
              </div>
            </div>
          </div>
          <label className="field modal-wide">
            <span>Notes</span>
            <textarea
              onChange={event => {
                const notes = event.currentTarget.value;
                setWorkLogDraft(current => ({ ...current, notes }));
              }}
              placeholder="What changed? What should the next person do?"
              rows={3}
              value={workLogDraft.notes}
            />
          </label>
          {(canFollowUp || followUp) && (
            <div className="field modal-wide">
              <label htmlFor="work-log-follow-up">Follow-up{project && ` · ${project.name}`}</label>
              <select id="work-log-follow-up" value={followUp?.kind ?? ""} disabled={isSavingWorkLog}
                onChange={event => {
                  switch (event.target.value) {
                    case "qa": return updateFollowUp({ kind: "qa", mentorId: mentors.find(member => member.id === selectedTask?.mentorId)?.id ?? "" });
                    case "help": return updateFollowUp({ kind: "help" });
                    case "task": return updateFollowUp({ kind: "task", title: draftTaskTitle(notes) });
                    default: return updateFollowUp();
                  }
                }}>
                <option value="">Log only</option>
                <option value="help" disabled={!canFollowUp}>Ask for help{suggestion === "help" && " (suggested)"}</option>
                {(mentors.length > 0 || followUp?.kind === "qa") && <option value="qa" disabled={!mentors.length}>Request QA{suggestion === "qa" && " (suggested)"}</option>}
                {(canCreateTask || followUp?.kind === "task") && <option value="task" disabled={!canCreateTask}>Create task{suggestion === "task" && " (suggested)"}</option>}
              </select>
              {followUp?.kind === "qa" && <label className="field">
                <span>QA mentor</span>
                <select disabled={isSavingWorkLog} required value={followUp.mentorId} onChange={event => updateFollowUp({ kind: "qa", mentorId: event.target.value })}>
                  <option value="">Choose a mentor</option>
                  {mentors.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                </select>
              </label>}
              {followUp?.kind === "task" && <label className="field">
                <span>New task title · Unassigned</span>
                <input disabled={isSavingWorkLog} required minLength={3} value={followUp.title} onChange={event => updateFollowUp({ kind: "task", title: event.target.value })} />
              </label>}
              {followUp?.kind === "help" && <small>Your note opens a help request. Work stays unblocked.</small>}
              {invalidFollowUp && <small role="alert">{notes.trim().length < 2 ? "Add a work note of at least two characters." : "Complete the follow-up or choose Log only."}</small>}
            </div>
          )}
          <details className="modal-wide work-log-details" open={detailsOpen}
            onToggle={event => setDetailsOpen(event.currentTarget.open)}
            onInvalidCapture={event => { event.currentTarget.open = true; }}>
            <summary>
              Participants · {needsParticipant ? (bootstrap.members.length ? "Choose at least one" : "No members available")
                : participants.map(name => name ?? "Unavailable member").join(", ")}
              {" · "}{workLogDraft.date || "Choose date"}
              {selectedTask && (workLogDraft.photoUrl ? " · Photo attached" : " · Photo")}
              {selectedTask?.summary && " · Task details"}
            </summary>
            <div className="work-log-options">
              <ReportParticipants members={bootstrap.members} task={selectedTask} value={workLogDraft.participantIds}
                onChange={participantIds => setWorkLogDraft(current => ({ ...current, participantIds }))} />
              <label className="field">
                <span>Date</span>
                <input required type="date" value={workLogDraft.date} onChange={event => {
                  const date = event.currentTarget.value;
                  setWorkLogDraft(current => ({ ...current, date }));
                }} />
              </label>
              {selectedTask && (
                <PhotoUploadField
                  key={selectedTask.id}
                  currentUrl={workLogDraft.photoUrl ?? ""}
                  label="Work log photo"
                  onChange={(photoUrl) => setWorkLogDraft((current) => ({ ...current, photoUrl }))}
                  onUpload={(file) => requestPhotoUpload(selectedTask.projectId, file)}
                />
              )}
              {selectedTask?.summary && <p>{selectedTask.summary}</p>}
            </div>
          </details>
          <WorkReportEditorActions
            disabled={isSavingWorkLog || !!invalidFollowUp || !selectedTask || needsParticipant}
            isSaving={isSavingWorkLog}
            onCancel={closeWorkLogModal}
            submitLabel={followUp ? submitLabels[followUp.kind] : "Add work log"}
          />
        </form>
      </section>
    </ModalDialog>
  );
}
