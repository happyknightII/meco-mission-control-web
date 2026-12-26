import type { MeetingItem } from "../../../../../contracts/platform/meetingQueue";
import { formatDate } from "@/lib/appUtils/common";
import { TASK_PRIORITY_OPTIONS } from "@/features/workspace/shared/model/workspaceOptions";
import type { TaskRecord } from "@/types/recordsExecution";
import { HOME_TASK_STATUSES } from "./overviewViewModel";
import { parseHomeTaskDueDate } from "./homeYourTasksModel";

function TaskList({ tasks, label, onOpenTask }: {
  tasks: readonly TaskRecord[];
  label: string;
  onOpenTask: (id: string) => void;
}) {
  return <div className="home-your-tasks-scroll" role="region" aria-label={label} tabIndex={0}>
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
  const groups = new Map<Priority["reason"], Priority[]>();
  for (const item of items) {
    const group = groups.get(item.reason);
    if (group) group.push(item);
    else groups.set(item.reason, [item]);
  }
  return <section aria-label="Meeting priorities">
    {Array.from(groups, ([reason, rows]) => <section key={reason}>
      <div className="workspace-section-heading">
        <h2 data-urgent={rows[0].urgent}>{priorityAction[reason]} ({rows.length})</h2>
      </div>
      <ul className="workspace-record-list">
        {rows.map(item => {
          const content = <>
            <strong>{item.title}</strong>
            {item.note && <span className="home-priority-note">{item.note}</span>}
          </>;
          const taskId = item.taskId;
          return <li className="home-priority-row" key={`${item.kind}:${item.id}`}>
            {"open" in item
              ? <button type="button" className="home-record-button home-your-task-button" onClick={item.open}>{content}</button>
              : <details><summary className="home-record-button home-your-task-button">{content}</summary>
                <p className="home-chart-caption">{item.detail}</p></details>}
            {taskId && <button type="button" className="home-record-button home-log-work" aria-label={`Log work for ${item.title}`}
              onClick={() => onLogWork(taskId)}>Log work</button>}
          </li>;
        })}
      </ul>
    </section>)}
  </section>;
}

export function HomeYourTasks({ priorities, tasks, unassignedTasks = [], searching, onOpenTask, onLogWork }: {
  tasks: readonly TaskRecord[];
  priorities: Priority[];
  onLogWork: (id: string) => void;
  unassignedTasks?: readonly TaskRecord[];
  searching: boolean;
  onOpenTask: (id: string) => void;
}) {
  return <section className="home-your-tasks" aria-label="Work">
    <MeetingPriorities items={priorities} onLogWork={onLogWork} />
    {!priorities.length && !tasks.length && <p className="home-chart-caption">
      {searching ? "No matching tasks or priorities." : "No work needs your attention right now."}
    </p>}
    {tasks.length > 0 && <details className="home-all-tasks" open={searching || !priorities.length}>
      <summary>{searching ? "Matching tasks" : "Your tasks"} ({tasks.length})</summary>
      <TaskList tasks={tasks} label={searching ? "Matching tasks" : "Your unfinished tasks"} onOpenTask={onOpenTask} />
    </details>}
    {unassignedTasks.length > 0 && <details className="home-all-tasks" open={searching}>
      <summary>Unassigned tasks ({unassignedTasks.length})</summary>
      <TaskList tasks={unassignedTasks} label="Unassigned unfinished tasks" onOpenTask={onOpenTask} />
    </details>}
  </section>;
}
