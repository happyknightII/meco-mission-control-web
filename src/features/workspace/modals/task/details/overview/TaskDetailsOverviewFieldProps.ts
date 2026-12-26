import type { TaskDetailsOverviewModel } from "./useTaskDetailsOverviewModel";

export interface TaskDetailsOverviewFieldProps {
  canInlineEdit: boolean;
  model: TaskDetailsOverviewModel;
  openTaskEditModal: () => void;
}
