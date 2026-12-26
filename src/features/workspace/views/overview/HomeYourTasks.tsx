import type { MeetingItem } from "../../../../../contracts/platform/meetingQueue";
import { formatDate } from "@/lib/appUtils/common";
import { TASK_PRIORITY_OPTIONS } from "@/features/workspace/shared/model/workspaceOptions";
import type { TaskRecord } from "@/types/recordsExecution";
import { HOME_TASK_STATUSES } from "./overviewViewModel";
import { parseHomeTaskDueDate } from "./homeYourTasksModel";

function TaskList({ tasks, label, emptyMessage, onOpenTask }: {
  tasks: readonly TaskRecord[];
  label: string;
  emptyMessage: string;
  onOpenTask: (id: string) => void;
}) {
  return !tasks.length ? <p className="home-chart-caption">{emptyMessage}</p>
    : <div className="home-your-tasks-scroll" role="region" aria-label={label} tabIndex={0}>
      <ul className="workspace-record-list">{tasks.map(task => <li key={task.id}>
        <button className="home-record-button home-your-task-button" type="button" onClick={() => onOpenTask(task.id)}>
          <strong>{task.title}</strong>
          <span className="home-your-task-meta">
            <span>{TASK_PRIORITY_OPTIONS.find(option => option.id === task.priority)?.name}
              {" · "}{HOME_TASK_STATUSES.find(status => status.id === task.status)?.label}</span>
            <span>{task.dueDate && parseHomeTaskDueDate(task.dueDate)
              ? <>Due <time dateTime={task.dueDate}>{formatDate(task.dueDate)}</time></> : "Due date unknown"}</span>
          </span>
        </button>
      </li>)}</ul>
    </div>;
}

const priorityAction = {
  blocked: "Blocked", critical: "Critical risk", high: "High risk", help: "Help requested",
  review: "QA review", resume: "Resume", start: "Start",
} satisfies Record<MeetingItem["reason"], string>;

type Priority = MeetingItem & ({ open: () => void } | { detail: string });

function MeetingPriorities({ items, onLogWork }: {
  items: Priority[];
  onLogWork: (id: string) => void;
}) {
  return <section aria-labelledby="home-priorities-title">
    <div className="workspace-section-heading">
      <h2 id="home-priorities-title">Meeting priorities</h2><span>{items.length}</span>
    </div>
    <ul className="workspace-record-list">
      {items.map(item => {
        const content = <>
          <strong>{item.title}</strong>
          <span className="home-your-task-meta" data-urgent={item.urgent}>{priorityAction[item.reason]}</span>
          {item.note && <span className="home-priority-note">{item.note}</span>}
        </>;
        const taskId = item.taskId;
        return <li className="home-priority-row" key={`${item.kind}:${item.id}`}>
          {"open" in item
            ? <button type="button" className="home-record-button home-your-task-button" onClick={item.open}>{content}</button>
            : <details><summary className="home-record-button home-your-task-button">{content}</summary>
              <p className="home-chart-caption">{item.detail}</p></details>}
          {taskId && <button type="button" className="secondary-action" aria-label={`Log work for ${item.title}`}
            onClick={() => onLogWork(taskId)}>Log work</button>}
        </li>;
      })}
    </ul>
  </section>;
}

export function HomeYourTasks({ priorities, tasks, unassignedTasks = [], signedInMemberId, onOpenTask, onLogWork }: {
  tasks: readonly TaskRecord[];
  priorities: Priority[];
  onLogWork: (id: string) => void;
  unassignedTasks?: readonly TaskRecord[];
  signedInMemberId: string | null;
  onOpenTask: (id: string) => void;
}) {
  const taskList = <TaskList tasks={tasks} label="Your unfinished tasks" emptyMessage="You have no unfinished tasks in this scope." onOpenTask={onOpenTask} />;
  const available = <TaskList tasks={unassignedTasks} label="Unassigned unfinished tasks" emptyMessage="No unassigned tasks in this scope." onOpenTask={onOpenTask} />;
  return <aside className="home-your-tasks" aria-labelledby="home-your-tasks-title">
    {priorities.length ? <>
      <MeetingPriorities items={priorities} onLogWork={onLogWork} />
      <details className="home-all-tasks">
        <summary id="home-your-tasks-title">Your tasks ({tasks.length})</summary>
        {taskList}
      </details>
    </> : <>
      <div className="workspace-section-heading">
        <h2 id="home-your-tasks-title">Your tasks</h2><span>{tasks.length}</span>
      </div>
      {signedInMemberId ? taskList : <p className="home-chart-caption">Sign in with a linked member account to see your tasks.</p>}
    </>}
    {signedInMemberId ? <details className="home-all-tasks">
      <summary>Unassigned tasks ({unassignedTasks.length})</summary>
      {available}
    </details> : <section className="home-unassigned-tasks" aria-labelledby="home-unassigned-tasks-title">
      <div className="workspace-section-heading">
        <h2 id="home-unassigned-tasks-title">Unassigned tasks</h2><span>{unassignedTasks.length}</span>
      </div>
      {available}
    </section>}
  </aside>;
}
