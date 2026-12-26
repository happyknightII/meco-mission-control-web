// Canonical in the platform repo. The clients mirror this file with their bootstrap contracts.
type Target = { kind: string; id: string };
type RecordRef = { id: string; projectId: string; status: string };
type Task = RecordRef & {
  title: string; priority: string; dueDate: string | null;
  ownerId: string | null; assigneeIds: readonly string[]; mentorId: string | null;
  isBlocked?: boolean; isWaitingOnDependency?: boolean;
};
type Risk = RecordRef & {
  title: string; severity: string; category: string; blocksWork: boolean;
  ownerMemberId: string | null; createdByMemberId?: string | null;
  relatedTargets: readonly Target[];
};
type Review = RecordRef & {
  subject: string; mentorId: string | null; requestedById: string | null;
  targetRefs: readonly Target[];
};
type Log = { taskId: string; date: string | null; notes: string; recordType?: string };
type Input = {
  tasks: readonly Task[]; risks: readonly Risk[]; qaRequests: readonly Review[];
  workLogs: readonly Log[]; memberId: string | null; mentor: boolean;
};

export type MeetingItem = {
  kind: "task" | "risk" | "qa";
  id: string;
  title: string;
  taskId: string | null;
  reason: "critical" | "blocked" | "help" | "review" | "high" | "resume" | "start";
  urgent: boolean;
  note: string | null;
};

export function buildMeetingQueue(input: Input): MeetingItem[];
