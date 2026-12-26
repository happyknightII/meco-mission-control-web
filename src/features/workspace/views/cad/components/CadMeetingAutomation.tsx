import { useState } from "react";
import { MeetingResults, useMeetingAutomation, type Settings } from "../../../shared/meeting/meetingAutomation";
import type { OnshapeDocumentRefRecord } from "../model/onshapeCadTypes";

const publicCalendar = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#]+\/public\/basic\.ics$/;

export function CadMeetingAutomation({ projectId, documentRefs }: {
  projectId: string;
  documentRefs: OnshapeDocumentRefRecord[];
}) {
  const { status, busy, error, request } = useMeetingAutomation(projectId);
  const [saved, setSaved] = useState(false);
  const [changes, setChanges] = useState<Partial<Settings> | null>(null);
  async function update(settings?: Settings) {
    setSaved(false);
    if (await request(settings)) {
      setChanges(null);
      setSaved(!!settings);
    }
  }

  const draft = { ...status, ...changes };
  const edit = (patch: Partial<Settings>) => {
    setSaved(false);
    setChanges(current => ({ ...current, ...patch }));
  };
  const calendarUrl = draft.privateCalendar ? "" : draft.calendarUrl?.trim() ?? "";
  const invalidCalendar = !!calendarUrl && !publicCalendar.test(calendarUrl);
  const zone = changes?.timeZone ?? (status?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone);
  const assemblies = documentRefs.filter(ref => ref.projectId === projectId && ref.elementId);
  const missing = !!draft.documentRefId && !assemblies.some(ref => ref.id === draft.documentRefId);

  return <section className="cad-card cad-meeting-automation" aria-label="Meeting automation">
    <div className="cad-status-title-row">
      <h3>Meeting automation{status && (status.enabled ? " · On" : " · Off")}</h3>
      <button className="secondary-action" type="button" disabled={busy} onClick={() => {
        if (!changes || window.confirm("Discard unsaved meeting settings and refresh?")) void update();
      }}>{busy ? "Updating…" : "Refresh meetings"}</button>
    </div>
    {error && <p className="cad-warning-copy" role="alert">{error}</p>}
    {saved && <p role="status">Settings saved.{status?.enabled && " Refresh to see the next background check."}</p>}
    {status && <>
      <p>{status.lastCheckedAt ? `Checked ${new Date(status.lastCheckedAt).toLocaleString()}` : "No checks yet"}
        {" · "}{status.imported} imported meetings{status.cadStatus && ` · CAD ${status.cadStatus}`}</p>
      {status.cadPending && <p>Onshape changed since the last sync.</p>}
      {status.error && <p className="cad-warning-copy" role="alert">{status.error}</p>}
      {status.canEdit && <details>
        <summary>Meeting settings</summary>
        <form onSubmit={event => {
          event.preventDefault();
          if (busy || invalidCalendar || (missing && draft.enabled) || !zone.trim()) return;
          void update({
            revision: status.revision, enabled: !!draft.enabled, calendarUrl,
            privateCalendar: !!draft.privateCalendar, all: !!(calendarUrl || draft.privateCalendar) && !!draft.all,
            timeZone: zone.trim(),
            documentRefId: draft.documentRefId ?? null, codex: status.codexAvailable && !!draft.codex,
          });
        }}>
          <fieldset disabled={busy}>
            <label className="checkbox-field"><input type="checkbox" checked={!!draft.enabled}
              onChange={e => edit({ enabled: e.target.checked })} />Prepare project meetings automatically</label>
            {(status.privateCalendarAvailable || draft.privateCalendar) && <label className="checkbox-field">
              <input type="checkbox" checked={!!draft.privateCalendar} disabled={!status.privateCalendarAvailable && !draft.privateCalendar}
                onChange={e => edit({ privateCalendar: e.target.checked, calendarUrl: "", all: false })} />
              Use the private calendar configured by the administrator
            </label>}
            <div className="cad-grid cad-grid-two">
              {!draft.privateCalendar && <label className="cad-field"><span>Public Google Calendar iCal URL</span>
                <input type="url" autoComplete="off" value={draft.calendarUrl ?? ""} aria-invalid={invalidCalendar}
                  placeholder="Use Mission Control build meetings" onChange={e => edit({ calendarUrl: e.target.value })} />
              </label>}
              <label className="cad-field"><span>Meeting time zone</span>
                <input required value={zone} onChange={e => edit({ timeZone: e.target.value })} />
              </label>
            </div>
            {invalidCalendar && <p className="cad-warning-copy" role="alert">Use a public Google iCal address. Keep private links secret.</p>}
            {(calendarUrl || draft.privateCalendar) && !invalidCalendar && <label className="checkbox-field">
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
