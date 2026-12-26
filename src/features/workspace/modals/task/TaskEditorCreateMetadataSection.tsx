import { FormDetails } from "@/features/workspace/shared/FormDetails";
import { getTaskProjectOptions } from "@/lib/appUtils/taskTargets/payloadDefaults";
import type { BootstrapPayload } from "@/types/bootstrap";
import type { Dispatch, SetStateAction } from "react";

import { TASK_STATUS_OPTIONS } from "@/features/workspace/shared/model/workspaceOptions";
import type { TaskPayload } from "@/types/payloads/task";

interface TaskEditorCreateMetadataSectionProps {
  bootstrap: BootstrapPayload;
  setTaskDraft: Dispatch<SetStateAction<TaskPayload>>;
  taskDraft: TaskPayload;
}

export function TaskEditorCreateMetadataSection({
  bootstrap,
  setTaskDraft,
  taskDraft,
}: TaskEditorCreateMetadataSectionProps) {
  const { groups } = getTaskProjectOptions(bootstrap, bootstrap.projects.find(row => row.id === taskDraft.projectId));
  return (
    <FormDetails summary="Group, status, estimate and documentation">
      <label className="field task-detail-row task-detail-row-chip">
        <span>Responsible group</span>
        <select
          onChange={(event) => setTaskDraft((current) => ({ ...current, responsibleGroupId: event.target.value || null }))}
          value={taskDraft.responsibleGroupId ?? ""}
        >
          <option value="">Unassigned group</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Status</span>
        <select
          onChange={(milestone) =>
            setTaskDraft((current) => ({
              ...current,
              status: milestone.target.value as TaskPayload["status"],
            }))
          }
          value={taskDraft.status}
        >
          {TASK_STATUS_OPTIONS.filter(option => option.id !== "complete").map(option => (
            <option key={option.id} value={option.id}>{option.name}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Estimated hours</span>
        <input
          min="0"
          step="any"
          onChange={(milestone) =>
            setTaskDraft((current) => ({
              ...current,
              estimatedHours: Number(milestone.target.value),
            }))
          }
          type="number"
          value={taskDraft.estimatedHours}
        />
      </label>
      <div className="checkbox-row modal-wide">
        <label className="checkbox-field">
          <input
            checked={taskDraft.requiresDocumentation}
            onChange={(milestone) =>
              setTaskDraft((current) => ({
                ...current,
                requiresDocumentation: milestone.target.checked,
              }))
            }
            type="checkbox"
          />
          <span>Requires documentation</span>
        </label>
      </div>
    </FormDetails>
  );
}
