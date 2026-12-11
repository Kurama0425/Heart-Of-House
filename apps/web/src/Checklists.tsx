import { request } from "./request";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Template = { checklist_template_id: string; name: string; checklist_type: "opening" | "closing"; tasks: { description: string }[] };
type RunTask = { checklist_run_task_id: string; description: string; is_complete: boolean };
type Run = { checklist_run_id: string; shift_label: string; template_name: string; checklist_type: string; tasks: RunTask[] };

const today = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };

export function Checklists({ apiUrl, restaurantId }: { apiUrl: string; restaurantId: string }) {
  const [templates, setTemplates] = useState<Template[]>([]), [runs, setRuns] = useState<Run[]>([]);
  const [date, setDate] = useState(today), [name, setName] = useState("Opening Checklist"), [type, setType] = useState<"opening" | "closing">("opening");
  const [taskText, setTaskText] = useState(""), [templateId, setTemplateId] = useState(""), [shiftLabel, setShiftLabel] = useState("Morning");
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false), [loadRevision, setLoadRevision] = useState(0);
  const [editingTemplateId, setEditingTemplateId] = useState("");
  const [notice, setNotice] = useState("");
  const draftBeforeEdit = useRef<{ name: string; type: "opening" | "closing"; taskText: string } | null>(null);
  const mutationPending = useRef(false);
  const tasks = useMemo(() => taskText.split("\n").map(task => task.trim()).filter(Boolean), [taskText]);

  useEffect(() => {
    if (!restaurantId) { setTemplates([]); setRuns([]); return; }
    let active = true; const controller = new AbortController();
    setLoading(true); setLoadFailed(false); setError(""); setNotice(""); setRuns([]); setTemplates([]);
    Promise.all([request(`${apiUrl}/api/v1/restaurants/${restaurantId}/checklists/templates`, { signal: controller.signal }), request(`${apiUrl}/api/v1/restaurants/${restaurantId}/checklists/runs?date=${date}`, { signal: controller.signal })])
      .then(([a, b]) => { if (!Array.isArray(a?.templates) || !Array.isArray(b?.runs)) throw new Error("Unexpected checklist response. Retry loading checklists."); if (active) { setTemplates(a.templates); setRuns(b.runs); setTemplateId(current => a.templates.some((item: Template) => item.checklist_template_id === current) ? current : a.templates[0]?.checklist_template_id ?? ""); } })
      .catch(error => { if (active) { setLoadFailed(true); setError(error.message); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [apiUrl, restaurantId, date, loadRevision]);

  function finishTemplateEdit() {
    const draft = draftBeforeEdit.current;
    setName(draft?.name ?? "Opening Checklist"); setType(draft?.type ?? "opening"); setTaskText(draft?.taskText ?? "");
    setEditingTemplateId(""); draftBeforeEdit.current = null;
  }
  function beginTemplateEdit(template: Template) {
    if (saving || loading || mutationPending.current || editingTemplateId) return;
    draftBeforeEdit.current = { name, type, taskText };
    setEditingTemplateId(template.checklist_template_id); setName(template.name); setType(template.checklist_type);
    setTaskText(template.tasks.map(task => task.description).join("\n")); setError(""); setNotice("");
    document.getElementById("checklist-template-form")?.scrollIntoView({ behavior: "smooth" });
  }
  async function saveTemplate(event: FormEvent) {
    event.preventDefault(); if (mutationPending.current) return;
    mutationPending.current = true; setSaving(true); setError(""); setNotice("");
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/checklists/templates${editingTemplateId ? `/${editingTemplateId}` : ""}`, {
        method: editingTemplateId ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, checklist_type: type, tasks })
      });
      if (typeof data?.template?.checklist_template_id !== "string" || !Array.isArray(data.template.tasks)) throw new Error("Unexpected template response. Check the saved routine before retrying.");
      setTemplates(current => editingTemplateId ? current.map(template => template.checklist_template_id === editingTemplateId ? data.template : template) : [...current, data.template]);
      setTemplateId(data.template.checklist_template_id);
      if (editingTemplateId) { finishTemplateEdit(); setNotice("Template updated. Existing shift copies are unchanged."); }
      else { setTaskText(""); setNotice("Template saved."); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to save template"); }
    finally { mutationPending.current = false; setSaving(false); }
  }
  async function startRun(event: FormEvent) { event.preventDefault(); if (mutationPending.current || editingTemplateId) return; mutationPending.current = true; setSaving(true); setError(""); try { const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/checklists/runs`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template_id: templateId, date, shift_label: shiftLabel }) }); setRuns(current => [...current, data.run]); } catch (error) { setError(error instanceof Error ? error.message : "Unable to start checklist"); } finally { mutationPending.current = false; setSaving(false); } }
  async function toggle(runId: string, task: RunTask) { if (mutationPending.current) return; mutationPending.current = true; setSaving(true); setError(""); const next = !task.is_complete; setRuns(current => current.map(run => run.checklist_run_id === runId ? { ...run, tasks: run.tasks.map(item => item.checklist_run_task_id === task.checklist_run_task_id ? { ...item, is_complete: next } : item) } : run)); try { await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/checklists/runs/tasks/${task.checklist_run_task_id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ is_complete: next }) }); } catch (error) { setRuns(current => current.map(run => run.checklist_run_id === runId ? { ...run, tasks: run.tasks.map(item => item.checklist_run_task_id === task.checklist_run_task_id ? task : item) } : run)); setError(error instanceof Error ? error.message : "Unable to update checklist"); } finally { mutationPending.current = false; setSaving(false); } }

  const selectedTemplate = templates.find(template => template.checklist_template_id === templateId);

  return <section id="checklists" className="ingredient-panel" aria-labelledby="checklists-heading">
    <p className="eyebrow">Open &amp; close</p><h2 id="checklists-heading">Shift Checklists</h2><p>Create a routine once, then start a fresh tracked copy for each shift.</p>
    <div className="prep-controls"><label>Shift date <input type="date" value={date} disabled={saving || !!editingTemplateId} onChange={event => setDate(event.target.value)} /></label></div>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{loading ? <p role="status">Loading checklists…</p> : loadFailed ? <div><p>Unable to load checklists for this date. Retry before creating a routine or starting a shift.</p><button type="button" onClick={() => setLoadRevision(current => current + 1)}>Retry checklist load</button></div> : <div className="checklist-workspace">
      <form id="checklist-template-form" className="prep-form" onSubmit={saveTemplate}><fieldset disabled={!restaurantId || saving}><legend>{editingTemplateId ? "Edit reusable template" : "Create reusable template"}</legend>{editingTemplateId && <p>Edits apply to future shifts. Started checklists keep their saved tasks and completion. Save or cancel edits before starting a shift.</p>}<label>Name <input required maxLength={150} value={name} onChange={event => setName(event.target.value)} /></label><label htmlFor="checklist-template-type">Type</label><select id="checklist-template-type" value={type} onChange={event => setType(event.target.value as "opening" | "closing")}><option value="opening">Opening</option><option value="closing">Closing</option></select><label>Tasks—one per line <textarea required rows={6} maxLength={15049} placeholder={"Turn on equipment\nCheck walk-in temperatures\nStock the line"} value={taskText} onChange={event => setTaskText(event.target.value)} /></label><p className="form-help">{tasks.length} of 50 tasks</p><button type="submit" disabled={!tasks.length || tasks.length > 50}>{saving ? "Saving…" : editingTemplateId ? "Save template changes" : "Save template"}</button>{editingTemplateId && <button type="button" onClick={() => { finishTemplateEdit(); setError(""); setNotice("Template edits cancelled. New-template draft restored."); }}>Cancel template edit</button>}</fieldset></form>
      <form className="prep-form" onSubmit={startRun}><fieldset disabled={!templateId || saving || loading || !!editingTemplateId}><legend>Start a shift checklist</legend><label>Template <select value={templateId} onChange={event => setTemplateId(event.target.value)}><option value="">Create a template first</option>{templates.map(item => <option key={item.checklist_template_id} value={item.checklist_template_id}>{item.name} ({item.tasks.length})</option>)}</select></label>{selectedTemplate && <div aria-label="Selected routine preview"><h3>{selectedTemplate.name}</h3><button type="button" onClick={() => beginTemplateEdit(selectedTemplate)}>Edit routine</button><p>{selectedTemplate.checklist_type === "opening" ? "Opening" : "Closing"} routine · {selectedTemplate.tasks.length} {selectedTemplate.tasks.length === 1 ? "task" : "tasks"}</p><ol>{selectedTemplate.tasks.map((task, index) => <li key={index}>{task.description}</li>)}</ol><p className="form-help">Starting a checklist saves a separate copy for this shift.</p></div>}<label>Shift label <input required maxLength={80} value={shiftLabel} placeholder="Morning" onChange={event => setShiftLabel(event.target.value)} /></label><button type="submit">{saving ? "Starting…" : "Start fresh checklist"}</button></fieldset></form>
    </div>}
    <div className="checklist-runs">{!loading && !loadFailed && !runs.length && <p className="form-help">No checklists started for this date.</p>}{runs.map(run => { const complete = run.tasks.filter(task => task.is_complete).length; return <article className="prep-board" key={run.checklist_run_id}><div className="prep-summary"><div><span className="checklist-type">{run.checklist_type}</span><h3>{run.template_name}</h3><span>{run.shift_label}</span></div><strong>{complete} / {run.tasks.length} done</strong></div><progress value={complete} max={run.tasks.length} aria-label={`${complete} of ${run.tasks.length} tasks complete`} /><ul className="prep-tasks">{run.tasks.map(task => <li key={task.checklist_run_task_id} className={task.is_complete ? "complete" : ""}><label><input type="checkbox" disabled={saving || loading} checked={task.is_complete} onChange={() => toggle(run.checklist_run_id, task)} /> <span>{task.description}</span></label></li>)}</ul></article>; })}</div>
  </section>;
}
