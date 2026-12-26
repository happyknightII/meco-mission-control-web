import type { CadPartDefinitionRecord as Part } from "./onshapeCadTypes";

// Names are not unique, and a new source revision changes the generated snapshot ID.
function identity(part: Part) {
  const key = part.missionControlExternalKey ? ["external", part.missionControlExternalKey]
    : part.partNumber ? ["number", part.partNumber]
    : part.partId && part.documentId && part.elementId ? ["part", part.documentId, part.elementId, part.partId]
    : null;
  return key && JSON.stringify([...key, part.configuration ?? "default"]);
}

function uniqueParts(parts: Part[]) {
  const index = new Map<string, Part | null>();
  for (const part of parts) {
    const key = identity(part);
    if (key) index.set(key, index.has(key) ? null : part);
  }
  return index;
}

export function createPartDefinitionMatcher(currentParts: Part[], previousParts: Part[]) {
  const current = uniqueParts(currentParts);
  const previous = uniqueParts(previousParts);
  return {
    findPreviousPart(part: Part) {
      const key = identity(part);
      return key && current.get(key) ? previous.get(key) : null;
    },
    hasCurrentPart(part: Part) {
      const key = identity(part);
      return !!(key && previous.get(key) && current.get(key));
    },
  };
}
