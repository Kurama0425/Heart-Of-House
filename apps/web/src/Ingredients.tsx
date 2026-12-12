import { request } from "./request";
import { FormEvent, useEffect, useRef, useState } from "react";
import { formatIngredientUnitCost } from "./ingredientCost";

type Ingredient = { ingredient_id: string; name: string; purchase_unit: string; purchase_quantity: string; purchase_price: string | null; is_active: boolean };

export function Ingredients({ apiUrl, restaurantId, catalogRevision = 0, onSaved }: { apiUrl: string; restaurantId: string; catalogRevision?: number; onSaved?: () => void }) {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false), [loadRevision, setLoadRevision] = useState(0);
  const mutationPending = useRef(false);
  const [onlyUnpriced, setOnlyUnpriced] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ name: "", purchase_unit: "", purchase_quantity: "1", purchase_price: "" });
  useEffect(() => {
    if (!restaurantId) return;
    let active = true; const controller = new AbortController();
    setLoading(true); setLoadFailed(false); setError(""); setNotice(""); setIngredients([]);
    request(`${apiUrl}/api/v1/restaurants/${restaurantId}/ingredients${includeArchived ? "?include_archived=true" : ""}`, { signal: controller.signal }).then(data => {
      if (!Array.isArray(data?.ingredients)) throw new Error("Unexpected ingredient response. Retry loading ingredients.");
      if (active) setIngredients(data.ingredients);
    }).catch(e => { if (active) { setError(e.message); setLoadFailed(true); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [apiUrl, restaurantId, catalogRevision, includeArchived, loadRevision]);
  async function save(event: FormEvent) {
    event.preventDefault(); if (mutationPending.current || loading || loadFailed) return; mutationPending.current = true; setSaving(true); setError(""); setNotice("");
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/ingredients${editingId ? `/${editingId}` : ""}`, {
        method: editingId ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, purchase_quantity: Number(form.purchase_quantity), purchase_price: form.purchase_price.trim() ? Number(form.purchase_price) : null })
      });
      setIngredients(current => (editingId ? current.map(i => i.ingredient_id === editingId ? data.ingredient : i) : [...current, data.ingredient]).filter(item => includeArchived || item.is_active).sort((a, b) => a.name.localeCompare(b.name)));
      setForm({ name: "", purchase_unit: "", purchase_quantity: "1", purchase_price: "" });
      setEditingId(""); setNotice("Ingredient saved."); onSaved?.();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save ingredient"); }
    finally { mutationPending.current = false; setSaving(false); }
  }
  async function changeActive(ingredient: Ingredient, active: boolean) {
    if (mutationPending.current || loading || loadFailed || editingId) return;
    mutationPending.current = true; setSaving(true); setError(""); setNotice("");
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/ingredients/${ingredient.ingredient_id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_active: active })
      });
      if (data?.ingredient?.ingredient_id !== ingredient.ingredient_id || data.ingredient.is_active !== active) throw new Error("Unexpected archive response. Refresh this view to check the saved state.");
      setIngredients(current => includeArchived || active ? current.map(item => item.ingredient_id === ingredient.ingredient_id ? data.ingredient : item) : current.filter(item => item.ingredient_id !== ingredient.ingredient_id));
      setNotice(`${ingredient.name} ${active ? "restored" : "archived"}. Purchase details are kept.`); onSaved?.();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to change ingredient status"); }
    finally { mutationPending.current = false; setSaving(false); }
  }
  const unpriced = ingredients.filter(ingredient => ingredient.purchase_price == null);
  const visibleIngredients = onlyUnpriced ? unpriced : ingredients;
  return <section id="ingredients" className="ingredient-panel" aria-labelledby="ingredient-heading">
    <p className="eyebrow">Food cost foundation</p><h2 id="ingredient-heading">Ingredient Catalog</h2>
    <p>Enter the quantity and price of a purchase—for example, 25 lb of flour for $18.50.</p>

    <p>Archive unused ingredients to hide them from active lists; purchase details and names are retained. Include archived ingredients to restore them. Active recipes protect their ingredients. Finish or cancel purchase edits before changing archive status.</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <form onSubmit={save} className="ingredient-form">
      <fieldset disabled={!restaurantId || loading || saving || loadFailed}>
        <legend>{editingId ? "Edit ingredient purchase" : "Add an ingredient"}</legend>
        <label>Name <input required maxLength={150} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Purchase unit <input required maxLength={50} placeholder="lb, kg, each…" value={form.purchase_unit} onChange={e => setForm({ ...form, purchase_unit: e.target.value })} /></label>
        <label>Purchase quantity <input required type="number" min="0.0001" max="99999999.9999" step="0.0001" value={form.purchase_quantity} onChange={e => setForm({ ...form, purchase_quantity: e.target.value })} /></label>
        <label>Purchase price ($, optional) <input type="number" min="0" max="9999999999.99" step="0.01" value={form.purchase_price} onChange={e => setForm({ ...form, purchase_price: e.target.value })} /></label>
        <p className="unit-cost-preview" role="status">Cost per purchase unit: <strong>{formatIngredientUnitCost(form.purchase_quantity, form.purchase_price, form.purchase_unit)}</strong><br /><small>Purchase price ÷ quantity. Uses your purchase unit; no unit conversion.</small></p>
        <button type="submit">{saving ? "Saving…" : "Save ingredient"}</button>
      {editingId && <button type="button" onClick={() => { setEditingId(""); setForm({ name: "", purchase_unit: "", purchase_quantity: "1", purchase_price: "" }); }}>Cancel edit</button>}</fieldset>
    </form>
    <label><input type="checkbox" checked={includeArchived} disabled={loading || saving || !!editingId} onChange={event => setIncludeArchived(event.target.checked)} /> Include archived ingredients</label>
    <button type="button" disabled={loading || saving || !!editingId} onClick={() => setLoadRevision(current => current + 1)}>Refresh ingredient view</button>
    {loading ? <p role="status">Loading ingredients…</p> : loadFailed ? <div><p>Unable to load this ingredient view. Retry before editing purchases or changing archive status.</p><button type="button" onClick={() => setLoadRevision(current => current + 1)}>Retry ingredient load</button></div> : <>
      {!ingredients.length && restaurantId && !error && <p>{includeArchived ? "No ingredients recorded for this kitchen." : "No active ingredients. Add a purchase or include archived ingredients to restore one."}</p>}
      {!!ingredients.length && <label><input type="checkbox" checked={onlyUnpriced} disabled={saving || loading} onChange={event => setOnlyUnpriced(event.target.checked)} /> Show only unpriced ingredients ({unpriced.length})</label>}
      {onlyUnpriced && !unpriced.length && !!ingredients.length && <p>All ingredients have a price. Zero means free; a blank price means unknown.</p>}
      {!!visibleIngredients.length && <div className="ingredient-table"><table><caption>Ingredient purchases</caption><thead><tr><th>Name</th><th>Quantity</th><th>Unit</th><th>Price</th><th>Cost per unit</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {visibleIngredients.map(i => <tr key={i.ingredient_id}><td>{i.name}</td><td>{i.purchase_quantity}</td><td>{i.purchase_unit}</td><td>{i.purchase_price == null ? "Not priced" : "$" + Number(i.purchase_price).toFixed(2)}</td><td>{formatIngredientUnitCost(i.purchase_quantity, i.purchase_price ?? "", i.purchase_unit)}</td><td>{i.is_active ? "Active" : "Archived"}</td><td>{i.is_active && <button type="button" disabled={saving} onClick={() => { setEditingId(i.ingredient_id); setForm({ name: i.name, purchase_unit: i.purchase_unit, purchase_quantity: i.purchase_quantity, purchase_price: i.purchase_price ?? "" }); }}>Edit {i.name}</button>} <button type="button" disabled={saving || !!editingId} onClick={() => changeActive(i, !i.is_active)}>{i.is_active ? "Archive" : "Restore"} {i.name}</button></td></tr>)}
      </tbody></table></div>}
    </>}
  </section>;
}
