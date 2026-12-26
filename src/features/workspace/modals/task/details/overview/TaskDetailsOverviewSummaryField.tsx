import type { TaskDetailsOverviewFieldProps } from "./TaskDetailsOverviewFieldProps";

interface TaskDetailsOverviewSummaryFieldProps extends TaskDetailsOverviewFieldProps {
  activeSummary: string;
}

export function TaskDetailsOverviewSummaryField({
  activeSummary,
  canInlineEdit,
  model,
  openTaskEditModal,
}: TaskDetailsOverviewSummaryFieldProps) {
  return (
    <label className="field task-detail-row modal-wide">
      <span style={{ color: "var(--text-title)" }}>Summary</span>
      {canInlineEdit ? (
        <textarea
          rows={2}
          placeholder="Optional summary"
          className="task-detail-inline-edit-textarea"
          onChange={(milestone) => model.setSummary(milestone.target.value)}
          value={model.taskSummary}
        />
      ) : (
        <p className="task-detail-copy" onDoubleClick={openTaskEditModal}>
          {activeSummary || "No summary provided."}
        </p>
      )}
    </label>
  );
}
