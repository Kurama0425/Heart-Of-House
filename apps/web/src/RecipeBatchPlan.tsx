import { useState } from 'react';
import { planBatch, formatPlannedQuantity } from './batchPlan';
import type { BatchSource } from './batchPlan';
import { formatCost } from './recipeCost';

export function RecipeBatchPlan({ recipe, disabled }: { recipe: BatchSource & { yield_unit: string }; disabled: boolean }) {
  const [targetYield, setTargetYield] = useState(recipe.yield_quantity);
  const plan = planBatch(recipe, targetYield);
  return <section aria-label="Batch planner">
    <h4>Plan a batch</h4>
    <p>Scale prep quantities for a different yield. This is a preview; the saved recipe stays unchanged.</p>
    <label>Planned batch yield <input type="number" min="0.0001" max="99999999.9999" step="0.0001" value={targetYield} disabled={disabled} onChange={event => setTargetYield(event.target.value)} /></label>{' '}{recipe.yield_unit}
    <button type="button" disabled={disabled} onClick={() => setTargetYield(recipe.yield_quantity)}>Reset to saved yield</button>
    {!plan ? <p role="status">Enter a yield from 0.0001 to 99999999.9999, with up to four decimal places, to see a batch estimate.</p> : <>
      <p><strong>Planned batch cost: {formatCost(plan.batchCost)}</strong></p>
      <div className="ingredient-table"><table><caption>Planned ingredient quantities</caption><thead><tr><th>Ingredient</th><th>Planned quantity</th><th>Unit</th></tr></thead><tbody>
        {plan.lines.map(line => <tr key={line.ingredient_id}><td>{line.name}</td><td>{formatPlannedQuantity(line.quantity)}</td><td>{line.unit}</td></tr>)}
      </tbody></table></div>
      <p>Estimates retain the original units and round quantities to four decimal places. Very small quantities display as &lt;0.0001. Cost scales the current batch estimate; unknown prices stay unavailable. Adjust cooking times and technique for the batch.</p>
    </>}
  </section>;
}
