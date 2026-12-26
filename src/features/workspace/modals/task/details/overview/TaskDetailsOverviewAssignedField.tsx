import { FilterDropdown } from "../../../../shared/filters/FilterDropdown";
import { IconPerson } from "@/components/shared/Icons";
import type { TaskDetailsOverviewFieldProps } from "./TaskDetailsOverviewFieldProps";
import { TaskDetailsAssignedList } from "./TaskDetailsAssignedList";

export function TaskDetailsOverviewAssignedField({
  canInlineEdit,
  model,
  openTaskEditModal,
}: TaskDetailsOverviewFieldProps) {
  const assignedContent = (
    <TaskDetailsAssignedList
      assigneeNames={model.assigneeNames}
      emptyLabel={canInlineEdit ? "Add teammates" : undefined}
    />
  );

  return (
    <div className="task-details-overview-assigned">
      <span style={{ color: "var(--text-title)" }}>Assigned</span>
      {canInlineEdit ? (
        <FilterDropdown
          portalMenu
          allLabel="Unassigned"
          ariaLabel="Set assigned members"
          buttonInlineEditField="assigned"
          className="task-queue-filter-menu-submenu task-details-assigned-list"
          buttonContent={assignedContent}
          icon={<IconPerson />}
          onChange={model.handleAssignedChange}
          options={model.assigneeOptions}
          value={model.selectedAssigneeIds}
        />
      ) : (
        <div className="task-details-assigned-list" onDoubleClick={openTaskEditModal}>
          {assignedContent}
        </div>
      )}
    </div>
  );
}
