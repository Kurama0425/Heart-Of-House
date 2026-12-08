import { useEffect, useState } from "react";
import { request } from "./request";
import { importPreviewExpired } from "./importExpiry";

import type { ImportSummary } from "./importCommit";

type Batch = {
  import_id: string; status: string; created_at: string; expires_at: string;
  committed_at: string | null; summary: ImportSummary | null;
};

export function ImportHistory({ apiUrl, restaurantId, revision = 0, onReview, reviewBlocked = false }: { apiUrl: string; restaurantId: string; revision?: number; onReview: (id: string) => void; reviewBlocked?: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [refresh, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true); setError(""); setBatches([]); setNow(Date.now());
    request(`${apiUrl}/api/v1/restaurants/${restaurantId}/imports`, { signal: controller.signal })
      .then(data => {
        if (!Array.isArray(data.imports)) throw new Error("Unexpected import history response");
        if (active) setBatches(data.imports);
      })
      .catch(error => { if (active) setError(error instanceof Error ? error.message : "Unable to load imports"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [apiUrl, restaurantId, revision, refresh]);
  return <section id="import-history" className="ingredient-panel" aria-labelledby="import-history-heading">
    <p className="eyebrow">Recipe binder</p><h2 id="import-history-heading">Import history</h2>
    <p>Latest 100 saved previews and receipts for this kitchen. Previews do not add ingredients or recipes.</p>
    <button type="button" disabled={loading} onClick={() => setRevision(current => current + 1)}>Refresh import history</button>
    {loading ? <p role="status">Loading import history…</p> : error ? <p role="alert">{error}</p> : !batches.length ? <p>No imports recorded for this kitchen.</p> :
      <ul>{batches.map(batch => <li key={batch.import_id}>
        <details><summary>{batch.status === "committed" ? "Imported" : importPreviewExpired(batch.expires_at, now) ? "Expired preview" : "Preview"} · {new Date(batch.created_at).toLocaleString()}</summary>
          <p>Reference: {batch.import_id}</p>
          {batch.status !== "committed" && <>
            <p>Preview expires: {new Date(batch.expires_at).toLocaleString()}. No kitchen records saved by this preview.</p>
            {importPreviewExpired(batch.expires_at, now) && <p>This preview has expired. You can review it, then upload the source files for a fresh preview.</p>}
            <button type="button" disabled={reviewBlocked} onClick={() => onReview(batch.import_id)}>Review saved preview</button>
          </>}
          {batch.summary && <>
            <p>{batch.summary.imported_ingredients} ingredients imported · {batch.summary.imported_recipes} recipes imported · {batch.summary.skipped_ingredients} ingredient rows skipped</p>
            <ul>{batch.summary.ingredients.map(item => <li key={item.ingredient_id}>Ingredient: {item.name}</li>)}
              {batch.summary.recipes.map(item => <li key={item.recipe_id}>Recipe: {item.name}</li>)}</ul>
            {!!batch.summary.warnings?.length && <><h3>Receipt warnings</h3><ul>{batch.summary.warnings.map((item, index) => <li key={index}>
              {item.file}{item.row === null ? "" : ` row ${item.row}`} · {item.code}: {item.message}
            </li>)}</ul></>}
          </>}
        </details>
      </li>)}</ul>}
  </section>;
}
