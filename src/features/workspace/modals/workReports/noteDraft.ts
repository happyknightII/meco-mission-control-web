export type NoteDraft =
  | { kind: "task" | "part" | "material" | "tool"; title: string }
  | { kind: "purchase"; title: string; quantity?: number }
  | { kind: "document"; title: string; uri: string };

// Only offer a switch for a single explicit request. Never split a work report into writes.
export function noteDraft(input: string, canManageTasks: boolean): NoteDraft | null {
  const text = input.trim();
  if (/[\r\n]/.test(text)) return null;
  const request = text.match(/^(?:please\s+)?(task|todo|remind me to|buy|order|(?:new |add )?(?:material|tool|part)|document|doc)(?:\s*:\s*|\s+)(.+)$/i);
  if (!request) return null;
  const action = request[1].toLowerCase().replace(/^(new|add) /, "");
  const title = request[2].trim();
  if (/^(?:not|never|don't|do not)\b/i.test(title)) return null;
  switch (action) {
    case "tool":
    case "part":
    case "material":
      return { kind: action, title };
    case "order":
    case "buy": {
      // Keep dimensions and numeric part names intact unless the count is explicit.
      const count = title.match(/^([1-9]\d*)[x×]\s+(.+)$/i) ??
        title.match(/^([1-9]\d*)\s+(?![x×]\s*\d|mm\b|cm\b|inch(?:es)?\b)([a-z].*)$/i);
      if (!count || !Number.isSafeInteger(Number(count[1]))) return { kind: "purchase", title };
      return { kind: "purchase", title: count[2], quantity: Number(count[1]) };
    }
    case "document":
    case "doc": {
      const link = title.match(/^(.+?)\s+(https:\/\/\S+)$/i);
      if (!link || !URL.canParse(link[2])) return null;
      const url = new URL(link[2]);
      if (url.username || url.password) return null;
      return { kind: "document", title: link[1], uri: link[2] };
    }
    default:
      return canManageTasks ? { kind: "task", title } : null;
  }
}
