import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { WorkspaceSessionExpiry } from "@/features/workspace/shared/WorkspaceSessionExpiry";
import { requestApi } from "@/lib/auth/core/request";
import type { OnshapeDocumentRefRecord } from "../model/onshapeCadTypes";

interface Settings {
  revision: string | null;
  enabled: boolean;
  calendarUrl: string;
  all: boolean;
  timeZone: string;
  documentRefId: string | null;
  codex: boolean;
}

interface Automation extends Omit<Settings, "calendarUrl"> {
  calendarUrl?: string;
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
    focus: { key: string; title: string; reason: string; question: string; draftQuestion?: string }[];
  };
  recap: null | { title: string; at: string; entries: { id: string; title: string; notes: string; taskId: string }[] };
}

const publicCalendar = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#]+\/public\/basic\.ics$/;

function MeetingResults({ brief, recap }: Pick<Automation, "brief" | "recap">) {
  if (!brief && !recap) return null;
  return <div className="cad-grid cad-grid-two">
    {brief && <section>
      <h3>Brief · {brief.title}</h3>
      Prepared <time dateTime={brief.at}>{new Date(brief.at).toLocaleString()}</time>
      {brief.wording === "rules-after-codex-failure" && <p>Codex unavailable. Showing standard questions.</p>}
      {!brief.focus.length && <p>No items need attention.</p>}
      <ul className="workspace-record-list">{brief.focus.map(item =>
        <li key={item.key}><strong>{item.title}</strong> · {item.reason}
          <p>{item.question}</p>
          {item.draftQuestion && <p>Codex draft · {item.draftQuestion}</p>}
        </li>)}</ul>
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

export function CadMeetingAutomation({ projectId, documentRefs }: {
  projectId: string;
  documentRefs: OnshapeDocumentRefRecord[];
}) {
  const expire = useContext(WorkspaceSessionExpiry);
  const path = `/projects/${encodeURIComponent(projectId)}/meeting-automation`;
  const [status, setStatus] = useState<Automation | null>(null);
  const [changes, setChanges] = useState<Partial<Settings> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const pending = useRef<AbortController | null>(null);

  const request = useCallback(async (settings?: Settings) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await requestApi<Automation>(path, {
        signal: controller.signal,
        ...(settings && { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) }),
      }, expire);
      if (controller.signal.aborted) return;
      setStatus(result);
      setChanges(null);
      setSaved(!!settings);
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

  const draft = { ...status, ...changes };
  const edit = (patch: Partial<Settings>) => {
    setSaved(false);
    setChanges(current => ({ ...current, ...patch }));
  };
  const calendarUrl = draft.calendarUrl?.trim() ?? "";
  const invalidCalendar = !!calendarUrl && !publicCalendar.test(calendarUrl);
  const zone = changes?.timeZone ?? (status?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone);
  const assemblies = documentRefs.filter(ref => ref.projectId === projectId && ref.elementId);
  const missing = !!draft.documentRefId && !assemblies.some(ref => ref.id === draft.documentRefId);

  return <section className="cad-card cad-meeting-automation" aria-label="Meeting automation">
    <div className="cad-status-title-row">
      <h3>Meeting automation{status && (status.enabled ? " · On" : " · Off")}</h3>
      <button className="secondary-action" type="button" disabled={busy} onClick={() => {
        if (!changes || window.confirm("Discard unsaved meeting settings and refresh?")) void request();
      }}>{busy ? "Updating…" : "Refresh meetings"}</button>
    </div>
    {error && <p className="cad-warning-copy" role="alert">{error}</p>}
    {saved && <p role="status">Settings saved.{status?.enabled && " Refresh to see the next background check."}</p>}
    {status && <>
      <p>{status.lastCheckedAt ? `Checked ${new Date(status.lastCheckedAt).toLocaleString()}` : "No checks yet"}
        {" · "}{status.imported} imported meetings{status.cadStatus && ` · CAD ${status.cadStatus}`}</p>
      {status.error && <p className="cad-warning-copy" role="alert">{status.error}</p>}
      {status.canEdit && <details>
        <summary>Meeting settings</summary>
        <form onSubmit={event => {
          event.preventDefault();
          if (busy || invalidCalendar || (missing && draft.enabled) || !zone.trim()) return;
          void request({
            revision: status.revision, enabled: !!draft.enabled, calendarUrl,
            all: !!calendarUrl && !!draft.all, timeZone: zone.trim(),
            documentRefId: draft.documentRefId ?? null, codex: status.codexAvailable && !!draft.codex,
          });
        }}>
          <fieldset disabled={busy}>
            <label className="checkbox-field"><input type="checkbox" checked={!!draft.enabled}
              onChange={e => edit({ enabled: e.target.checked })} />Prepare project meetings automatically</label>
            <div className="cad-grid cad-grid-two">
              <label className="cad-field"><span>Public Google Calendar iCal URL</span>
                <input type="url" autoComplete="off" value={draft.calendarUrl ?? ""} aria-invalid={invalidCalendar}
                  placeholder="Use Mission Control build meetings" onChange={e => edit({ calendarUrl: e.target.value })} />
              </label>
              <label className="cad-field"><span>Meeting time zone</span>
                <input required value={zone} onChange={e => edit({ timeZone: e.target.value })} />
              </label>
            </div>
            {invalidCalendar && <p className="cad-warning-copy" role="alert">Use a public Google iCal address. Keep private links secret.</p>}
            {calendarUrl && !invalidCalendar && <label className="checkbox-field">
              <input type="checkbox" checked={!!draft.all} onChange={e => edit({ all: e.target.checked })} />
              Import all timed events. Leave unchecked to include only [Robot] meetings.
            </label>}
            <label className="cad-field"><span>Onshape assembly before meetings</span>
              <select value={draft.documentRefId ?? ""} onChange={e => edit({ documentRefId: e.target.value || null })}>
                <option value="">No scheduled CAD requests</option>
                {missing && <option disabled value={draft.documentRefId ?? ""}>Assembly unavailable. Choose another link.</option>}
                {assemblies.map(ref => <option key={ref.id} value={ref.id}>{ref.label}</option>)}
              </select>
            </label>
            {draft.documentRefId && <p>Scheduled imports can use Onshape API calls.</p>}
            <label className="checkbox-field">
              <input type="checkbox" checked={status.codexAvailable && !!draft.codex} disabled={!status.codexAvailable}
                onChange={e => edit({ codex: e.target.checked })} />
              Draft questions with Codex{status.codexAvailable ? " using item titles and reasons" : " (unavailable)"}
            </label>
            <button className="primary-action" type="submit" disabled={!changes || invalidCalendar || (missing && draft.enabled) || !zone.trim()}>Save meeting settings</button>
          </fieldset>
        </form>
      </details>}
      <MeetingResults brief={status.brief} recap={status.recap} />
    </>}
  </section>;
}
