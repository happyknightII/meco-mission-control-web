import { FilterDropdown } from "../../../../shared/filters/FilterDropdown";
import { IconPerson } from "@/components/shared/Icons";
import type { TaskDetailsOverviewFieldProps } from "./TaskDetailsOverviewFieldProps";

type PersonFieldKind = "mentor" | "owner";

export function TaskDetailsOverviewPersonField({
  canInlineEdit,
  model,
  openTaskEditModal,
  kind,
}: TaskDetailsOverviewFieldProps & { kind: PersonFieldKind }) {
  const isMentor = kind === "mentor";
  const label = isMentor ? "Mentor" : "Owner";
  const options = isMentor ? model.editableMentorOptions : model.editableMemberOptions;
  const { id, name } = model[kind];
  const changeHandler = isMentor ? model.handleMentorChange : model.handleOwnerChange;
  return (
    <label className={`field task-details-overview-${kind}`}>
      <span style={{ color: "var(--text-title)" }}>{label}</span>
      {canInlineEdit ? (
        <FilterDropdown
          portalMenu
          allLabel="Unassigned"
          ariaLabel={isMentor ? "Set mentor" : "Set task owner"}
          buttonInlineEditField={kind}
          className="task-queue-filter-menu-submenu"
          icon={<IconPerson />}
          singleSelect
          onChange={changeHandler}
          options={options}
          value={id ? [id] : []}
        />
      ) : (
        <button
          aria-label={`Edit ${label.toLowerCase()}`}
          className="task-detail-copy task-detail-read-only-edit"
          onClick={openTaskEditModal}
          type="button"
        >
          {name}
        </button>
      )}
    </label>
  );
}
