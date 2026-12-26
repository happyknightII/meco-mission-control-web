import { localTodayDate, parseLocalDate } from "@/lib/dateUtils";
import { taskWorkHistory } from "../../shared/task/handoff";
import { ReportParticipants, ReportTaskField } from "./ReportTaskField";
import { ModalDialog } from "@/components/ModalDialog";
import { useMemo, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import type { BootstrapPayload } from "@/types/bootstrap";
import type { QaReportPayload } from "@/types/payloads";
import { PhotoUploadField } from "@/features/workspace/shared/media/PhotoUploadField";
import "./qaReportEditor.css";

const results = [
  ["pass", "Pass"],
  ["minor-fix", "Minor fix"],
  ["iteration-worthy", "Iteration worthy"],
] as const;

interface QaReportEditorModalProps {
  bootstrap: BootstrapPayload;
  closeQaReportModal: () => void;
  handleQaReportSubmit: (milestone: FormEvent<HTMLFormElement>, status: QaReportPayload["status"]) => void | Promise<void>;
  canReviewQa?: boolean;
  isSavingQaReport: boolean;
  requestPhotoUpload: (projectId: string, file: File) => Promise<string>;
  qaReportDraft: QaReportPayload;
  setQaReportDraft: Dispatch<SetStateAction<QaReportPayload>>;
}

export function QaReportEditorModal({
  bootstrap,
  closeQaReportModal: onClose,
  handleQaReportSubmit,
  isSavingQaReport,
  canReviewQa = false,
  requestPhotoUpload,
  qaReportDraft,
  setQaReportDraft,
}: QaReportEditorModalProps) {
  const [resultChosen, setResultChosen] = useState(false);
  const initialDraft = useRef(JSON.stringify(qaReportDraft));
  const closeQaReportModal = () => {
    if (JSON.stringify(qaReportDraft) !== initialDraft.current && !window.confirm("Discard unsaved changes?")) return;
    onClose();
  };
  const taskRef = qaReportDraft.targetRefs.find((ref) => ref.kind === "task");
  const selectedTask = bootstrap.tasks.find((task) => task.id === taskRef?.id);
  const history = useMemo(() => selectedTask && taskWorkHistory(bootstrap, selectedTask.id), [bootstrap, selectedTask]);
  const workPhoto = history?.photo;
  const source = qaReportDraft.photoUrl && history?.recorded.find(log => log.photoUrl === qaReportDraft.photoUrl);
  const participants = bootstrap.members.filter(member => qaReportDraft.participantIds.includes(member.id));
  const [detailsOpen, setDetailsOpen] = useState(!participants.length);
  const observed = qaReportDraft.createdAt ? localTodayDate(new Date(qaReportDraft.createdAt)) : "";
  const disableSave = isSavingQaReport || !selectedTask || !participants.length || !resultChosen;

  return (
    <ModalDialog label="Add QA report" onClose={closeQaReportModal}>
      <section className="modal-card modal-panel-surface">
        <div className="panel-header compact-header">
          <h2>Add QA report</h2>
          <button
            aria-label="Close QA report modal"
            className="icon-button"
            onClick={closeQaReportModal}
            type="button"
          >
            {"\u00D7"}
          </button>
        </div>
        <form
          className="modal-form qa-report-form"
          onSubmit={(event) => {
            const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
            const status = submitter?.value === "draft" || submitter?.value === "reviewed" ? submitter.value : "submitted";
            handleQaReportSubmit(event, status);
          }}
          style={{ color: "var(--text-copy)" }}
        >
          <ReportTaskField
            bootstrap={bootstrap}
            selectedTask={selectedTask}
            taskId={taskRef?.id}
            photoUrl={qaReportDraft.photoUrl}
            onSelect={(task, photoUrl) => {
              if (task.id !== selectedTask?.id) setResultChosen(false);
              setQaReportDraft(current => ({
                ...current, targetRefs: [{ kind: "task", id: task.id }], projectId: task.projectId, photoUrl,
              }));
            }}
          />
          <fieldset className="qa-result modal-wide" disabled={isSavingQaReport}>
            <legend>Result</legend>
            {results.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="qa-result" required value={value}
                  checked={resultChosen && qaReportDraft.result === value}
                  onChange={() => {
                    setResultChosen(true);
                    setQaReportDraft(current => ({ ...current, result: value }));
                  }} />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="field modal-wide">
            <span>Notes</span>
            <textarea
              onChange={(milestone) =>
                setQaReportDraft((current) => ({
                  ...current,
                  notes: milestone.target.value,
                }))
              }
              placeholder="QA observations and follow-up."
              rows={3}
              value={qaReportDraft.notes}
            />
          </label>
          <details className="modal-wide" open={detailsOpen} onToggle={event => setDetailsOpen(event.currentTarget.open)}
            onInvalidCapture={event => { event.currentTarget.open = true; }}>
            <summary>
              Participants · {participants.map(member => member.name).join(", ") ||
                (bootstrap.members.length ? "Choose at least one" : "No members available")}
              {" · "}{observed || "Observed date"}
              {selectedTask && (qaReportDraft.photoUrl ? " · Media attached" : workPhoto?.photoUrl ? " · Work photo available" : " · Media")}
              {selectedTask?.summary && " · Task details"}
            </summary>
            <div className="qa-options">
              <ReportParticipants members={bootstrap.members} task={selectedTask} value={qaReportDraft.participantIds}
                onChange={participantIds => setQaReportDraft(current => ({ ...current, participantIds }))} />
              <label className="field">
                <span>Observed date</span>
                <input type="date" value={observed} onChange={event => {
                  const date = parseLocalDate(event.currentTarget.value);
                  if (date) setQaReportDraft(current => ({ ...current, createdAt: date.toISOString() }));
                }} />
              </label>
              {selectedTask && (
                <PhotoUploadField
                  key={selectedTask.id}
                  accept="image/*,video/*"
                  currentUrl={qaReportDraft.photoUrl ?? ""}
                  label={source ? `QA report media · Work photo from ${source.date}` : "QA report media"}
                  emptyAction={workPhoto?.photoUrl && (
                    <button type="button" className="secondary-action" disabled={isSavingQaReport}
                      onClick={() => setQaReportDraft(current => ({ ...current, photoUrl: workPhoto.photoUrl }))}>
                      Use work photo · {workPhoto.date}
                    </button>
                  )}
                  onChange={(photoUrl) => setQaReportDraft((current) => ({ ...current, photoUrl }))}
                  onUpload={(file) => requestPhotoUpload(selectedTask.projectId, file)}
                />
              )}
              {selectedTask?.summary && <p>{selectedTask.summary}</p>}
            </div>
          </details>
          {!canReviewQa && <small className="modal-wide">Submit this report for review by a mentor or admin.</small>}
          <div className="modal-actions modal-wide">
            <button className="secondary-action" onClick={closeQaReportModal} type="button">Cancel</button>
            <button className="secondary-action" disabled={disableSave} type="submit" value="draft">{isSavingQaReport ? "Saving…" : "Save draft"}</button>
            <button className="primary-action" disabled={disableSave} type="submit" value="submitted">{isSavingQaReport ? "Saving…" : "Submit for review"}</button>
            {canReviewQa ? <button className="primary-action" disabled={disableSave} type="submit" value="reviewed">{isSavingQaReport ? "Saving…" : "Review and approve"}</button> : null}
          </div>
        </form>
      </section>
    </ModalDialog>
  );
}
