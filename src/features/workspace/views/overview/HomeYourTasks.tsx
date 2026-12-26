import { useEffect, useState, type ReactNode } from "react";
import { Timer } from "lucide-react";
import { readTimer, startTimer, watchTimer } from "@/lib/workTimer";
import type { ProjectRecord } from "@/types/recordsOrganization";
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

type Priority = MeetingItem & ({ open: () => void; review?: () => void } | { detail: string });

type Actions = (id: string, title: string, canTime: boolean) => ReactNode;

function useWorkActions(key: string | null, onLog: (id: string) => void): Actions {
  const [clock, setClock] = useState<{ key: string; timer: ReturnType<typeof readTimer> }>();
  useEffect(() => {
    if (!key) return;
    const refresh = () => {
      try { setClock({ key, timer: readTimer(key) }); }
      catch { setClock(undefined); }
    };
    refresh();
    return watchTimer(key, refresh);
  }, [key]);
  const timer = clock?.key === key ? clock.timer : undefined;
  return (id, title, canTime) => {
    const action = timer?.taskId !== id ? "Log work" : timer.minutes === undefined ? "Stop & review" : "Review time";
    return <div className="home-work-actions">
      {key && canTime && timer === null && <button type="button" className="home-record-button home-start-timer"
        title="Start timer" aria-label={`Start timer for ${title}`} onClick={() => {
          try { startTimer(key, id); } catch { setClock(undefined); }
        }}><Timer size={16} aria-hidden /></button>}
      <button type="button" className="home-record-button home-log-work" aria-label={action + " for " + title}
        onClick={() => onLog(id)}>{action}</button>
    </div>;
  };
}

function MeetingPriorities({ items, actions }: {
  items: Priority[];
  actions: Actions;
}) {
  const groups = new Map<Priority["reason"], Priority[]>();
  for (const item of items) {
    const group = groups.get(item.reason);
    if (group) group.push(item);
    else groups.set(item.reason, [item]);
  }
  const renderRow = (item: Priority) => {
    const content = <>
      <strong>{item.title}</strong>
      {item.note && <span className="home-priority-note">{item.note}</span>}
    </>;
    const taskId = item.taskId;
    const review = "open" in item && item.review;
    return <li className="home-priority-row" key={`${item.kind}:${item.id}`}>
      {"open" in item
        ? <button type="button" className="home-record-button home-your-task-button" onClick={item.open}>{content}</button>
        : <details><summary className="home-record-button home-your-task-button">{content}</summary>
          <p className="home-chart-caption">{item.detail}</p></details>}
      {review ? <button type="button" className="home-record-button home-log-work" onClick={review}
        aria-label={`Review QA for ${item.title}`}>Review QA</button> : taskId && actions(taskId, item.title, item.reason === "start" || item.reason === "resume")}
    </li>;
  };
  return <section aria-label="Meeting priorities">
    {Array.from(groups, ([reason, rows]) => <section key={reason}>
      <div className="workspace-section-heading">
        <h2 data-urgent={rows[0].urgent}>{priorityAction[reason]} ({rows.length})</h2>
      </div>
      <ul className="workspace-record-list">
        {(reason === "review" ? rows.slice(0, 3) : rows).map(renderRow)}
      </ul>
      {reason === "review" && rows.length > 3 && <details className="home-all-tasks">
        <summary>More QA reviews ({rows.length - 3})</summary>
        <ul className="workspace-record-list">{rows.slice(3).map(renderRow)}</ul>
      </details>}
    </section>)}
  </section>;
}

export function HomeYourTasks({ priorities, tasks, unassignedTasks = [], suggestions, projects,
  timerKey, searching, showEmpty, onOpenTask, onLogWork }: {
  suggestions: readonly TaskRecord[];
  projects: ReadonlyMap<string, ProjectRecord>;
  timerKey: string | null;
  showEmpty: boolean;
  tasks: readonly TaskRecord[];
  priorities: Priority[];
  onLogWork: (id: string) => void;
  unassignedTasks?: readonly TaskRecord[];
  searching: boolean;
  onOpenTask: (id: string) => void;
}) {
  const actions = useWorkActions(timerKey, onLogWork);
  return <section className="home-your-tasks" aria-label="Work">
    <MeetingPriorities items={priorities} actions={actions} />
    {suggestions.length > 0 && <section>
      <div className="workspace-section-heading"><h2>Unassigned work to consider</h2></div>
      <ul className="workspace-record-list">{suggestions.map(task => <li className="home-priority-row" key={task.id}>
        <button type="button" className="home-record-button home-your-task-button" onClick={() => onOpenTask(task.id)}>
          <strong>{task.title}</strong>
          <span className="home-your-task-meta">{projects.get(task.projectId)?.name}
            {task.dueDate && parseHomeTaskDueDate(task.dueDate) && " · Due " + formatDate(task.dueDate)}</span>
        </button>
        {actions(task.id, task.title, true)}
      </li>)}</ul>
    </section>}
    {showEmpty && !suggestions.length && !priorities.length && !tasks.length && <p className="home-chart-caption">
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
