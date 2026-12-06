import { FormEvent, useEffect, useRef, useState } from "react";
import { request } from "./request";

type Problem = { file: string; row: number | null; code: string; message: string };
type Plan = {
  ingredients: { name: string; purchase_quantity: number; purchase_unit: string; purchase_price: number | null }[];
  recipes: { name: string; instructions: string; yield_quantity: number; yield_unit: string; ingredients: {
    ingredient_name: string; original_quantity: number; original_unit: string; quantity: number; unit: string;
  }[] }[];
  errors: Problem[]; warnings: Problem[]; skipped_ingredients: number;
};
type Result = { import_id: string | null; status: string; can_commit?: boolean; expires_at?: string; preview?: Plan };

export function ImportPreview({ apiUrl, restaurantId, onPreviewed }: {
  apiUrl: string; restaurantId: string; onPreviewed: () => void;
}) {
  const [ingredients, setIngredients] = useState<File | null>(null);
  const [recipes, setRecipes] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { generation.current++; controller.current?.abort(); }, [apiUrl, restaurantId]);
  function changed() { generation.current++; setResult(null); setError(""); }
  async function preview(event: FormEvent) {
    event.preventDefault();
    const current = ++generation.current;
    setPending(true); setError(""); setResult(null);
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
      if (data.status !== "committed" && (!data.preview || !Array.isArray(data.preview.errors) || !Array.isArray(data.preview.warnings))) {
        throw new Error("Unexpected CSV preview response. Retry the preview.");
      }
      if (current === generation.current) { setResult(data); onPreviewed(); }
    } catch (failure) {
      if (current === generation.current) setError(failure instanceof Error ? failure.message : "Unable to preview CSV files");
    } finally { if (current === generation.current) setPending(false); }
  }
  function problems(items: Problem[], label: string) {
    return items.length > 0 && <div><h3>{label}</h3><ul>{items.map((item, index) => <li key={index}>
      {item.file}{item.row === null ? "" : ` row ${item.row}`} · {item.code}: {item.message}
    </li>)}</ul></div>;
  }
  return <section id="import-preview" className="ingredient-panel" aria-labelledby="import-preview-heading">
    <p className="eyebrow">Recipe binder</p><h2 id="import-preview-heading">Preview CSV import</h2>
    <p>Check ingredient purchases and recipe measurements before importing. This screen saves a preview only; it never adds kitchen records.</p>
    <p>Choose either or both UTF-8 CSV files, up to 750,000 bytes each. Blank purchase prices mean unknown; 0 means free. Names match without case or extra spaces. Existing purchases are never overwritten.</p>
    <details><summary>CSV column guide</summary>
      <p>Ingredients (up to 1,000 rows): <code>name,purchase_unit,purchase_quantity,purchase_price</code></p>
      <p>Recipes (up to 5,000 ingredient rows, 200 recipes): <code>recipe_name,instructions,yield_quantity,yield_unit,ingredient_name,quantity,unit</code></p>
      <p>Repeat recipe details on each ingredient row. Use decimal quantities; fractions and incompatible units are reported for correction. Photos, PDFs and Excel workbooks are not supported.</p>
    </details>
    <form onSubmit={preview}><fieldset disabled={pending}>
      <legend>Choose CSV files</legend>
      <label>Ingredient CSV <input type="file" accept=".csv,text/csv" onChange={event => { changed(); setIngredients(event.target.files?.[0] ?? null); }} /></label>
      <label>Recipe CSV <input type="file" accept=".csv,text/csv" onChange={event => { changed(); setRecipes(event.target.files?.[0] ?? null); }} /></label>
      <button type="submit" disabled={!ingredients && !recipes}>{pending ? "Previewing…" : "Preview files"}</button>
    </fieldset></form>
    {error && <p role="alert">{error}</p>}
    {result?.status === "committed" && <p role="status">These files were already imported. Review their saved receipt in import history. No duplicate records were added.</p>}
    {result?.preview && <div aria-label="CSV preview result">
      <p role="status">{result.can_commit === true && !result.preview.errors.length ? "Preview ready for review. No kitchen records added." : "Preview has errors. Correct the files and preview again."}</p>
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
      <p>Import confirmation is not available on this screen yet. Keep the source files; previewing does not import them.</p>
    </div>}
  </section>;
}
