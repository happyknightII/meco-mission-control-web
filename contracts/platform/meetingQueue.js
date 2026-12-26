const order = { critical: 0, blocked: 1, help: 2, review: 3, high: 4, resume: 5, start: 6 };

// Input is already scoped by the caller. Never load or follow a record outside that scope.
export function buildMeetingQueue({ tasks, risks, qaRequests, workLogs, memberId, mentor }) {
  if (!memberId && !mentor) return [];
  const team = mentor && !memberId;
  const mine = id => !!memberId && id === memberId;
  const active = new Map(tasks.filter(t => t.status !== "complete" && t.status !== "unrecorded").map(t => [t.id, t]));
  const personal = t => mine(t.ownerId) || mine(t.mentorId) || t.assigneeIds.some(mine);
  const latest = new Map();
  for (const log of workLogs) {
    if (!active.has(log.taskId) || !log.date || (log.recordType && log.recordType !== "recorded") || !log.notes.trim()) continue;
    // Logs append in submission order, including multiple notes on the same day.
    if ((latest.get(log.taskId)?.date ?? "") <= log.date) latest.set(log.taskId, log);
  }

  const items = [];
  const blocked = new Set();
  const reviewing = new Set();
  function linked(refs, projectId) {
    return refs.flatMap(ref => {
      const task = ref.kind === "task" ? active.get(ref.id) : undefined;
      return task && task.projectId === projectId && (mentor || personal(task)) ? [task.id] : [];
    });
  }
  function add(kind, id, title, reason, taskId) {
    items.push({ kind, id, title, reason, taskId, urgent: reason === "critical" || reason === "blocked",
      note: taskId ? latest.get(taskId)?.notes.trim() ?? null : null });
  }
  for (const risk of risks) {
    if (risk.status === "resolved") continue;
    const targets = linked(risk.relatedTargets, risk.projectId);
    if (!mentor && !targets.length && !mine(risk.ownerMemberId) && !mine(risk.createdByMemberId)) continue;
    const stopsWork = risk.blocksWork || risk.status === "blocked";
    const reason = risk.severity === "critical" ? "critical" : stopsWork ? "blocked" :
      risk.category === "help" ? "help" : risk.severity === "high" ? "high" : null;
    if (!reason) continue;
    if (risk.blocksWork) {
      for (const id of targets) blocked.add(id);
    }
    add("risk", risk.id, risk.title, reason, targets.length === 1 ? targets[0] : null);
  }
  for (const request of qaRequests) {
    if (request.status !== "requested" && request.status !== "in-review") continue;
    const targets = linked(request.targetRefs, request.projectId);
    // Don't route a named review to a different mentor through the task fallback.
    for (const id of targets) reviewing.add(id);
    const assigned = team || mine(request.mentorId) || (mentor && !request.mentorId);
    if (!assigned && !mine(request.requestedById) && !targets.some(id => personal(active.get(id)))) continue;
    add("qa", request.id, request.subject, "review", targets.length === 1 ? targets[0] : null);
  }
  for (const task of active.values()) {
    if (blocked.has(task.id)) continue;
    const waiting = task.isBlocked || task.isWaitingOnDependency;
    if (!personal(task) && !(mentor && (waiting || task.status === "waiting-for-qa"))) continue;
    if (!waiting && reviewing.has(task.id)) continue;
    const reason = waiting ? "blocked" : task.status === "waiting-for-qa" ? "review" :
      task.status === "in-progress" ? "resume" : "start";
    add("task", task.id, task.title, reason, task.id);
  }

  const priorities = ["critical", "high", "medium", "low"];
  return items.sort((a, b) => {
    const left = active.get(a.taskId ?? "");
    const right = active.get(b.taskId ?? "");
    return order[a.reason] - order[b.reason] ||
      priorities.indexOf(left?.priority ?? "low") - priorities.indexOf(right?.priority ?? "low") ||
      (left?.dueDate ?? "9999").localeCompare(right?.dueDate ?? "9999") ||
      a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id);
  });
}
