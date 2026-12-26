import { FilterDropdown } from "../../../../shared/filters/FilterDropdown";
import { getStableToneClassName } from "./taskDetailsOverviewTone";
import { IconManufacturing, IconTasks } from "@/components/shared/Icons";
import type { TaskDetailsOverviewFieldProps } from "./TaskDetailsOverviewFieldProps";

export function TaskDetailsOverviewTargetField({
  canInlineEdit,
  model,
  openTaskEditModal,
}: TaskDetailsOverviewFieldProps) {
  return (
    <label
      className={`field task-detail-row task-detail-row-chip task-details-overview-subsystem ${
        canInlineEdit ? "task-details-inline-edit-left" : ""
      }`}
    >
      <span style={{ color: "var(--text-title)" }}>{model.targetLabel}</span>
      {canInlineEdit ? (
        <FilterDropdown
          portalMenu
          allLabel={model.emptyTarget}
          ariaLabel={`Set ${model.targetLabel.toLowerCase()}`}
          buttonInlineEditField="target"
          className="task-queue-filter-menu-submenu"
          icon={model.isRobot ? <IconManufacturing /> : <IconTasks />}
          getOptionToneClassName={({ id }) => getStableToneClassName(id)}
          getSelectedToneClassName={selection => selection.length ? getStableToneClassName(selection[0]) : undefined}
          onChange={model.handleTargetChange}
          options={model.targetOptions}
          value={model.targetIds}
        />
      ) : (
        <p className="task-detail-copy" onDoubleClick={openTaskEditModal}>
          <span className={model.targetPillClassName} style={model.targetPillStyle}>
            {model.targetText}
          </span>
        </p>
      )}
    </label>
  );
}
