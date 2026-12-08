import { FormEvent, useEffect, useRef, useState } from "react";
import { request } from "./request";
import { importPreviewExpired } from "./importExpiry";
import { commitImport, ImportConflict, isImportReceipt } from "./importCommit";
import type { ImportReceipt } from "./importCommit";

type Problem = { file: string; row: number | null; code: string; message: string };
type Plan = {
  ingredients: { name: string; purchase_quantity: number; purchase_unit: string; purchase_price: number | null }[];
  recipes: { name: string; instructions: string; yield_quantity: number; yield_unit: string; ingredients: {
    ingredient_name: string; original_quantity: number; original_unit: string; quantity: number; unit: string;
  }[] }[];
  errors: Problem[]; warnings: Problem[]; skipped_ingredients: number;
};
type Result = { import_id: string | null; status: string; can_commit?: boolean; expires_at?: string; expired?: boolean; preview?: Plan };

export function ImportPreview({ apiUrl, restaurantId, onPreviewed, onImported, reviewRequest, onBlockedChange }: {
  apiUrl: string; restaurantId: string; onPreviewed: () => void; onImported: () => void;
  reviewRequest?: { id: string; restaurantId: string; revision: number } | null; onBlockedChange: (blocked: boolean) => void;
}) {
  const [now, setNow] = useState(Date.now);
  const [fileRevision, setFileRevision] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const storageKey = `hoh:pending-import:${apiUrl}:${restaurantId}`;
  const [commitId, setCommitId] = useState(() => {
    try { const id = localStorage.getItem(storageKey) ?? ""; return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : ""; }
    catch { return ""; }
  });
  const [receipt, setReceipt] = useState<ImportReceipt | null>(null);
  const [needsPreview, setNeedsPreview] = useState(false);
  const [ingredients, setIngredients] = useState<File | null>(null);
  const [recipes, setRecipes] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { generation.current++; controller.current?.abort(); }, [apiUrl, restaurantId]);
  useEffect(() => { onBlockedChange(pending || !!commitId); }, [pending, commitId, onBlockedChange]);
  // Only an explicit history selection starts this read; completing it never posts.
  useEffect(() => {
    if (!reviewRequest || reviewRequest.restaurantId !== restaurantId || pending || commitId) return;
    const current = ++generation.current;
    const abort = new AbortController(); controller.current = abort;
    setPending(true); setError(""); setResult(null); setReceipt(null); setNeedsPreview(false);
    setIngredients(null); setRecipes(null); setFileRevision(current => current + 1);
    request(`${apiUrl}/api/v1/restaurants/${restaurantId}/imports/${reviewRequest.id}`, { signal: abort.signal })
      .then((data: Result) => {
        validateResult(data);
        if (current === generation.current) {
          if (isImportReceipt(data)) { setReceipt(data); onImported(); }
          else setResult(data);
          document.getElementById("import-preview")?.scrollIntoView({ behavior: "smooth" });
        }
      })
      .catch(failure => { if (current === generation.current) setError(failure instanceof Error ? failure.message : "Unable to review saved preview"); })
      .finally(() => { if (current === generation.current) setPending(false); });
    return () => { generation.current++; abort.abort(); };
  }, [reviewRequest, apiUrl, restaurantId]);
  function validateResult(data: Result) {
    if (data?.status === "committed") {
      if (!isImportReceipt(data)) throw new Error("Import receipt is incomplete. Refresh import history.");
    } else if (!data?.preview || !Array.isArray(data.preview.errors) || !Array.isArray(data.preview.warnings) || !Array.isArray(data.preview.ingredients) || !Array.isArray(data.preview.recipes)) {
      throw new Error("Unexpected CSV preview response. Retry the preview.");
    }
  }
  const expired = result?.expired === true || importPreviewExpired(result?.expires_at, now);
  function changed() { generation.current++; setResult(null); setReceipt(null); setNeedsPreview(false); setError(""); }
  async function preview(event: FormEvent) {
    event.preventDefault();
    if (pending || commitId) return;
    const current = ++generation.current;
    setPending(true); setError(""); setResult(null); setReceipt(null); setNeedsPreview(false);
    const abort = new AbortController(); controller.current = abort;
    try {
      const files = [ingredients, recipes].filter((file): file is File => file !== null);
      if (!files.length) throw new Error("Choose at least one CSV file.");
      if (files.some(file => file.size > 750000)) throw new Error("Each CSV must be at most 750,000 UTF-8 bytes.");
      const body = {
        ...(ingredients ? { ingredients_csv: await ingredients.text() } : {}),
        ...(recipes ? { recipes_csv: await recipes.text() } : {})
      };
      if (current !== generation.current) return;
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/imports/preview`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: abort.signal
      }) as Result;
      validateResult(data);
      if (current === generation.current) {
        if (isImportReceipt(data)) { setReceipt(data); onImported(); }
        else { setResult(data); onPreviewed(); }
      }
    } catch (failure) {
      if (current === generation.current) setError(failure instanceof Error ? failure.message : "Unable to preview CSV files");
    } finally { if (current === generation.current) setPending(false); }
  }
  function forgetPending(id: string) {
    try { if (localStorage.getItem(storageKey) === id) localStorage.removeItem(storageKey); } catch { /* Retrying a stored receipt remains idempotent. */ }
  }
  async function confirm() {
    if (pending) return;
    if (!commitId && (result?.expired === true || importPreviewExpired(result?.expires_at))) { setNeedsPreview(true); setError("Preview expired. Choose the source CSV files and request a fresh preview."); return; }
    const id = commitId || (result?.can_commit === true && !result.preview?.errors.length && !needsPreview && !expired ? result.import_id : null);
    if (!id) return;
    const current = ++generation.current;
    const abort = new AbortController(); controller.current = abort;
    setPending(true); setError("");
    try {
      // Persist before sending: reload/kitchen switches can recover the same ID.
      try { localStorage.setItem(storageKey, id); }
      catch { throw new Error("Unable to remember this import reference. Enable browser storage before confirming."); }
      setCommitId(id);
      const saved = await commitImport(`${apiUrl}/api/v1/restaurants/${restaurantId}/imports/${id}/commit`, abort.signal);
      forgetPending(id);
      if (current === generation.current) { setReceipt(saved); setResult(null); setCommitId(""); onImported(); }
    } catch (failure) {
      if (current === generation.current) {
        if (failure instanceof ImportConflict) { forgetPending(id); setCommitId(""); setNeedsPreview(true); }
        setError(failure instanceof Error ? failure.message : "Confirmation unavailable. Retry the same import reference.");
      }
    } finally { if (current === generation.current) setPending(false); }
  }
  function problems(items: Problem[], label: string) {
    return items.length > 0 && <div><h3>{label}</h3><ul>{items.map((item, index) => <li key={index}>
      {item.file}{item.row === null ? "" : ` row ${item.row}`} · {item.code}: {item.message}
    </li>)}</ul></div>;
  }
  return <section id="import-preview" className="ingredient-panel" aria-labelledby="import-preview-heading">
    <p className="eyebrow">Recipe binder</p><h2 id="import-preview-heading">Preview CSV import</h2>
    <p>Check ingredient purchases and recipe measurements, then choose Confirm import to add the reviewed records. Previewing alone adds no kitchen records.</p>
    <p>Choose either or both UTF-8 CSV files, up to 750,000 bytes each. Blank purchase prices mean unknown; 0 means free. Names match without case or extra spaces. Existing purchases are never overwritten.</p>
    <details><summary>CSV column guide</summary>
      <p>Ingredients (up to 1,000 rows): <code>name,purchase_unit,purchase_quantity,purchase_price</code></p>
      <p>Recipes (up to 5,000 ingredient rows, 200 recipes): <code>recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit</code></p>
      <p>Repeat recipe details on each ingredient row. Use decimal quantities; fractions and incompatible units are reported for correction. Photos, PDFs and Excel workbooks are not supported.</p>
    </details>
    <form key={fileRevision} onSubmit={preview}><fieldset disabled={pending || !!commitId}>
      <legend>Choose CSV files</legend>
      <label>Ingredient CSV <input type="file" accept=".csv,text/csv" onChange={event => { changed(); setIngredients(event.target.files?.[0] ?? null); }} /></label>
      <label>Recipe CSV <input type="file" accept=".csv,text/csv" onChange={event => { changed(); setRecipes(event.target.files?.[0] ?? null); }} /></label>
      <button type="submit" disabled={!ingredients && !recipes}>{pending ? "Previewing…" : "Preview files"}</button>
    </fieldset></form>
    {error && <p role="alert">{error}</p>}
    {commitId && <p role="status">Confirmation needs checking for reference {commitId}. Retry this same reference to retrieve its receipt or complete the import. Keep these files unchanged until resolved.</p>}
    {commitId && <button type="button" disabled={pending} onClick={confirm}>{pending ? "Confirming…" : "Retry confirmation"}</button>}
    {receipt && <div aria-label="Import receipt"><h3>Import receipt</h3><p role="status">Import confirmed. These records are saved; retrying the same files will not add duplicates.</p>
      <p>Receipt reference: {receipt.import_id}</p>
      <p>{receipt.summary.imported_ingredients} ingredients imported · {receipt.summary.imported_recipes} recipes imported · {receipt.summary.skipped_ingredients} ingredient rows skipped</p>
      <ul>{receipt.summary.ingredients.map(item => <li key={item.ingredient_id}>Ingredient: {item.name} · ID {item.ingredient_id}</li>)}
        {receipt.summary.recipes.map(item => <li key={item.recipe_id}>Recipe: {item.name} · ID {item.recipe_id}</li>)}</ul>
      {problems(receipt.summary.warnings, "Receipt warnings")}
    </div>}
    {result?.preview && <div aria-label="CSV preview result">
      <p role="status">{commitId ? "Reviewed preview. Check the confirmation outcome above." : expired ? "Preview expired. Choose the source CSV files and create a fresh preview; no confirmation is available." : needsPreview ? "A fresh preview is required before confirmation." : result.can_commit === true && !result.preview.errors.length ? "Preview ready for review. No kitchen records added." : "Preview has errors. Correct the files and preview again."}</p>
      {result.import_id && <p>Preview reference: {result.import_id}</p>}
      {result.expires_at && <p>Expires: {new Date(result.expires_at).toLocaleString()}. Catalog changes may require a new preview.</p>}
      {problems(result.preview.errors, "Errors")}{problems(result.preview.warnings, "Warnings")}
      <p>{result.preview.ingredients.length} new ingredients · {result.preview.recipes.length} new recipes · {result.preview.skipped_ingredients} ingredient rows skipped</p>
      <h3>Planned purchases</h3><ul>{result.preview.ingredients.map((item, index) => <li key={index}>
        {item.name}: {item.purchase_quantity} {item.purchase_unit} · {item.purchase_price === null ? "Unknown price" : `$${item.purchase_price.toFixed(2)}`}
      </li>)}</ul>
      <h3>Planned recipes</h3>{result.preview.recipes.map((recipe, index) => <article key={index}>
        <h4>{recipe.name}</h4><p>Yield: {recipe.yield_quantity} {recipe.yield_unit}</p><p style={{ whiteSpace: "pre-wrap" }}>{recipe.instructions}</p>
        <ul>{recipe.ingredients.map((line, lineIndex) => <li key={lineIndex}>
          {line.ingredient_name}: original {line.original_quantity} {line.original_unit} · for costing {line.quantity} {line.unit}
        </li>)}</ul>
      </article>)}
      {result.status === "preview" && result.can_commit === true && !!result.import_id && !result.preview.errors.length && !needsPreview && !expired && !commitId && <>
        <p>Confirming saves this whole batch together. Review warnings and measurements above first. If the catalog changed or this preview expired, request a fresh preview.</p>
        <button type="button" disabled={pending} onClick={confirm}>{pending ? "Confirming…" : "Confirm import"}</button>
      </>}
    </div>}
  </section>;
}
