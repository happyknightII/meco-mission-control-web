import { FilterDropdown } from "../../../../shared/filters/FilterDropdown";
import { TaskPriorityBadge } from "@/features/workspace/views/taskQueue/taskQueueKanbanCardMeta";
import type { TaskPayload } from "@/types/payloads/task";
import type { TaskDetailsOverviewFieldProps } from "./TaskDetailsOverviewFieldProps";
import { getPriorityToneClassName } from "./taskDetailsOverviewTone";

export function TaskDetailsOverviewPriorityField({
  canInlineEdit,
  model,
  openTaskEditModal,
}: TaskDetailsOverviewFieldProps) {
  return (
    <label className="field task-detail-row task-detail-row-chip task-details-overview-priority">
      <span style={{ color: "var(--text-title)" }}>Priority</span>
      {canInlineEdit ? (
        <FilterDropdown
          portalMenu
          allLabel="Priority"
          ariaLabel="Set task priority"
          buttonInlineEditField="priority"
          className="task-queue-filter-menu-submenu"
          icon={<TaskPriorityBadge priority={model.priorityText} />}
          getOptionToneClassName={(option) => getPriorityToneClassName(option.id)}
          getSelectedToneClassName={(selection) =>
            selection[0] ? getPriorityToneClassName(selection[0]) : undefined
          }
          singleSelect
          onChange={(selection) => {
            const nextPriority = selection[0];
            if (!nextPriority) {
              return;
            }
            model.setPriority(nextPriority as TaskPayload["priority"]);
          }}
          options={model.taskPriorityOptions}
          value={model.priorityText ? [model.priorityText] : []}
        />
      ) : (
        <span
          className={model.priorityPillClassName}
          onDoubleClick={openTaskEditModal}
          style={{ gap: "0.32rem" }}
        >
          <span aria-hidden="true">
            <TaskPriorityBadge priority={model.priorityText} />
          </span>
          <span>{model.priorityText}</span>
        </span>
      )}
    </label>
  );
}
