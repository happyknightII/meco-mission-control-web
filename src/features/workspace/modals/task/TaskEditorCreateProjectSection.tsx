import { projectOptions } from "@/lib/projectScope";
import { applyTaskSelection } from "./applyTaskSelection";
import type { Dispatch, SetStateAction } from "react";

import { IconTasks } from "@/components/shared/Icons";
import type { BootstrapPayload } from "@/types/bootstrap";
import type { TaskPayload } from "@/types/payloads/task";

import { FilterDropdown } from "../../shared/filters/FilterDropdown";
import { changeTaskProject, getTaskProjectOptions } from "@/lib/appUtils/taskTargets/payloadDefaults";

interface TaskEditorCreateProjectSectionProps {
  creating: boolean;
  bootstrap: BootstrapPayload;
  setTaskDraft: Dispatch<SetStateAction<TaskPayload>>;
  taskDraft: TaskPayload;
}

export function TaskEditorCreateProjectSection({
  creating,
  bootstrap,
  setTaskDraft,
  taskDraft,
}: TaskEditorCreateProjectSectionProps) {
  const selectedProject = bootstrap.projects.find(({ id }) => id === taskDraft.projectId);
  const { workTypes } = getTaskProjectOptions(bootstrap, selectedProject);

  return (
    <div className="task-main-fields modal-wide">
      <label className="field task-detail-row task-detail-row-chip">
        <span style={{ color: "var(--text-title)" }}>Project</span>
        {creating ? <FilterDropdown
          portalMenu
          allLabel="Choose project"
          ariaLabel="Set project"
          buttonInlineEditField="project"
          className="task-queue-filter-menu-submenu"
          icon={<IconTasks />}
          showAllOption={false}
          singleSelect
          onChange={([id]) => {
            if (!id || id === taskDraft.projectId) return;
            if (taskDraft.photoUrl && !window.confirm("Remove the task photo and switch projects?")) return;
            applyTaskSelection(bootstrap, changeTaskProject(taskDraft, bootstrap, id), setTaskDraft);
          }}
          options={projectOptions(bootstrap)}
          value={taskDraft.projectId ? [taskDraft.projectId] : []}
        /> : <strong>{selectedProject?.name ?? taskDraft.projectId}</strong>}
      </label>
      <label className="field task-detail-row task-detail-row-chip">
        <span style={{ color: "var(--text-title)" }}>Work type</span>
        <select
          onChange={(event) => applyTaskSelection(bootstrap, { ...taskDraft, workTypeId: event.target.value }, setTaskDraft)}
          value={taskDraft.workTypeId}
        >
          {!workTypes.some(type => type.id === taskDraft.workTypeId) &&
            <option disabled value={taskDraft.workTypeId}>{bootstrap.workTypes.find(type => type.id === taskDraft.workTypeId)?.name ?? "Choose work type"}</option>}
          {workTypes.map((workType) => <option key={workType.id} value={workType.id}>{workType.name}</option>)}
        </select>
      </label>
    </div>
  );
}
