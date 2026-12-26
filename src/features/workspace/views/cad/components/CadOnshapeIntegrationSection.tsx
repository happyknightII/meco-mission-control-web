import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import {
  createOnshapeDocumentRef,
  createOnshapeOAuthAuthorizationUrl,
  fetchOnshapeImportEstimate,
  fetchOnshapeOverview,
  runOnshapeImport,
} from "../api/onshapeCadApi";
import type { CatalogReview } from "./CadRevisionImpact";
import { useCadComparison } from "../hooks/useCadComparison";
import { CadSnapshotDiffPanel } from "./CadSnapshotDiffPanel";
import { CadDataPanels } from "./CadDataPanels";
import { CadLinkSyncPanel } from "./CadLinkSyncPanel";
import { CadMeetingAutomation } from "./CadMeetingAutomation";
import { CadStatusPanels } from "./CadStatusPanels";
import { CadSyncHistoryPanel } from "./CadSyncHistoryPanel";
import type {
  OnshapeOverview,
  OnshapeSyncEstimate,
  SyncLevel
} from "../model/onshapeCadTypes";
import { parseOnshapeUrl } from "../model/onshapeUrlParser";
import { defaultOnshapeOverview, getScopedDocumentRefs, resolveSelectedDocumentRefId } from "../model/onshapeIntegrationState";

export function CadOnshapeIntegrationSection({
  catalog,
  projectId,
  seasonId,
}: {
  catalog?: CatalogReview;
  projectId?: string | null;
  seasonId?: string | null;
}) {
  const [overview, setOverview] = useState<OnshapeOverview>(defaultOnshapeOverview);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("Robot master assembly");
  const [selectedDocumentRefId, setSelectedDocumentRefId] = useState("");
  const [syncLevel, setSyncLevel] = useState<SyncLevel>("bom");
  const [message, setMessage] = useState<string | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConnectingOAuth, setIsConnectingOAuth] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [syncEstimate, setSyncEstimate] = useState<OnshapeSyncEstimate | null>(null);
  const overviewRequestIdRef = useRef(0);

  const parsedUrl = useMemo(() => (url.trim() ? parseOnshapeUrl(url.trim()) : null), [url]);
  const scopedDocumentRefs = useMemo(
    () => getScopedDocumentRefs(overview.documentRefs, projectId, seasonId),
    [overview.documentRefs, projectId, seasonId],
  );
  const selectedDocumentRef = scopedDocumentRefs.find((ref) => ref.id === selectedDocumentRefId) ?? null;
  const documentRefId = selectedDocumentRef?.id;
  const snapshots = useCadComparison(overview, documentRefId);
  const estimate = syncEstimate?.documentRefId === documentRefId && syncEstimate?.syncLevel === syncLevel
    ? syncEstimate : null;
  const latestSnapshot = overview.snapshots.find(snapshot => snapshot.onshapeDocumentRefId === documentRefId &&
    (syncLevel === "shallow" || syncLevel === "link_only" || snapshot.hasBom !== false));

  const loadOverview = useCallback(async () => {
    const requestId = overviewRequestIdRef.current + 1;
    overviewRequestIdRef.current = requestId;
    setIsLoading(true);
    try {
      const nextOverview = await fetchOnshapeOverview();
      if (overviewRequestIdRef.current !== requestId) {
        return;
      }

      const nextDocumentRefs = getScopedDocumentRefs(nextOverview.documentRefs, projectId, seasonId);
      setOverview(nextOverview);
      setOverviewError(null);
      setSelectedDocumentRefId((current) => resolveSelectedDocumentRefId(current, nextDocumentRefs));
    } catch (error) {
      if (overviewRequestIdRef.current !== requestId) {
        return;
      }

      const errorMessage = error instanceof Error ? error.message : String(error);
      setOverviewError(errorMessage);
    } finally {
      if (overviewRequestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, [projectId, seasonId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    setSyncEstimate(null);
    setEstimateError(null);
    if (!documentRefId || isLoading || isSyncing || overviewError) return;
    let current = true;
    fetchOnshapeImportEstimate({ documentRefId, syncLevel }).then(
      ({ item }) => { if (current) setSyncEstimate(item); },
      () => { if (current) setEstimateError("Call estimate unavailable. Refresh before syncing."); },
    );
    return () => { current = false; };
  }, [documentRefId, syncLevel, isLoading, isSyncing, overviewError, overview]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!parsedUrl?.ok) {
      setMessage("Paste a valid Onshape document URL first.");
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const response = await createOnshapeDocumentRef({
        url: parsedUrl.originalUrl,
        label,
        projectId,
        seasonId,
      });
      await loadOverview();
      setSelectedDocumentRefId(response.item.id);
      setMessage(response.warnings.length ? response.warnings.join(" ") : "Onshape link saved without API calls.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSync = async () => {
    if (!documentRefId || !estimate?.budgetAllowsSync || isSyncing || isLoading || overviewError) return;

    setIsSyncing(true);
    setMessage(null);
    try {
      const response = await runOnshapeImport({ documentRefId, syncLevel, maxCalls: estimate.callsEstimated });
      await loadOverview();
      setMessage(
        `Sync ${response.result.status}${response.result.unchanged ? " · No changes" : ""} · ${response.result.callsUsed} API calls · ${response.result.partInstanceCount} instances · ${response.result.warningCount} warnings.`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
      await loadOverview();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConnectOAuth = async () => {
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setMessage("Onshape OAuth2 popup was blocked. Allow popups for this site, then try connecting again.");
      return;
    }

    popup.opener = null;
    setIsConnectingOAuth(true);
    setMessage(null);
    try {
      const response = await createOnshapeOAuthAuthorizationUrl();
      popup.location.href = response.authorizationUrl;
      setMessage("Onshape OAuth2 authorization opened in a new tab. Return here after approving access.");
    } catch (error) {
      popup.close();
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsConnectingOAuth(false);
    }
  };

  return (
    <section className="cad-onshape-section">
      {message ? <div className="cad-message" role="status">{message}</div> : null}

      <CadLinkSyncPanel
        documentRefs={scopedDocumentRefs}
        isSaving={isSaving}
        estimate={estimate}
        estimateError={estimateError ?? overviewError}
        snapshotAt={latestSnapshot?.checkedAt ?? latestSnapshot?.createdAt}
        onRefresh={loadOverview}
        isLoading={isLoading}
        isSyncing={isSyncing}
        label={label}
        onLabelChange={setLabel}
        onSave={handleSave}
        onSelectDocumentRef={setSelectedDocumentRefId}
        onSync={handleSync}
        onSyncLevelChange={setSyncLevel}
        onUrlChange={setUrl}
        parsedUrl={parsedUrl}
        selectedDocumentRefId={documentRefId ?? ""}
        syncLevel={syncLevel}
        url={url}
      />

      {projectId && <CadMeetingAutomation key={projectId} projectId={projectId} documentRefs={scopedDocumentRefs} />}

      <CadStatusPanels
        overview={overview}
        overviewError={overviewError}
        isConnectingOAuth={isConnectingOAuth}
        onConnectOAuth={handleConnectOAuth}
      />

      <CadSyncHistoryPanel overview={overview} />

      {documentRefId && !overviewError && (!snapshots ? <p role="status">Reading saved snapshots…</p> :
        snapshots.current && snapshots.comparison ? <CadDataPanels overview={snapshots.current}>
          <CadSnapshotDiffPanel overview={snapshots.comparison} catalog={catalog} />
        </CadDataPanels> : <p role="alert">Could not compare saved snapshots. Refresh to retry.</p>)}
    </section>
  );
}
