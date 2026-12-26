import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { WorkspaceSessionExpiry } from "@/features/workspace/shared/WorkspaceSessionExpiry";
import { requestApi } from "@/lib/auth/core/request";
import "./meetingResults.css";

export interface Settings {
  revision: string | null;
  enabled: boolean;
  calendarUrl: string;
  privateCalendar: boolean;
  all: boolean;
  timeZone: string;
  documentRefId: string | null;
  codex: boolean;
}

interface Automation extends Omit<Settings, "calendarUrl"> {
  calendarUrl?: string;
  privateCalendarAvailable: boolean;
  cadPending: boolean | null;
  codexAvailable: boolean;
  canEdit: boolean;
  lastCheckedAt: string | null;
  imported: number;
  cadStatus: string | null;
  error: string | null;
  brief: null | {
    title: string;
    at: string;
    wording?: "codex-drafts" | "rules" | "rules-after-codex-failure";
    evidence?: { taskId: string; title: string; url: string }[];
    focus: { key: string; title: string; reason: string; question: string; draftQuestion?: string }[];
  };
  recap: null | { title: string; at: string; entries: { id: string; title: string; notes: string; taskId: string }[] };
}

export function useMeetingAutomation(projectId: string) {
  const expire = useContext(WorkspaceSessionExpiry);
  const path = `/projects/${encodeURIComponent(projectId)}/meeting-automation`;
  const [status, setStatus] = useState<Automation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);

  const request = useCallback(async (settings?: Settings) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await requestApi<Automation>(path, {
        signal: controller.signal,
        ...(settings && { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) }),
      }, expire);
      if (controller.signal.aborted) return;
      setStatus(result);
      return true;
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Meeting settings unavailable.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }, [path, expire]);

  useEffect(() => {
    void request();
    return () => { pending.current?.abort(); pending.current = null; };
  }, [request]);

  return { status, busy, error, request };
}

export function MeetingResults({ brief, recap }: Pick<Automation, "brief" | "recap">) {
  if (!brief && !recap) return null;
  return <div className="meeting-results">
    {brief && <section>
      <h3>Brief · {brief.title}</h3>
      Prepared <time dateTime={brief.at}>{new Date(brief.at).toLocaleString()}</time>
      {brief.wording === "rules-after-codex-failure" && <p>Codex unavailable. Showing standard questions.</p>}
      {!brief.focus.length && !brief.evidence?.length && <p>No items need attention.</p>}
      <ul className="workspace-record-list">{brief.focus.map(item =>
        <li key={item.key}><strong>{item.title}</strong> · {item.reason}
          <p>{item.question}</p>
          {item.draftQuestion && <p>Codex draft · {item.draftQuestion}</p>}
        </li>)}</ul>
      {brief.evidence?.map(pr => <p key={pr.taskId + pr.url}>
        {/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/i.test(pr.url)
          ? <a href={pr.url} target="_blank" rel="noreferrer">{pr.title} · Merged PR #{pr.url.split("/").pop()}</a> : pr.title}
        {" · "}What robot test will verify this merge?
      </p>)}
    </section>}
    {recap && <section>
      <h3>Recap · {recap.title}</h3>
      Prepared <time dateTime={recap.at}>{new Date(recap.at).toLocaleString()}</time>
      <p>Recorded project notes for the meeting date, including other sessions.</p>
      {!recap.entries.length && <p>No recorded notes.</p>}
      <ul className="workspace-record-list">{recap.entries.map(entry =>
        <li key={entry.id}><strong>{entry.title}</strong><p>{entry.notes}</p></li>)}</ul>
    </section>}
  </div>;
}
