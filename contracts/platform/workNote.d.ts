// The platform owns these pure suggestions. Clients supply visible tasks and allowed actions.
export function noteMinutes(notes: string): string;
export function suggestedAction(notes: string, qa: boolean, task: boolean): "both" | "parts" | "help" | "qa" | "task" | null;
export function mentionedTask<T extends { title: string; status: string }>(notes: string, tasks: readonly T[]): T | undefined;
