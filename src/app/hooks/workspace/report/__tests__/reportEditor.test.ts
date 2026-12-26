import { noteDraft } from "@/features/workspace/modals/workReports/noteDraft";
import { noteMinutes, suggestedAction } from "../../../../../../contracts/platform/workNote";
import * as timers from "@/lib/workTimer";
import { useCallback, useEffect, useRef, useState } from "react";
import { createBootstrap } from "@/lib/appUtilsTestFixtures";
import type { AppWorkspaceModel } from "@/app/hooks/useAppWorkspaceModel";
import { createWorkLogRecord, createQaReportRecord, createQaRequestRecord } from "@/lib/auth/records/reporting";
import { useAppWorkspaceReportEditor } from "../useAppWorkspaceReportEditor";

jest.mock("@/lib/workTimer", () => ({ ...jest.requireActual("@/lib/workTimer"), readTimer: jest.fn(), stopTimer: jest.fn(), clearTimer: jest.fn() }));

jest.mock("react", () => ({ ...jest.requireActual("react"), useCallback: jest.fn((callback) => callback), useEffect: jest.fn(), useRef: jest.fn(), useState: jest.fn() }));

jest.mock("@/lib/auth/records/reporting", () => ({ createWorkLogRecord: jest.fn(), createQaReportRecord: jest.fn(), createQaRequestRecord: jest.fn(), createTestResultRecord: jest.fn() }));

function setup() {
  const slots: unknown[] = [];
  let cursor = 0;
  const effects: (() => void)[] = [];
  jest.mocked(useRef).mockImplementation((initial) => (slots[cursor++] ??= { current: initial }) as ReturnType<typeof useRef>);
  jest.mocked(useState).mockImplementation((initial?: unknown) => {
    const index = cursor++;
    const slot = (slots[index] ??= { value: initial, set: (next: unknown) => { slot.value = typeof next === "function" ? next(slot.value) : next; } }) as { value: unknown; set: (next: unknown) => void };
    return [slot.value, slot.set];
  });
  jest.mocked(useCallback).mockImplementation((callback, dependencies) => {
    const index = cursor++;
    const previous = slots[index] as { callback: typeof callback; dependencies: typeof dependencies } | undefined;
    if (!previous || dependencies.some((value, i) => !Object.is(value, previous.dependencies[i]))) slots[index] = { callback, dependencies };
    return (slots[index] as { callback: typeof callback }).callback;
  });
  jest.mocked(useEffect).mockImplementation((effect, dependencies) => {
    const index = cursor++;
    const previous = slots[index] as { dependencies: typeof dependencies; cleanup?: () => void } | undefined;
    if (!previous || dependencies?.some((value, i) => !Object.is(value, previous.dependencies?.[i]))) {
      effects.push(() => {
        previous?.cleanup?.();
        slots[index] = { dependencies, cleanup: effect() };
      });
    }
  });
  const bootstrap = createBootstrap();
  const task = { ...bootstrap.tasks[0], id: "selected-task", projectId: "selected-project", workstreamIds: ["selected-workflow"], targetRiskId: "selected-risk" };
  const milestone = { ...bootstrap.milestones[0], id: "selected-milestone", projectIds: ["selected-project"] };
  bootstrap.tasks.push(task);
  bootstrap.milestones.push(milestone);
  const state = {
    bootstrap, scopedBootstrap: bootstrap, activePersonFilter: [] as string[], selectedProjectId: null as string | null, selectedSeasonId: null as string | null,
    sessionUser: { accountId: "account-lead", email: bootstrap.members[0].email, name: bootstrap.members[0].name } as AppWorkspaceModel["sessionUser"], signedInMember: bootstrap.members[0] as AppWorkspaceModel["signedInMember"], isPublicDemoSession: false,
    loadWorkspace: jest.fn(async () => true), handleUnauthorized: jest.fn(), setDataMessage: jest.fn(),
    workLogDraft: {} as AppWorkspaceModel["workLogDraft"], qaReportDraft: {} as AppWorkspaceModel["qaReportDraft"], milestoneReportDraft: {} as AppWorkspaceModel["milestoneReportDraft"], milestoneReportFindings: "", activeTimelineTaskDetailId: task.id,
    taskModalMode: "edit" as string | null,
    workLogModalMode: null as string | null, qaReportModalMode: null as string | null, milestoneReportModalMode: null as string | null,
    taskEditor: { activeTimelineTaskDetailId: null as string | null, leaveTaskDetails: jest.fn((taskId?: string) => {
      state.activeTimelineTaskDetailId = "";
      state.taskModalMode = null;
      return () => { state.activeTimelineTaskDetailId = taskId ?? ""; };
    }) },
    setWorkLogModalMode: jest.fn((mode: string | null) => { state.workLogModalMode = mode; }),
    setQaReportModalMode: jest.fn((mode: string | null) => { state.qaReportModalMode = mode; }),
    setMilestoneReportModalMode: jest.fn((mode: string | null) => { state.milestoneReportModalMode = mode; }),
    setWorkLogDraft: jest.fn((draft: AppWorkspaceModel["workLogDraft"]) => { state.workLogDraft = draft; }),
    setQaReportDraft: jest.fn((draft: AppWorkspaceModel["qaReportDraft"]) => { state.qaReportDraft = draft; }),
    setMilestoneReportDraft: jest.fn((draft: AppWorkspaceModel["milestoneReportDraft"]) => { state.milestoneReportDraft = draft; }),
    setMilestoneReportFindings: jest.fn((findings: string) => { state.milestoneReportFindings = findings; }),
  };
  const Render = () => {
    cursor = 0;
    const result = useAppWorkspaceReportEditor(state as unknown as AppWorkspaceModel);
    effects.splice(0).forEach((effect) => effect());
    return result;
  };
  const unmount = () => slots.forEach((slot) => (slot as { cleanup?: () => void } | undefined)?.cleanup?.());
  return { state, render: Render, task, milestone, unmount };
}

