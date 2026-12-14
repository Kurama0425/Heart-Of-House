export type BatchSource = {
  yield_quantity: string;
  ingredients?: { ingredient_id: string; name?: string; quantity: string; unit: string; original_quantity?: string | null; original_unit?: string | null }[];
  costing?: { batch_cost: string | null };
};

/** Read-only estimates from saved original measures and the unrounded API cost. */
export function planBatch(recipe: BatchSource, targetYield: string) {
  if (!/^\d+(?:\.\d{1,4})?$/.test(targetYield.trim())) return null;
  const target = Number(targetYield), savedYield = Number(recipe.yield_quantity);
  if (!Number.isFinite(target) || target < 0.0001 || target > 99999999.9999 || !Number.isFinite(savedYield) || savedYield <= 0 || !recipe.ingredients?.length) return null;
  if (recipe.ingredients.some(line => (line.original_quantity == null) !== (line.original_unit == null))) return null;
  const factor = target / savedYield;
  const lines = recipe.ingredients.map(line => ({
    ingredient_id: line.ingredient_id, name: line.name,
    quantity: Number(line.original_quantity ?? line.quantity) * factor,
    unit: line.original_unit ?? line.unit
  }));
  if (lines.some(line => !Number.isFinite(line.quantity) || line.quantity <= 0 || !line.unit.trim())) return null;
  const rawCost = recipe.costing?.batch_cost;
  const savedCost = rawCost == null || !rawCost.trim() ? NaN : Number(rawCost);
  const scaledCost = savedCost * factor;
  const batchCost = Number.isFinite(scaledCost) && savedCost >= 0 ? String(scaledCost) : null;
  return { lines, batchCost };
}

export function formatPlannedQuantity(quantity: number): string {
  if (quantity > 0 && quantity < 0.0001) return '<0.0001';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(quantity);
}
