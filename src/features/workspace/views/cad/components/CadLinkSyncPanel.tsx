import type { FormEvent } from "react";
import type {
  OnshapeDocumentRefRecord,
  OnshapeSyncEstimate,
  OnshapeUrlParseResult,
  SyncLevel
} from "../model/onshapeCadTypes";

const syncLevels: Array<{ value: SyncLevel; label: string }> = [
  { value: "link_only", label: "Link Only" },
  { value: "shallow", label: "Shallow Sync" },
  { value: "bom", label: "BOM Sync" },
  { value: "deep_release", label: "Deep Release Sync" },
];

function syncAction(estimate: OnshapeSyncEstimate) {
  if (estimate.cacheStatus === "hit") return "Reuse saved snapshot";
  if (estimate.cacheStatus === "not_required") return "Link only";
  return estimate.requireFresh ? "Fetch fresh release data" : "Fetch from Onshape";
}

function budgetNotice(estimate: OnshapeSyncEstimate) {
  if (estimate.warnings.includes("provider_quota_exhausted")) return "Onshape annual quota exhausted. Use the saved snapshot.";
  if (estimate.warnings.includes("provider_rate_limited")) {
    return estimate.retryAfterUntil
      ? `Onshape rate limit reached. Refresh status after ${new Date(estimate.retryAfterUntil).toLocaleString()}.`
      : "Onshape rate limit reached. Refresh status later.";
  }
  return "Local call limit reached. Use the saved snapshot or ask a mentor to review the budget.";
}

function PreviewRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || "not present"}</dd>
    </div>
  );
}

export function CadLinkSyncPanel({
  documentRefs,
  estimate,
  estimateError,
  snapshotAt,
  isLoading,
  onRefresh,
  isSaving,
  isSyncing,
  label,
  onLabelChange,
  onSave,
  onSelectDocumentRef,
  onSync,
  onSyncLevelChange,
  onUrlChange,
  parsedUrl,
  selectedDocumentRefId,
  syncLevel,
  url,
}: {
  documentRefs: OnshapeDocumentRefRecord[];
  estimate: OnshapeSyncEstimate | null;
  estimateError: string | null;
  snapshotAt?: string;
  isLoading: boolean;
  onRefresh: () => void;
  isSaving: boolean;
  isSyncing: boolean;
  label: string;
  onLabelChange: (value: string) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onSelectDocumentRef: (value: string) => void;
  onSync: () => void;
  onSyncLevelChange: (value: SyncLevel) => void;
  onUrlChange: (value: string) => void;
  parsedUrl: OnshapeUrlParseResult | null;
  selectedDocumentRefId: string;
  syncLevel: SyncLevel;
  url: string;
}) {
  const busy = isSyncing || isLoading || isSaving;
  const missingAssembly = (syncLevel === "bom" || syncLevel === "deep_release") &&
    !!estimate?.warnings.includes("missing_element_id");
  const immutable = parsedUrl?.referenceType === "version" || parsedUrl?.referenceType === "microversion";

  return (
    <div className="cad-grid cad-grid-two">
      <article className="cad-card cad-sync-card">
        <h3>Sync Onshape</h3>
        <label className="cad-field">
          <span>Saved reference</span>
          <select disabled={busy} value={selectedDocumentRefId} onChange={(event) => onSelectDocumentRef(event.target.value)}>
            <option value="">Select a saved Onshape link</option>
            {documentRefs.map((ref) => <option key={ref.id} value={ref.id}>{ref.label}</option>)}
          </select>
        </label>
        <label className="cad-field">
          <span>Sync level</span>
          <select disabled={busy} value={syncLevel} onChange={(event) => onSyncLevelChange(event.target.value as SyncLevel)}>
            {syncLevels.map((level) => <option key={level.value} value={level.value}>{level.label}</option>)}
          </select>
        </label>
        {selectedDocumentRefId ? (
          <p>Snapshot checked · {snapshotAt ? new Date(snapshotAt).toLocaleString() : "None yet"}</p>
        ) : null}
        <div role="status">
          {estimateError ? <p className="cad-warning-copy">{estimateError}</p> : null}
          {!busy && !estimate && selectedDocumentRefId && !estimateError ? <p>Checking call estimate…</p> : null}
          {estimate ? (
            <p>{syncAction(estimate)} · {estimate.callsEstimated} API {estimate.callsEstimated === 1 ? "call" : "calls"}</p>
          ) : null}
          {estimate && !estimate.budgetAllowsSync ? (
            <p className="cad-warning-copy">{budgetNotice(estimate)}</p>
          ) : null}
          {estimate?.referenceType === "workspace" && syncLevel === "deep_release" ? (
            <p className="cad-warning-copy">Use a fixed Onshape version for release review.</p>
          ) : null}
          {missingAssembly ? <p className="cad-warning-copy">Select an assembly link or choose Shallow Sync.</p> : null}
        </div>
        <button className="primary-action" disabled={busy || !estimate?.budgetAllowsSync || missingAssembly || !!estimateError} onClick={onSync} type="button">
          {isSyncing ? "Syncing…" : "Run sync"}
        </button>
        <button className="secondary-action" disabled={busy} onClick={onRefresh} type="button">
          {isLoading ? "Refreshing…" : "Refresh status"}
        </button>
      </article>
      <form className="cad-card cad-link-card" onSubmit={onSave}>
        <h3>Paste document or assembly URL</h3>
        <label className="cad-field">
          <span>Label</span>
          <input value={label} onChange={(event) => onLabelChange(event.target.value)} placeholder="Robot master assembly" />
        </label>
        <label className="cad-field">
          <span>Onshape URL</span>
          <textarea value={url} onChange={(event) => onUrlChange(event.target.value)} placeholder="https://cad.onshape.com/documents/..." rows={4} />
        </label>
        <button className="primary-action" disabled={!parsedUrl?.ok || busy} type="submit">
          {isSaving ? "Saving link..." : "Save link"}
        </button>
      </form>

      <article className="cad-card cad-preview-card">
        <h3>{parsedUrl?.ok ? "Ready to store" : "Waiting for a valid Onshape URL"}</h3>
        <dl className="cad-key-values">
          <PreviewRow label="documentId" value={parsedUrl?.documentId} />
          <PreviewRow label="workspaceId" value={parsedUrl?.workspaceId} />
          <PreviewRow label="versionId" value={parsedUrl?.versionId} />
          <PreviewRow label="microversionId" value={parsedUrl?.microversionId} />
          <PreviewRow label="elementId" value={parsedUrl?.elementId} />
          <PreviewRow label="Reference" value={parsedUrl?.referenceType} />
          <PreviewRow label="Immutable" value={parsedUrl ? (immutable ? "yes" : "no") : "unknown"} />
        </dl>
        {parsedUrl?.errors.length ? <p className="cad-warning-copy">{parsedUrl.errors.join(" ")}</p> : null}
      </article>

    </div>
  );
}
