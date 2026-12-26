import { getLocalWorkspaceMode } from "@/lib/localWorkspace/session";
import { isMemberActiveInSeason, isStudentRole } from "@/lib/appUtils/common";
import { workspaceNow } from "@/lib/dateUtils";
import { useMemo, useState } from "react";
import { TopbarResponsiveSearch } from "@/features/workspace/shared/filters/TopbarResponsiveSearch";
import { useRememberedViewState } from "@/features/workspace/shared/navigation/WorkspaceViewMemory";
import { WORKSPACE_PANEL_CLASS } from "@/features/workspace/shared/model/workspaceTypes";
import { buildAttentionQueue, type AttentionQueueRow } from "../attention/attentionQueue";
import type { FilterSelection } from "@/features/workspace/shared/filters/workspaceFilterUtils";
import type { BootstrapPayload } from "@/types/bootstrap";
import { buildMeetingQueue } from "../../../../../contracts/platform/meetingQueue";
import { WorkflowTiming } from "../../shared/meeting/WorkflowTiming";
import { MeetingResults, useMeetingAutomation } from "../../shared/meeting/meetingAutomation";
import { HomeYourTasks } from "./HomeYourTasks";
import { buildHomeUnassignedTasks, buildHomeYourTasks } from "./homeYourTasksModel";
import { HomeWorkChart } from "./HomeWorkChart";
import { HomeTaskStatusDistribution } from "./HomeTaskStatusDistribution";
import { HomeDeadlineChart } from "./HomeDeadlineChart";
import { HomeDependencyTree } from "./HomeDependencyTree";
import { HomeDashboardDetails, type HomeDashboardSelection } from "./HomeDashboardDetails";
import { buildHomeViewModel } from "./overviewViewModel";
import { buildHomePressureGroups, type HomePressureBucket } from "./homePressureModel";
import { buildHomeWorkloadModel } from "./homeWorkloadModel";
import { buildHomeDeadlineModel } from "./homeDeadlineModel";
import { buildHomeDependencyModel, type HomeDependencySelection } from "./homeDependencyModel";
import "./dashboardCharts.css";

interface HomeViewProps {
  activePersonFilter?: FilterSelection;
  bootstrap: BootstrapPayload;
  onOpenActionItem: (item: AttentionQueueRow) => void;
  onOpenAllActions: () => void;
  onOpenTask: (taskId: string) => void;
  onLogWork: (taskId: string) => void;
  onReview?: (taskId: string) => void;
  timerKey: string | null;
  onOpenSchedule: (milestoneId: string) => void;
  projectId?: string | null;
  scopeLabel?: string;
  signedInMemberId?: string | null;
  today?: Date;
}

function ProjectMeeting({ projectId, label }: { projectId: string; label: string }) {
  const { status, error, busy, request } = useMeetingAutomation(projectId);
  if (!error && !status?.error && !status?.brief && !status?.recap && !status?.cadPending && !status?.enabled) return null;
  return <section className="home-project-meeting" aria-label="Meeting brief and recap">
    <div className="workspace-section-heading">
      <h2>{label} meeting</h2>
      <button className="secondary-action" type="button" disabled={busy} onClick={() => void request()}>
        {busy ? "Loading…" : "Refresh"}
      </button>
    </div>
    {(error || status?.error) && <p role="alert">{error || status?.error}</p>}
    {status && <>
      {status.cadPending && <p>Onshape changes are waiting for sync.</p>}
      {!status.brief && !status.recap && <p className="home-chart-caption">
        No brief or recap yet.
      </p>}
      <MeetingResults brief={status.brief} recap={status.recap} />
    </>}
  </section>;
}

