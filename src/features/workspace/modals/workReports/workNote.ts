import type { TaskRecord } from "@/types/recordsExecution";

// Only infer elapsed time from an explicit opening duration or "spent ...".
export function noteMinutes(notes: string) {
  const durations = [...notes.matchAll(/\b(\d+)\s*(minutes?|mins?|m|hours?|hrs?|h)\b/gi)];
  if (durations.length !== 1) return "";
  const [match] = durations;
  const before = notes.slice(0, match.index).trim();
  const after = notes.slice(match.index + match[0].length);
  if (before ? !/^(?:i\s+|we\s+)?spent$/i.test(before) : !/^\s*(?:$|[,:–—-])/u.test(after)) return "";
  const minutes = Number(match[1]) * (/^h/i.test(match[2]) ? 60 : 1);
  return minutes > 0 && minutes <= 1440 ? String(minutes) : "";
}

export function suggestedAction(notes: string, qa: boolean, task: boolean) {
  const parts = /\b(?:waiting (?:on|for)|out of|missing|need(?:s)? to order|order more|short of)\b[^.!?\n]*\b(?:parts?|bearings?|motors?|screws?|bolts?|nuts?|washers?|belts?|gears?|stock|material|hardware|connectors?|wire|wheels?|batter(?:y|ies))\b/i.test(notes);
  const review = qa && /\b(qa|inspect|inspection|review)\b/i.test(notes);
  if (parts) return review ? "both" : "parts";
  if (/\b(help|blocked|stuck|waiting (?:on|for))\b/i.test(notes)) return "help";
  if (review) return "qa";
  if (task && /\b(next|todo|follow[ -]?up)\b/i.test(notes)) return "task";
  return null;
}

export function mentionedTask(notes: string, tasks: readonly TaskRecord[]) {
  const words = (text: string) => " " + text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const note = words(notes);
  const matches = tasks.filter(task => task.status !== "complete" && task.status !== "unrecorded" &&
    task.title.trim().length >= 4 && note.includes(words(task.title)));
  return matches.length === 1 ? matches[0] : undefined;
}