function acceptedQaRequest(task: { id: string; projectId: string }, id: string) {
  return {
    id, projectId: task.projectId, targetRefs: [{ kind: "task" as const, id: task.id }],
    subject: "QA request", mentorId: "mentor-1", requestedById: "student-1",
    createdAt: "2026-10-16T12:00:00Z", status: "requested" as const,
  };
}

it("hands an eligible assigned student to the assigned mentor through one QA request", async () => {
  const { state, render, task } = setup();
  state.signedInMember = state.bootstrap.members.find((member) => member.id === "student-1")!;
  task.status = "in-progress";
  task.assigneeIds = ["student-1"];
  task.mentorId = "mentor-1";
  jest.mocked(createQaRequestRecord).mockResolvedValueOnce(acceptedQaRequest(task, "accepted-request") as never);
  const request = render().requestTaskQa;
  await Promise.all([request(task.id), request(task.id)]);
  expect(createQaRequestRecord).toHaveBeenCalledTimes(1);
  expect(createQaRequestRecord).toHaveBeenCalledWith({ projectId: task.projectId, targetRefs: [{ kind: "task", id: task.id }], subject: `${task.title} — QA request`, mentorId: "mentor-1" }, state.handleUnauthorized, "lead-1");
  expect(state.loadWorkspace).toHaveBeenCalledTimes(1);
});

beforeEach(() => jest.clearAllMocks());