export function HomeView({ activePersonFilter = [], bootstrap, onOpenActionItem, onOpenAllActions, onOpenTask, onLogWork, onReview, timerKey,
  onOpenSchedule, signedInMemberId = null, projectId = null, scopeLabel = "All projects", today = workspaceNow() }: HomeViewProps) {
  const [search, setSearch] = useRememberedViewState("home.search", "");
  const [workGroup, setWorkGroup] = useRememberedViewState<HomePressureBucket>("home.work.group", "team");
  const [selection, setSelection] = useState<HomeDashboardSelection | null>(null);
  const close = () => setSelection(null);
  const model = useMemo(() => buildHomeViewModel({ activePersonFilter, bootstrap, projectId, search }),
    [activePersonFilter, bootstrap, projectId, search]);
  const searching = !!search.trim();
  const yourTasks = searching ? model.tasks : buildHomeYourTasks(model.tasks, signedInMemberId);
  const unassignedTasks = useMemo(() => searching ? [] : buildHomeUnassignedTasks(model.tasks), [model.tasks, searching]);
  const workItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const scopedTaskIds = new Set(model.tasks.map(task => task.id));
    return buildAttentionQueue({ activePersonFilter, bootstrap, projectId, today, includeAllUnfinishedTasks: true })
      .filter(item => item.source === "task" ? scopedTaskIds.has(item.recordId)
        : `${item.title} ${item.detail}`.toLocaleLowerCase().includes(query));
  }, [activePersonFilter, bootstrap, projectId, search, today, model.tasks]);
  const member = bootstrap.members.find(person => person.id === signedInMemberId);
  const mode = getLocalWorkspaceMode();
  const demo = mode === "demo";
  const projects = useMemo(() => new Map(bootstrap.projects.map(p => [p.id, p])), [bootstrap.projects]);
  const priorities = useMemo(() => {
    if (!member && !demo) return [];
    const risks = new Map(workItems.filter(item => item.source === "risk").map(item => [item.recordId, item]));
    const blocked = new Set(workItems.filter(item => item.source === "task" && item.signals.includes("blocked")).map(item => item.recordId));
    const tasks = model.tasks.map(task => blocked.has(task.id) ? { ...task, isBlocked: true } : task);
    const taskIds = new Set(tasks.map(task => task.id));
    const query = search.trim().toLocaleLowerCase();
    const qaRequests = bootstrap.qaRequests.filter(request => {
      if (projectId && request.projectId !== projectId) return false;
      if (request.targetRefs.some(ref => ref.kind === "task" && taskIds.has(ref.id))) return true;
      const people = [request.mentorId, request.requestedById];
      return (!activePersonFilter.length || activePersonFilter.some(id => people.includes(id)))
        && request.subject.toLocaleLowerCase().includes(query);
    });
    const queue = buildMeetingQueue({
      tasks,
      risks: bootstrap.risks.filter(risk => risks.has(risk.id)),
      qaRequests,
      workLogs: bootstrap.workLogs.filter(log => taskIds.has(log.taskId)),
      memberId: member?.id ?? null,
      mentor: demo || member?.role === "mentor" || member?.role === "admin",
    });
    // Keep the first decisions short, but never drop a request waiting on this reviewer.
    const next = queue.find(item => item.reason === "start" || item.reason === "resume");
    return queue.filter((item, index) => index < 3 || item.urgent || item === next || (onReview && item.reason === "review")).map(item => {
      const risk = item.kind === "risk" ? risks.get(item.id) : null;
      if (risk) return { ...item, open: () => onOpenActionItem(risk) };
      const taskId = item.taskId;
      if (taskId && taskIds.has(taskId)) {
        const request = item.kind === "qa" ? qaRequests.find(r => r.id === item.id) : undefined;
        const allowReview = item.reason === "review" && onReview &&
          (!request || (request.targetRefs.length === 1 && (!request.mentorId || request.mentorId === member?.id)));
        return { ...item, open: () => onOpenTask(taskId), review: allowReview ? () => onReview(taskId) : undefined };
      }
      const request = qaRequests.find(row => row.id === item.id);
      const reviewer = request?.mentorId && bootstrap.members.find(person => person.id === request.mentorId);
      const status = request?.status === "in-review" ? "In review" : "Requested";
      const detail = `${status} · ${reviewer ? reviewer.name : "Reviewer needed"}`;
      return { ...item, detail };
    });
  }, [activePersonFilter, bootstrap, model.tasks, onOpenActionItem, onOpenTask, projectId, search, member, demo, workItems, onReview]);
  const hasWork = priorities.some(row => row.reason === "start" || row.reason === "resume");
  const suggested = useMemo(() => {
    if (searching || hasWork || !member || !isStudentRole(member.role) || activePersonFilter.length) return [];
    const available = new Set(workItems.filter(item => item.source === "task" && !item.signals.includes("blocked"))
      .map(item => item.recordId));
    for (const request of bootstrap.qaRequests) {
      if (request.status === "requested" || request.status === "in-review") {
        for (const ref of request.targetRefs) if (ref.kind === "task") available.delete(ref.id);
      }
    }
    return unassignedTasks.filter(task => {
      const project = projects.get(task.projectId);
      return !task.isBlocked && !task.isWaitingOnDependency && project && isMemberActiveInSeason(member, project.seasonId) && available.has(task.id) &&
        (task.status === "not-started" || task.status === "in-progress");
    }).slice(0, 3);
  }, [activePersonFilter, bootstrap.qaRequests, hasWork, member, projects, searching, unassignedTasks, workItems]);
  const missingMember = !mode && !member ? signedInMemberId
    ? "Your roster record is outside this selection. Check the season or project."
    : "Ask a mentor to link your sign-in to the roster to see your assignments." : null;
  const [dashboardOpen, setDashboardOpen] = useRememberedViewState("home.dashboard", false);
  const charts = () => {
    const workGroups = buildHomePressureGroups(workItems, workGroup, bootstrap, { activePersonFilter });
    const workload = buildHomeWorkloadModel({ tasks: model.tasks, groups: workGroups });
    const deadlines = buildHomeDeadlineModel({ tasks: model.tasks, milestones: model.milestones, today });
    const dependencies = buildHomeDependencyModel(model.tasks, bootstrap);
    const selectDependency = (dependency: HomeDependencySelection) => setSelection({ kind: "dependency", key: `${dependency.kind}:${dependency.id}` });

    return <>
      <div className="home-dashboard-charts">
        <div className="home-dashboard-lead-grid">
          <HomeWorkChart groupBy={workGroup} onGroupChange={group => { close(); setWorkGroup(group); }} model={workload}
            onSelectWorkload={(rowId, state) => setSelection({ kind: "workload", rowId, state })}
            onSelectRisks={rowId => setSelection({ kind: "risks", rowId })} />
          <HomeTaskStatusDistribution tasksByStatus={model.tasksByStatus} onSelect={status => setSelection({ kind: "tasks", status })} />
        </div>
        <div className="home-dashboard-secondary-grid">
          <HomeDeadlineChart model={deadlines} onSelect={key => setSelection({ kind: "deadline", key })} />
        </div>
        <HomeDependencyTree model={dependencies} bootstrap={bootstrap} onSelect={selectDependency}
          onShowAll={() => setSelection({ kind: "dependency", key: null })} onOpenTask={onOpenTask} onOpenSchedule={onOpenSchedule} />
      </div>
      {selection ? <HomeDashboardDetails selection={selection} model={model}
        workload={workload} deadlines={deadlines} dependencies={dependencies} bootstrap={bootstrap} scopeLabel={scopeLabel}
        onClose={close} onOpenTask={onOpenTask} onOpenSchedule={onOpenSchedule} onOpenActionItem={onOpenActionItem}
        onOpenAllActions={onOpenAllActions} onSelectDependency={selectDependency} /> : null}
    </>;
  };

  return <section className={`panel dense-panel overview-shell home-view ${WORKSPACE_PANEL_CLASS}`}>
    <TopbarResponsiveSearch ariaLabel="Search dashboard records" placeholder="Search Today…"
      compactPlaceholder="Search" value={search} onChange={value => { close(); setSearch(value); }} />

    <div className="home-check-in">
      {missingMember && <p className="home-chart-caption">{missingMember}</p>}
      <HomeYourTasks priorities={priorities} tasks={yourTasks} unassignedTasks={unassignedTasks}
        suggestions={suggested} projects={projects} timerKey={member ? timerKey : null} showEmpty={!missingMember}
        searching={searching} onOpenTask={onOpenTask} onLogWork={onLogWork} />
      {member && projectId && <ProjectMeeting key={projectId} projectId={projectId} label={scopeLabel} />}
      <details className="home-full-dashboard" open={dashboardOpen}
        onToggle={event => setDashboardOpen(event.currentTarget.open)}>
        <summary>Team dashboard</summary>
        {dashboardOpen && charts()}
      </details>
      {member && <WorkflowTiming key={member.id + member.role} memberId={member.id} role={member.role} />}
    </div>
  </section>;
}
