import { mentionedTask, noteMinutes, suggestedAction } from "../../../../../contracts/platform/workNote";
import "./workLogEditor.css";
import { noteDraft, type NoteDraft } from "./noteDraft";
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

const actions = { qa: "Request QA", parts: "Flag missing parts", both: "Request QA and flag parts",
  help: "Ask for help", task: "Create task" } as const;

interface WorkLogEditorModalProps {
  onDraftNote?: (draft: NoteDraft) => void;
  canDraftTask?: boolean;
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
  onDraftNote,
  canDraftTask,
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
  const [editing, setEditing] = useState(false);
  const manualMinutes = useRef(!!workLogDraft.submissionId || workLogDraft.hours > 0);
  const minutes = workLogDraft.hours ? String(Math.round(workLogDraft.hours * 60)) : "";
  function setMinutes(value: string) {
    setEditing(true);
    manualMinutes.current = true;
    if (Number.isSafeInteger(Number(value))) setWorkLogDraft((current) => ({ ...current, hours: Number(value) / 60 }));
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
  const canSwitch = onDraftNote && !workLogDraft.taskId && !manualMinutes.current &&
    JSON.stringify({ ...workLogDraft, notes: "" }) === initialDraft.current;
  const draft = canSwitch && noteDraft(notes, !!canDraftTask);
  const match = !workLogDraft.taskId && notes.trim() && mentionedTask(notes, bootstrap.tasks);
  const suggestion = canFollowUp && suggestedAction(notes, !!mentors.length, canCreateTask);
  const selected = followUp?.kind === "qa" && followUp.parts ? "both" : followUp?.kind;
  const choices = (Object.keys(actions) as (keyof typeof actions)[]).filter(key =>
    key === "qa" || key === "both" ? mentors.length : key !== "task" || canCreateTask);
  function choose(action: string) {
    if (action === "qa" || action === "both") {
      const mentor = mentors.find(member => member.id === selectedTask?.mentorId) ?? (mentors.length === 1 ? mentors[0] : null);
      const mentorId = followUp?.kind === "qa" ? followUp.mentorId : mentor?.id ?? "";
      updateFollowUp({ kind: "qa", mentorId, ...(action === "both" && { parts: true as const }) });
    } else if (action === "task") updateFollowUp({ kind: "task", title: draftTaskTitle(notes) });
    else if (action === "help" || action === "parts") updateFollowUp({ kind: action });
    else updateFollowUp();
  }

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
          <label className="field modal-wide">
            <span>What changed?</span>
            <textarea
              onChange={event => {
                const notes = event.currentTarget.value;
                const inferred = manualMinutes.current ? null : Number(noteMinutes(notes)) / 60;
                setWorkLogDraft(current => ({ ...current, notes, hours: inferred ?? current.hours }));
              }}
              placeholder={canSwitch ? "15 min, fitted the intake. Or try “Buy 4 bearings”." : "15 min, fitted the intake. Waiting on bearings."}
              rows={3}
              value={workLogDraft.notes}
            />
          </label>
          {draft && onDraftNote && <button type="button" className="secondary-action modal-wide" disabled={isSavingWorkLog}
            onClick={() => onDraftNote(draft)}>
            Review {draft.kind}{draft.kind === "purchase" && draft.quantity ? " · Qty " + draft.quantity : ""}
          </button>}
          {match && <button type="button" className="secondary-action modal-wide" disabled={isSavingWorkLog}
            onClick={() => setWorkLogDraft(current => ({ ...current, taskId: match.id }))}>
            Use task · {match.title}
          </button>}
          {selectedTask && minutes && !editing ?
            <button type="button" className="secondary-action modal-wide work-log-context" onClick={() => setEditing(true)}>
              <span>{selectedTask.title} · {minutes} min</span> Edit
            </button> : <>
            <ReportTaskField
              bootstrap={bootstrap}
              selectedTask={selectedTask}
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
                  id="work-log-minutes" placeholder="Min"
                  min="1"
                  inputMode="numeric"
                  onChange={(event) => setMinutes(event.currentTarget.value)}
                  required
                  type="number"
                  value={minutes}
                />
                <div role="group" aria-label="Quick duration">
                  {[5, 10, 15, 30, 60].map((value) => (
                    <button key={value} type="button" className="secondary-action"
                      aria-pressed={minutes === String(value)}
                      onClick={() => setMinutes(String(value))}>{value}m</button>
                  ))}
                </div>
              </div>
            </div>
          </>}
          {(canFollowUp || followUp) && (
            <div className="field modal-wide">
              {suggestion && !followUp && <button type="button" className="secondary-action"
                disabled={isSavingWorkLog} onClick={() => choose(suggestion)}>
                Suggested · {actions[suggestion]}
              </button>}
              <select aria-label="Follow-up" value={selected ?? ""} disabled={isSavingWorkLog}
                onChange={event => choose(event.target.value)}>
                <option value="">Log only</option>
                {choices.map(key => <option key={key} value={key}>{actions[key]}</option>)}
                {selected && !choices.includes(selected) && <option value={selected} disabled>{actions[selected]} unavailable</option>}
              </select>
              {(selected === "parts" || selected === "both") && <small>Flags missing parts for the team. No order will be placed.</small>}
              {followUp?.kind === "qa" && <label className="field">
                <span>QA mentor</span>
                <select disabled={isSavingWorkLog} required value={followUp.mentorId} onChange={event => updateFollowUp({ ...followUp, mentorId: event.target.value })}>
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
              {needsParticipant ? (bootstrap.members.length ? "Choose at least one" : "No members available")
                : participants.map(name => name ?? "Unavailable member").join(", ")}
              {" · "}{workLogDraft.date || "Choose date"}
              {workLogDraft.photoUrl ? " · Photo attached" : " · More"}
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
            disabled={isSavingWorkLog || !minutes || !!invalidFollowUp || !selectedTask || needsParticipant}
            isSaving={isSavingWorkLog}
            onCancel={closeWorkLogModal}
            submitLabel={selected === "both" ? "Log + QA + parts" : selected ? "Log · " + actions[selected] : "Add work log"}
          />
        </form>
      </section>
    </ModalDialog>
  );
}
