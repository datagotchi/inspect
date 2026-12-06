export interface GraphExpressionOptions {
  includeParents: boolean;
  includeChildren: boolean;
  includeEvidence: boolean;
  includeNodeType: boolean;
}

export function parseBooleanParam(value: string | null): boolean {
  if (!value) return false;
  return ["1", "true", "yes"].includes(value.trim().toLowerCase());
}

export function parseBoundedInt(
  value: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === null || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

export function escapeLikePattern(input: string): string {
  return input.replace(/[%_\\]/g, "\\$&");
}

export function buildGraphExpression({
  includeParents,
  includeChildren,
  includeEvidence,
  includeNodeType,
}: GraphExpressionOptions): string {
  const relations: string[] = [];

  if (includeParents) {
    relations.push("parents.parentInsight");
  }
  if (includeChildren) {
    relations.push("children.childInsight.evidence");
  }
  if (includeEvidence) {
    relations.push("evidence");
  }
  if (includeNodeType) {
    relations.push("nodeType");
  }

  return `[${relations.join(", ")}]`;
}
