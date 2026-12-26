import { useContext, useEffect, useState } from "react";
import { WorkspaceSessionExpiry } from "@/features/workspace/shared/WorkspaceSessionExpiry";
import { requestApi } from "@/lib/auth/core/request";
import type { CadSnapshotRecord, OnshapeOverview } from "../model/onshapeCadTypes";

type Graph = Pick<OnshapeOverview, "assemblyNodes" | "partDefinitions" | "partInstances">;

// These reads use the platform's stored snapshots. They never call Onshape.
async function readGraph(overview: OnshapeOverview, snapshot: CadSnapshotRecord, signal: AbortSignal, expire?: () => void): Promise<Graph> {
  if (overview.latestSnapshot?.id === snapshot.id) return overview;
  const query = new URLSearchParams({ documentRefId: snapshot.onshapeDocumentRefId, snapshotId: snapshot.id });
  const [tree, parts] = await Promise.all([
    requestApi<{ snapshotId: string; items: Graph["assemblyNodes"] }>(`/onshape/cad-tree?${query}`, { signal }, expire),
    requestApi<{ snapshotId: string } & Omit<Graph, "assemblyNodes">>(`/onshape/parts?${query}`, { signal }, expire),
  ]);
  if (tree.snapshotId !== snapshot.id || parts.snapshotId !== snapshot.id) throw Error("Snapshot unavailable");
  return { assemblyNodes: tree.items, partDefinitions: parts.partDefinitions, partInstances: parts.partInstances };
}

export function useCadComparison(overview: OnshapeOverview, documentRefId?: string) {
  const expire = useContext(WorkspaceSessionExpiry);
  const [result, setResult] = useState<{
    source: OnshapeOverview; documentRefId: string; current?: OnshapeOverview; comparison?: OnshapeOverview;
  }>();
  useEffect(() => {
    if (!documentRefId) return;
    const controller = new AbortController();
    const snapshots = overview.snapshots.filter(s => s.onshapeDocumentRefId === documentRefId && s.hasBom !== false);
    const latest = snapshots[0];
    const previous = snapshots.find(s => s.id === latest?.previousSnapshotId);
    const read = (snapshot: CadSnapshotRecord) => readGraph(overview, snapshot, controller.signal, expire);
    const key = { source: overview, documentRefId };
    async function load() {
      const graph = latest ? await read(latest) : { assemblyNodes: [], partDefinitions: [], partInstances: [] };
      const ids = new Set(snapshots.map(s => s.id));
      const current = { ...overview, assemblyNodes: graph.assemblyNodes, partDefinitions: graph.partDefinitions,
        partInstances: graph.partInstances, snapshots, latestSnapshot: latest ?? null,
        warnings: overview.warnings.filter(w => w.snapshotId && ids.has(w.snapshotId)) };
      if (latest?.previousSnapshotId && !previous) throw Error("Missing baseline");
      const prior = previous && await read(previous);
      const comparison = prior ? { ...current,
        assemblyNodes: [...current.assemblyNodes, ...prior.assemblyNodes],
        partDefinitions: [...current.partDefinitions, ...prior.partDefinitions],
        partInstances: [...current.partInstances, ...prior.partInstances],
      } : current;
      if (!controller.signal.aborted) setResult({ ...key, current, comparison });
    }
    void load().catch(() => { if (!controller.signal.aborted) setResult(key); });
    return () => controller.abort();
  }, [documentRefId, overview, expire]);
  return result?.source === overview && result.documentRefId === documentRefId ? result : undefined;
}