it("scopes work note suggestions and retries a single follow-up until acknowledgement", async () => {
  const { state, render, task } = setup();
  const form = { preventDefault: jest.fn() } as never;
  state.activePersonFilter = [state.bootstrap.members[1].id];
  render().openCreateWorkLogModal();
  expect(noteDraft("Please buy 4 bearings", false)).toEqual({ kind: "purchase", title: "bearings", quantity: 4 });
  expect(noteDraft("Buy 4x 608 bearings", false)).toEqual({ kind: "purchase", title: "608 bearings", quantity: 4 });
  expect(noteDraft("order 3 x 5 plate", true)).toEqual({ kind: "purchase", title: "3 x 5 plate" });
  expect(noteDraft("Task: Test intake", false)).toBeNull();
  expect(noteDraft("Task: Test intake", true)).toEqual({ kind: "task", title: "Test intake" });
  for (const kind of ["part", "material", "tool"]) {
    expect(noteDraft("New " + kind + ": Spacer", false)).toEqual({ kind, title: "Spacer" });
  }
  expect(noteDraft("Doc: BOM https://example.org/bom", true)).toEqual({
    kind: "document", title: "BOM", uri: "https://example.org/bom",
  });
  for (const note of ["Do not buy 3 motors", "Fitted parts", "task: do not order", "Doc: BOM javascript:bad", "buy pins\nTask: align"]) {
    expect(noteDraft(note, true)).toBeNull();
  }
  const note = "15 min, finished the intake. Needs inspection. Waiting on two bearings.";
  expect(noteMinutes(note)).toBe("15");
  expect(noteMinutes("Order 2 motors in 15 minutes")).toBe("");
  expect(noteMinutes("Spent 1 hour 15 minutes fitting")).toBe("");
  expect(suggestedAction(note, true, false)).toBe("both");
  expect(suggestedAction(note, false, false)).toBe("parts");
  expect(state.workLogDraft.hours).toBe(0);
  expect(state.workLogDraft.participantIds).toEqual([state.signedInMember!.id]);
  expect(state.workLogDraft.taskId).toBe("");
  await render().handleWorkLogSubmit(form);
  render().openCreateWorkLogModal(task.id);
  expect(state.workLogDraft.taskId).toBe(task.id);
  expect(state.taskEditor.leaveTaskDetails).toHaveBeenLastCalledWith(undefined);
  state.scopedBootstrap = { ...state.bootstrap, tasks: [state.bootstrap.tasks[0]] };
  await render().handleWorkLogSubmit(form);
  expect(createWorkLogRecord).not.toHaveBeenCalled();
  expect(state.workLogModalMode).toBe("create");
  render().openCreateWorkLogModal(task.id);
  expect(state.workLogDraft.taskId).toBe("");

  state.scopedBootstrap = state.bootstrap;
  const running = { taskId: task.id, submissionId: "timer-operation", started: Date.now() - 600000 };
  jest.mocked(timers.readTimer).mockReturnValueOnce(running);
  jest.mocked(timers.stopTimer).mockReturnValueOnce({ ...running, minutes: 10 });
  render().openCreateWorkLogModal(task.id);
  expect(state.workLogDraft).toMatchObject({ submissionId: running.submissionId, hours: 10 / 60 });
  state.workLogDraft.followUp = { kind: "task", title: "  Inspect bracket " };
  await render().handleWorkLogSubmit(form);
  expect(createWorkLogRecord).not.toHaveBeenCalled();

  state.workLogDraft.notes = "  Next: Inspect bracket  ";
  jest.mocked(createWorkLogRecord).mockRejectedValueOnce(new Error("Lost response"));
  const save = render().handleWorkLogSubmit;
  await Promise.all([save(form), save(form)]);
  expect(createWorkLogRecord).toHaveBeenCalledTimes(1);
  expect(state.workLogModalMode).toBe("create");
  const [first] = jest.mocked(createWorkLogRecord).mock.calls[0];
  expect(first).toMatchObject({
    taskId: task.id, submissionId: running.submissionId, notes: "Next: Inspect bracket",
    followUp: { kind: "task", title: "Inspect bracket" },
  });
  jest.mocked(createWorkLogRecord).mockResolvedValueOnce({} as never);
  state.loadWorkspace.mockRejectedValueOnce(new Error("Unavailable"));
  await render().handleWorkLogSubmit(form);
  expect(createWorkLogRecord).toHaveBeenNthCalledWith(2, first, state.handleUnauthorized);
  expect(timers.clearTimer).toHaveBeenCalledWith(render().workTimerKey, running.submissionId);
  expect(state.workLogModalMode).toBeNull();
  expect(render().isSavingWorkLog).toBe(false);
  expect(state.activeTimelineTaskDetailId).toBe("");
  state.taskEditor.activeTimelineTaskDetailId = task.id;
  render().openCreateWorkLogModal(task.id);
  render().closeWorkLogModal();
  render();
  expect(state.activeTimelineTaskDetailId).toBe(task.id);
});

it("requires an explicit scoped QA task and prevents unauthorized review", async () => {
  const { state, render, task } = setup();
  const form = { preventDefault: jest.fn() } as never;
  render().openCreateQaReportModal();
  expect(state.qaReportDraft).toMatchObject({ projectId: "", targetRefs: [] });
  await render().handleQaReportSubmit(form);
  render().openCreateQaReportModal(task.id);
  expect(state.qaReportDraft).toMatchObject({ participantIds: [state.signedInMember!.id], projectId: task.projectId, targetRefs: [{ kind: "task", id: task.id }] });
  state.scopedBootstrap = { ...state.bootstrap, tasks: [state.bootstrap.tasks[0]] };
  await render().handleQaReportSubmit(form);
  expect(createQaReportRecord).not.toHaveBeenCalled();
  render().openCreateQaReportModal(task.id);
  expect(state.qaReportDraft).toMatchObject({ projectId: "", targetRefs: [] });
  render().closeQaReportModal();

  state.scopedBootstrap = state.bootstrap;
  state.signedInMember = state.bootstrap.members.find((member) => member.role === "student")!;
  render().openCreateQaReportModal(task.id);
  expect(state.qaReportModalMode).toBeNull();
  state.qaReportModalMode = "create";
  await render().handleQaReportSubmit({ preventDefault: jest.fn() } as never, "reviewed");
  expect(createQaReportRecord).not.toHaveBeenCalled();
  expect(state.setDataMessage).toHaveBeenCalledWith("Only the signed-in mentor or admin can approve a QA report.");
});
