import { request } from "./request";
import { formatCost } from './recipeCost';
import { RecipeBatchPlan } from './RecipeBatchPlan';
import { FormEvent, useEffect, useRef, useState } from 'react';
type Ingredient = { ingredient_id: string; name: string; purchase_unit: string };
type Line = { ingredient_id: string; quantity: string; unit: string; original_quantity?: string; original_unit?: string; name?: string; line_cost?: string | null };
type Recipe = { recipe_id: string; name: string; instructions: string; yield_quantity: string; yield_unit: string; is_active: boolean; ingredients?: Line[]; costing?: { batch_cost: string | null; portion_cost: string | null } };

export function Recipes({ apiUrl, restaurantId, catalogRevision = 0, onSaved }: { apiUrl: string; restaurantId: string; catalogRevision?: number; onSaved?: () => void }) {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false), [loadRevision, setLoadRevision] = useState(0);
  const mutationPending = useRef(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [search, setSearch] = useState("");
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [detail, setDetail] = useState<Recipe | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [form, setForm] = useState({ name: '', instructions: '', yield_quantity: '1', yield_unit: 'portion' });
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [detailRevision, setDetailRevision] = useState(0);
  const base = `${apiUrl}/api/v1/restaurants/${restaurantId}`;
  useEffect(() => {
    if (!restaurantId) return;
    const controller = new AbortController();
    setLoading(true); setLoadFailed(false); setError(''); setNotice(''); setDetail(null); setRecipes([]); setIngredients([]);
    Promise.all([request(`${base}/ingredients`, { signal: controller.signal }), request(`${base}/recipes${includeArchived ? '?include_archived=true' : ''}`, { signal: controller.signal })]).then(([catalog, saved]) => {
      if (!Array.isArray(catalog?.ingredients) || !Array.isArray(saved?.recipes)) throw new Error('Unexpected recipe catalog response. Retry loading recipes.');
      if (!controller.signal.aborted) {
        setIngredients(catalog.ingredients); setRecipes(saved.recipes);
        setSelectedId(current => saved.recipes.some((recipe: Recipe) => recipe.recipe_id === current) ? current : '');
      }
    }).catch(failure => { if (!controller.signal.aborted) { setLoadFailed(true); setError(failure instanceof Error ? failure.message : 'Unable to load recipes'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [base, restaurantId, catalogRevision, includeArchived, loadRevision]);
  function updateLine(index: number, patch: Partial<Line>) { setLines(current => current.map((line, i) => i === index ? { ...line, ...patch } : line)); }
  async function save(event: FormEvent) {
    event.preventDefault(); if (mutationPending.current || loading || loadFailed) return; mutationPending.current = true; setSaving(true); setError(''); setNotice('');
    try {
      const data = await request(`${base}/recipes${editingId ? `/${editingId}` : ''}`, { method: editingId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, yield_quantity: Number(form.yield_quantity), ingredients: lines.map(i => ({ ingredient_id: i.ingredient_id, quantity: Number(i.quantity), unit: i.unit })) }) });
      setRecipes(current => (editingId ? current.map(r => r.recipe_id === editingId ? data.recipe : r) : [...current, data.recipe]).filter(recipe => includeArchived || recipe.is_active).sort((a,b) => a.name.localeCompare(b.name)));
      const savedId = data.recipe.recipe_id; const wasEditing = !!editingId;
      setForm({ name: '', instructions: '', yield_quantity: '1', yield_unit: 'portion' }); setLines([]); setEditingId(''); setNotice(wasEditing ? 'Recipe updated and food cost recalculated.' : 'Recipe saved. Select it below to see its details.');
      setSelectedId(savedId); setDetailRevision(current => current + 1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save recipe'); }
    finally { mutationPending.current = false; setSaving(false); }
  }
  // Abort old detail requests when selection, restaurant, or component changes.
  useEffect(() => {
    setDetail(null);
    if (!selectedId) return;
    const controller = new AbortController();
    request(`${base}/recipes/${selectedId}`, { signal: controller.signal }).then(data => { if (!controller.signal.aborted) setDetail(data.recipe); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [base, selectedId, detailRevision, catalogRevision, includeArchived, loadRevision]);
  function beginEdit() {
    if (!detail?.ingredients || !detail.is_active || saving || loading || loadFailed) return;
    setForm({ name: detail.name, instructions: detail.instructions, yield_quantity: detail.yield_quantity, yield_unit: detail.yield_unit });
    setLines(detail.ingredients.map(i => ({ ingredient_id: String(i.ingredient_id), quantity: String(i.original_quantity ?? i.quantity), unit: i.original_unit ?? i.unit })));
    setEditingId(detail.recipe_id); setNotice('Editing saved recipe. Make changes above, then save.');
    document.getElementById('recipe-form')?.scrollIntoView({ behavior: 'smooth' });
  }
  async function changeActive(recipe: Recipe, active: boolean) {
    if (mutationPending.current || loading || loadFailed || editingId) return;
    mutationPending.current = true; setSaving(true); setError(''); setNotice('');
    try {
      const data = await request(`${base}/recipes/${recipe.recipe_id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: active }) });
      if (data?.recipe?.recipe_id !== recipe.recipe_id || data.recipe.is_active !== active) throw new Error('Unexpected recipe status response. Refresh this view to check saved status.');
      setRecipes(current => includeArchived || active ? current.map(item => item.recipe_id === recipe.recipe_id ? data.recipe : item) : current.filter(item => item.recipe_id !== recipe.recipe_id));
      if (!includeArchived && !active) { setSelectedId(''); setDetail(null); }
      else setDetailRevision(current => current + 1);
      setNotice(`${recipe.name} ${active ? 'restored' : 'archived'}. Saved instructions and measurements are kept.`); onSaved?.();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to change recipe status'); }
    finally { mutationPending.current = false; setSaving(false); }
  }
  function cancelEdit() { setEditingId(''); setForm({ name: '', instructions: '', yield_quantity: '1', yield_unit: 'portion' }); setLines([]); setNotice(''); }
  const matches = recipes.filter(recipe => recipe.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const options = recipes.filter(recipe => matches.includes(recipe) || recipe.recipe_id === selectedId);

  return <section id="recipes" className="ingredient-panel" aria-labelledby="recipe-heading">
    <p className="eyebrow">Standardize the kitchen</p><h2 id="recipe-heading">Recipe Builder</h2>
    <p>Save a batch recipe with its yield and ingredient quantities.</p>

    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <p>Archive keeps instructions, yield and original measurements. Include archived recipes to restore them; restore their ingredients first. Finish or cancel recipe edits before changing archive status.</p>
    <label><input type="checkbox" checked={includeArchived} disabled={loading || saving || !!editingId} onChange={event => setIncludeArchived(event.target.checked)} /> Include archived recipes</label>
    <button type="button" disabled={loading || saving || !!editingId} onClick={() => setLoadRevision(current => current + 1)}>Refresh recipe view</button>
    {loading && <p role="status">Loading recipes…</p>}
    {loadFailed && <div><p>Unable to load this recipe view. Retry before saving or changing archive status.</p><button type="button" onClick={() => setLoadRevision(current => current + 1)}>Retry recipe load</button></div>}
    {!loading && !loadFailed && restaurantId && !ingredients.length && <p>Add ingredients in the catalog, then return here to start a recipe.</p>}
    <form id="recipe-form" onSubmit={save} className="ingredient-form"><fieldset disabled={loading || saving || loadFailed || !ingredients.length}>
      <legend>{editingId ? 'Edit recipe' : 'New recipe'}</legend>
      <label>Recipe name <input required maxLength={150} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <label>Batch yield <input required type="number" min="0.0001" max="99999999.9999" step="0.0001" value={form.yield_quantity} onChange={e => setForm({ ...form, yield_quantity: e.target.value })} /></label>
      <label>Yield unit <input required maxLength={50} value={form.yield_unit} onChange={e => setForm({ ...form, yield_unit: e.target.value })} /></label>
      <label>Instructions <textarea required maxLength={10000} rows={4} value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} /></label>
      <p>Use the purchase unit, or compatible g/kg/oz/lb and ml/l/tsp/tbsp/cup/pt/qt/gal units. Volume is US customary. Weight cannot convert to volume. Costing quantities are converted to purchase units; original measurements are preserved.</p>
      {lines.map((line, index) => <div className="recipe-line" key={index}>
        <label>Ingredient {index + 1} <select aria-label={`Ingredient ${index + 1}`} required value={line.ingredient_id} onChange={e => updateLine(index, { ingredient_id: e.target.value, unit: ingredients.find(i => i.ingredient_id === e.target.value)?.purchase_unit ?? '' })}>
          <option value="">Choose ingredient</option>{ingredients.filter(i => i.ingredient_id === line.ingredient_id || !lines.some(l => l.ingredient_id === i.ingredient_id)).map(i => <option key={i.ingredient_id} value={i.ingredient_id}>{i.name}</option>)}
        </select></label>
        <label>Quantity <input required type="number" min="0.0001" max="99999999.9999" step="0.0001" value={line.quantity} onChange={e => updateLine(index, { quantity: e.target.value })} /></label>
        <label>Unit <input required maxLength={50} value={line.unit} onChange={e => updateLine(index, { unit: e.target.value })} /></label>
        <button type="button" onClick={() => setLines(lines.filter((_, i) => i !== index))}>Remove ingredient {index + 1}</button>
      </div>)}
      <button type="button" disabled={lines.length >= Math.min(50, ingredients.length)} onClick={() => setLines([...lines, { ingredient_id: '', quantity: '1', unit: '' }])}>Add ingredient</button>{' '}
      <button type="submit" disabled={!lines.length}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save recipe'}</button>
      {editingId && <> <button type="button" onClick={cancelEdit}>Cancel edit</button></>}
    </fieldset></form>
    {!loading && !loadFailed && !recipes.length && restaurantId && <p>{includeArchived ? 'No recipes recorded for this kitchen.' : 'No active recipes. Include archived recipes to restore one.'}</p>}
    {!!recipes.length && <label>Search recipes <input type="search" disabled={saving || loading} value={search} onChange={event => setSearch(event.target.value)} placeholder="Recipe name" /></label>}
    {!!recipes.length && <p role="status">{matches.length} of {recipes.length} recipes match{selectedId && !matches.some(recipe => recipe.recipe_id === selectedId) ? "; selected recipe remains available" : ""}.</p>}
    {!!recipes.length && <label>Saved recipes <select disabled={saving || loading || !!editingId} value={selectedId} onChange={e => { setError(''); setSelectedId(e.target.value); }}>
      <option value="">Choose a recipe</option>{options.map(r => <option key={r.recipe_id} value={r.recipe_id}>{r.name} — {r.yield_quantity} {r.yield_unit}{r.is_active ? "" : " (archived)"}</option>)}
    </select></label>}
    {!loading && !loadFailed && detail && <article><h3>{detail.name}</h3><p>Batch yield: {detail.yield_quantity} {detail.yield_unit}</p><p>Recipe status: {detail.is_active ? "Active" : "Archived"}</p><button type="button" disabled={saving || !detail.is_active || !!editingId} onClick={beginEdit}>Edit recipe</button> <button type="button" disabled={saving || !!editingId} onClick={() => changeActive(detail, !detail.is_active)}>{detail.is_active ? "Archive recipe" : "Restore recipe"}</button><div className="recipe-costing">
      <h4>Food cost estimate</h4>
      <p><strong>Batch cost: {formatCost(detail.costing?.batch_cost)}</strong></p>
      <p><strong>Cost per portion: {formatCost(detail.costing?.portion_cost)}</strong></p>
      <p>Based on current ingredient purchase prices. Ingredient cost only; excludes labor, waste, and overhead. Per-portion cost requires a yield unit of portion(s) or serving(s).</p>
      {detail.costing?.batch_cost == null && <p role="status">Cost unavailable. Check that every ingredient has a valid purchase quantity and matching saved unit.</p>}
      <div className="ingredient-table"><table><thead><tr><th>Ingredient</th><th>Quantity</th><th>Line cost</th></tr></thead><tbody>{detail.ingredients?.map(i => <tr key={i.ingredient_id}><td>{i.name}</td><td>{i.original_quantity ?? i.quantity} {i.original_unit ?? i.unit}</td><td>{formatCost(i.line_cost)}</td></tr>)}</tbody></table></div>
    </div><p style={{ whiteSpace: 'pre-wrap' }}>{detail.instructions}</p><RecipeBatchPlan key={detail.recipe_id} recipe={detail} disabled={saving || !!editingId} /></article>}
  </section>;
}
