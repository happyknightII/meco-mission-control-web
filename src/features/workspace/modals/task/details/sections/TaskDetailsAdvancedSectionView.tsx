import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { EditableHoverIndicator } from "../../../../shared/table/workspaceTableChrome";
import { FilterDropdown } from "../../../../shared/filters/FilterDropdown";
import { IconPlus } from "@/components/shared/Icons";
import type { TaskDetailsSectionProps } from "../../taskModalTypes";
import { TaskDetailReveal } from "../TaskDetailReveal";
import { TaskDetailsLinkedEntitySection } from "./TaskDetailsLinkedEntitySection";
import { TaskManufacturingDetailsFields } from "./TaskManufacturingDetailsFields";
import { useTaskDetailsAdvancedSectionModel } from "./useTaskDetailsAdvancedSectionModel";

interface TaskDetailsAdvancedSectionViewProps extends TaskDetailsSectionProps {
  advancedSectionOpen: boolean;
  setAdvancedSectionOpen: Dispatch<SetStateAction<boolean>>;
}

export function TaskDetailsAdvancedSectionView(props: TaskDetailsAdvancedSectionViewProps) {
  const {
    activeTask,
    bootstrap,
    advancedSectionOpen,
    canInlineEdit,
    editingField,
    openTaskEditModal,
    setAdvancedSectionOpen,
    setEditingField,
    setTaskDraft,
    taskDraft,
  } = props;
  const model = useTaskDetailsAdvancedSectionModel({
    activeTask,
    bootstrap,
    setEditingField,
    setTaskDraft,
    taskDraft,
  });
  const editableTask = model.editableTask;
  const showRobotTargets = bootstrap.projects.some(project => project.id === editableTask.projectId && project.projectType === "robot") ||
    editableTask.mechanismIds.length > 0 || editableTask.partInstanceIds.length > 0;
  const [mechanismAddMenuKey, setMechanismAddMenuKey] = useState(0);
  const [partAddMenuKey, setPartAddMenuKey] = useState(0);
  const [linkedDetailsOpen, setLinkedDetailsOpen] = useState(true);
  const mechanismAddOptions = model.projectMechanisms
    .filter((mechanism) => !editableTask.mechanismIds.includes(mechanism.id))
    .map((mechanism) => ({
      id: mechanism.id,
      name: `${mechanism.name} (${mechanism.iteration})`,
    }));
  const partAddOptions = model.projectPartInstances
    .filter((partInstance) => !editableTask.partInstanceIds.includes(partInstance.id))
    .map((partInstance) => ({
      id: partInstance.id,
      name: model.getPartInstanceLabel(partInstance),
    }));
  const renderAddControl = (
    label: "mechanism" | "part",
    field: "mechanism-add" | "parts-add",
    menuKey: number,
    setMenuKey: Dispatch<SetStateAction<number>>,
    options: typeof mechanismAddOptions,
    onAdd: (id: string) => void,
  ) => options.length ? (
    <FilterDropdown
      key={menuKey}
      allLabel={`Add ${label}`}
      ariaLabel={`Add ${label}`}
      buttonInlineEditField={field}
      className="task-details-section-add-menu task-details-dependency-kind-menu"
      icon={<IconPlus />}
      menuClassName="task-details-dependency-menu-popup"
      onChange={(selection) => {
        const id = selection[0];
        if (id) {
          onAdd(id);
          setMenuKey((current) => current + 1);
        }
      }}
      options={options}
      portalMenu
      portalMenuPlacement="below"
      showAllOption={false}
      singleSelect
      value={[]}
    />
  ) : null;

  useEffect(() => {
    setLinkedDetailsOpen(true);
  }, [activeTask.id]);

  return (
    <details
      className="task-details-section-collapse modal-wide"
      open={advancedSectionOpen}
      onInvalidCapture={event => { event.currentTarget.open = true; }}
      onToggle={(milestone) => setAdvancedSectionOpen(milestone.currentTarget.open)}
    >
      <summary className="task-details-section-title task-details-section-summary">
        <span>{canInlineEdit ? (showRobotTargets ? "Start date, mechanisms and parts" : "Start date") : "Advanced"}</span>
      </summary>
      <div className="task-details-section-grid">
        {!canInlineEdit && <div className="field task-detail-row">
          <span>Discipline</span>
          <p className="task-detail-copy" onDoubleClick={openTaskEditModal}>
            <span className={model.disciplinePillClassName} style={model.disciplinePillStyle}>
              {model.disciplineText}
            </span>
          </p>
        </div>}
        {!canInlineEdit && <TaskManufacturingDetailsFields activeTask={activeTask} bootstrap={bootstrap} canEdit={false} />}
        <label className={`field task-detail-row ${canInlineEdit ? "task-details-inline-edit-left" : ""}`}>
          <span style={{ color: "var(--text-title)" }}>Start date</span>
          {canInlineEdit ? (
            editingField === "startDate" ? (
              <input
                aria-label="Start date"
                autoFocus
                className="task-detail-inline-edit-input task-detail-inline-edit-input-date"
                data-inline-edit-field="startDate"
                onBlur={() => setEditingField(null)}
                onChange={model.handleStartDateChange}
                type="date"
                value={editableTask.startDate ?? ""}
              />
            ) : (
              <span className="task-detail-inline-edit-shell task-detail-inline-edit-shell-inline task-detail-inline-edit-shell-inline-left">
                <button
                  className="task-detail-inline-edit-trigger task-detail-inline-edit-trigger-inline"
                  data-inline-edit-field="startDate"
                  onClick={() => setEditingField("startDate")}
                  type="button"
                >
                  <span className="pill status-pill status-pill-neutral">
                    {editableTask.startDate ? new Date(`${editableTask.startDate}T00:00:00`).toLocaleDateString() : "Start date unknown"}
                  </span>
                </button>
                <EditableHoverIndicator className="editable-hover-indicator-inline task-detail-inline-edit-indicator" />
              </span>
            )
          ) : (
            <p className="task-detail-copy" onDoubleClick={openTaskEditModal}>
              <span className="pill status-pill status-pill-neutral">
                {editableTask.startDate ? new Date(`${editableTask.startDate}T00:00:00`).toLocaleDateString() : "Start date unknown"}
              </span>
            </p>
          )}
        </label>
        {showRobotTargets && <>
          <TaskDetailsLinkedEntitySection
            addControl={renderAddControl(
              "mechanism",
              "mechanism-add",
              mechanismAddMenuKey,
              setMechanismAddMenuKey,
              mechanismAddOptions,
              model.mechanisms.add,
            )}
            canInlineEdit={canInlineEdit}
            emptyText="No mechanism linked"
            onDoubleClick={openTaskEditModal}
            onRemove={model.mechanisms.remove}
            onToggle={setLinkedDetailsOpen}
            open={linkedDetailsOpen}
            readOnlyContent={
              <div className="task-details-mechanism-list">
                {model.mechanismRows.map(({ id, label }) => (
                  <div className="task-details-mechanism-item" key={id}>
                    <TaskDetailReveal className="task-detail-ellipsis-reveal" text={label} />
                  </div>
                ))}
              </div>
            }
            removeEntityLabel="mechanism"
            rowButtonClassName="task-details-mechanism-row-button"
            rows={model.mechanismRows}
            title={canInlineEdit ? "Mechanism" : "Mechanisms"}
          />
          <TaskDetailsLinkedEntitySection
            addControl={renderAddControl(
              "part",
              "parts-add",
              partAddMenuKey,
              setPartAddMenuKey,
              partAddOptions,
              model.parts.add,
            )}
            canInlineEdit={canInlineEdit}
            emptyText="No part linked"
            onDoubleClick={openTaskEditModal}
            onRemove={model.parts.remove}
            onToggle={setLinkedDetailsOpen}
            open={linkedDetailsOpen}
            readOnlyContent={
              <p className="task-detail-copy">
                <TaskDetailReveal className="task-detail-ellipsis-reveal" text={model.partRows.map(row => row.label).join(", ") || "No part linked"} />
              </p>
            }
            removeEntityLabel="part"
            rowButtonClassName="task-details-parts-row-button"
            rows={model.partRows}
            title="Parts"
          />
        </>}
      </div>
    </details>
  );
}
