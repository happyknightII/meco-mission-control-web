import { useRevisionSheet } from "../../../modals/assetCatalog/RevisionDispositions";
import type { PartDefinitionRecord } from "@/types/recordsInventory";

export interface CatalogReview {
  parts: ReadonlyMap<string, PartDefinitionRecord | null>;
  open: (part: PartDefinitionRecord) => void;
}

export function CadRevisionImpact({ part, open }: { part: PartDefinitionRecord; open: CatalogReview["open"] }) {
  const { load, data, busy, message } = useRevisionSheet(part.id);
  const preview = data?.preview;
  return <details onToggle={event => {
    if (event.currentTarget === event.target && event.currentTarget.open) void load();
  }}>
    <summary>Check impact · {part.partNumber} · catalog revision {part.revision}</summary>
    {busy && <small role="status">Checking physical parts and jobs…</small>}
    {message && <small role="alert">{message}</small>}
    {data && !preview && <small>Ask a team lead for the revision preview.</small>}
    {preview && (preview.revision !== part.revision
      ? <small role="alert">The catalog revision changed. Refresh before review.</small>
      : <>
        <small>{preview.targets.length} affected parts or jobs if this catalog revision changes</small>
        {preview.targets.map(target => <div key={target.id}>
          <small>{target.label} · {target.context}</small>
          {target.priorEvidence.map(row => <small key={row.kind + row.id}>{row.kind} · {row.title} · {row.result}</small>)}
        </div>)}
        <button type="button" className="secondary-action" onClick={() => open(part)}>Review catalog part</button>
      </>)}
  </details>;
}
