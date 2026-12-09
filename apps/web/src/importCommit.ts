export type ImportProblem = { file: string; row: number | null; code: string; message: string };
export type ImportSummary = {
  imported_ingredients: number; imported_recipes: number; skipped_ingredients: number;
  ingredients: { ingredient_id: string; name: string }[];
  recipes: { recipe_id: string; name: string }[];
  warnings: ImportProblem[];
};
export type ImportReceipt = { import_id: string; status: "committed"; summary: ImportSummary };
export function isImportReceipt(value: unknown): value is ImportReceipt {
  const data = value as ImportReceipt | null;
  const summary = data?.summary;
  return data?.status === "committed" && typeof data.import_id === "string" && !!data.import_id && !!summary &&
    [summary.imported_ingredients, summary.imported_recipes, summary.skipped_ingredients].every(n => Number.isInteger(n) && n >= 0) &&
    Array.isArray(summary.ingredients) && summary.ingredients.every(item => typeof item?.ingredient_id === "string" && typeof item.name === "string") &&
    Array.isArray(summary.recipes) && summary.recipes.every(item => typeof item?.recipe_id === "string" && typeof item.name === "string") &&
    summary.imported_ingredients === summary.ingredients.length && summary.imported_recipes === summary.recipes.length &&
    Array.isArray(summary.warnings) && summary.warnings.every(item => typeof item?.message === "string" && typeof item.file === "string" && typeof item.code === "string" && (item.row === null || Number.isInteger(item.row)));
}
export class ImportConflict extends Error {}
// Confirmation needs the HTTP status: only a definitive conflict permits replacing
// the plan. A lost or malformed response must retain the same idempotency ID.
export async function commitImport(url: string, signal: AbortSignal): Promise<ImportReceipt> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }), signal });
  const data = await response.json().catch(() => { throw new Error("Confirmation response could not be read. Retry the same import reference."); });
  if (!response.ok) {
    const message = typeof data?.error === "string" ? data.error : "Confirmation unavailable. Retry the same import reference.";
    if (response.status === 409) throw new ImportConflict(message);
    throw new Error(message);
  }
  if (!isImportReceipt(data)) throw new Error("Confirmation receipt is incomplete. Retry the same import reference.");
  return data;
}
