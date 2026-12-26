import { useContext, useEffect, useMemo, useState } from "react";
import { WorkspaceSessionExpiry } from "@/features/workspace/shared/WorkspaceSessionExpiry";
import { requestApi } from "@/lib/auth/core/request";
import { getLocalWorkspaceMode } from "@/lib/localWorkspace/session";
import type { MaterialRecord } from "@/types/recordsInventory";

interface Balance { id: string; onHand: number | null; held: number }
export type PlanningMaterial = MaterialRecord & { held: number | null };

// One stock read for the table, reorder review and build planner. Never mix a new count with stale holds.
export function useMaterialAvailability(items: MaterialRecord[], tools: boolean) {
  const expire = useContext(WorkspaceSessionExpiry);
  const remote = !tools && !getLocalWorkspaceMode() && items.length > 0;
  const [result, setResult] = useState<{ items: MaterialRecord[]; stock?: Map<string, Balance>; error?: string }>();
  useEffect(() => {
    if (!remote) return;
    const controller = new AbortController();
    void requestApi<{ stock: Balance[] }>("/event-spares/stock", { signal: controller.signal }, expire).then(
      ({ stock }) => {
        if (!controller.signal.aborted) setResult({ items, stock: new Map(stock.map(row => [row.id, row])) });
      },
      () => {
        if (!controller.signal.aborted) setResult({ items, error: "Event holds unavailable. Refresh to check stock before ordering." });
      },
    );
    return () => controller.abort();
  }, [remote, items, expire]);
  const current = remote && result?.items === items ? result : undefined;
  const materials = useMemo<PlanningMaterial[]>(() => items.map(item => {
    if (!remote) return { ...item, held: 0 };
    const balance = current?.stock?.get(item.id);
    return { ...item, onHandQuantity: balance ? balance.onHand : item.onHandQuantity, held: balance?.held ?? null };
  }), [current, items, remote]);
  return { materials, error: current?.error };
}
