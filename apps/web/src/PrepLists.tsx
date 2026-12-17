import { request } from "./request";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { readCreatedPrepList, readPrepList, readUpdatedPrepTask } from "./prepResponse";
import type { PrepTask, PrepList } from "./prepResponse";



const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export function PrepLists({ apiUrl, restaurantId }: { apiUrl: string; restaurantId: string }) {
  const [date, setDate] = useState(localDate);
  const [title, setTitle] = useState("Daily Prep");
  const [taskText, setTaskText] = useState("");
  const [prepList, setPrepList] = useState<PrepList | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadRevision, setLoadRevision] = useState(0);
  const [unconfirmedCreate, setUnconfirmedCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const mutationPending = useRef(false);
  const tasks = useMemo(() => taskText.split("\n").map(task => task.trim()).filter(Boolean), [taskText]);

  useEffect(() => {
    if (!restaurantId) { setPrepList(null); return; }
    const controller = new AbortController();
    setLoading(true); setLoadFailed(false); setError(""); setPrepList(null); setEditing(null);
    request(`${apiUrl}/api/v1/restaurants/${restaurantId}/prep-lists?date=${date}`, { signal: controller.signal })
      .then(data => { const list = readPrepList(data, date); if (!controller.signal.aborted) { setPrepList(list); setUnconfirmedCreate(false); } })
      .catch(error => { if (!controller.signal.aborted) { setError(error.message); setLoadFailed(true); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [apiUrl, restaurantId, date, loadRevision]);

  async function createList(event: FormEvent) {
    event.preventDefault(); if (mutationPending.current || loading || loadFailed || unconfirmedCreate) return; mutationPending.current = true; setSaving(true); setError("");
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/prep-lists`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, title, tasks })
      });
      setPrepList(readCreatedPrepList(data, date)); setTaskText("");
    } catch (error) { setUnconfirmedCreate(true); setError(error instanceof Error ? error.message : "Unable to confirm prep list creation"); }
    finally { mutationPending.current = false; setSaving(false); }
  }

  async function toggleTask(task: PrepTask) { if (mutationPending.current) return; mutationPending.current = true; setSaving(true); setError("");
    const next = !task.is_complete;
    setPrepList(current => current ? { ...current, tasks: current.tasks.map(item =>
      item.prep_task_id === task.prep_task_id ? { ...item, is_complete: next } : item) } : current);
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/prep-lists/tasks/${task.prep_task_id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_complete: next })
      });
      const saved = readUpdatedPrepTask(data, task.prep_task_id, { is_complete: next });
      setPrepList(current => current ? { ...current, tasks: current.tasks.map(item => item.prep_task_id === task.prep_task_id ? saved : item) } : current);
    } catch (error) {
      setPrepList(current => current ? { ...current, tasks: current.tasks.map(item =>
        item.prep_task_id === task.prep_task_id ? task : item) } : current);
      setError(error instanceof Error ? error.message : "Unable to update task");
    }
    finally { mutationPending.current = false; setSaving(false); }
  }

  async function saveDescription(event: FormEvent, task: PrepTask) {
    event.preventDefault();
    if (mutationPending.current || !description.trim()) return;
    mutationPending.current = true; setSaving(true); setError("");
    try {
      const data = await request(`${apiUrl}/api/v1/restaurants/${restaurantId}/prep-lists/tasks/${task.prep_task_id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: description.trim() })
      });
      const saved = readUpdatedPrepTask(data, task.prep_task_id, { description: description.trim() });
      setPrepList(current => current ? { ...current, tasks: current.tasks.map(item =>
        item.prep_task_id === task.prep_task_id ? saved : item) } : current);
      setEditing(null);
    } catch (error) { setError(error instanceof Error ? error.message : "Unable to edit task"); }
    finally { mutationPending.current = false; setSaving(false); }
  }

  const completed = prepList?.tasks.filter(task => task.is_complete).length ?? 0;

  return <section id="prep" className="ingredient-panel" aria-labelledby="prep-heading">
    <p className="eyebrow">Shift execution</p><h2 id="prep-heading">Daily Prep List</h2>
    <p>Build the day’s list, then check tasks off on the line. Completion survives a refresh.</p>
    <div className="prep-controls">

      <label>Prep date <input type="date" value={date} disabled={saving || unconfirmedCreate} onChange={event => setDate(event.target.value)} /></label>
    </div>
    {error && <p role="alert">{error}</p>}
    {unconfirmedCreate && <div><p>The save could not be confirmed. Your draft is kept here. Check this day’s saved prep before trying to create it again.</p><button type="button" disabled={loading || saving} onClick={() => setLoadRevision(current => current + 1)}>Check saved prep list</button></div>}
    {loading ? <p role="status">Loading prep list…</p> : loadFailed ? <div><p>Unable to load this day’s prep. Retry before creating a list.</p><button type="button" onClick={() => setLoadRevision(current => current + 1)}>Retry prep load</button></div> : !prepList ?
      <form className="prep-form" onSubmit={createList}>
        <fieldset disabled={!restaurantId || saving || unconfirmedCreate}>
          <legend>Create this day’s list</legend>
          <label>List title <input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
          <label>Tasks—one per line <textarea required rows={7} maxLength={15049} placeholder={"Portion chicken\nMake ranch\nSlice tomatoes"} value={taskText} onChange={event => setTaskText(event.target.value)} /></label>
          <p className="form-help">{tasks.length} of 50 tasks</p>
          <button type="submit" disabled={!tasks.length || tasks.length > 50}>{saving ? "Creating…" : "Create prep list"}</button>
        </fieldset>
      </form> :
      <div className="prep-board">
        <div className="prep-summary"><div><h3>{prepList.title}</h3><span>{date}</span></div><strong>{completed} / {prepList.tasks.length} done</strong></div>
        <progress value={completed} max={prepList.tasks.length} aria-label={`${completed} of ${prepList.tasks.length} tasks complete`} />
        <ul className="prep-tasks">
          {prepList.tasks.map(task => <li key={task.prep_task_id} className={task.is_complete ? "complete" : ""}>
            {editing === task.prep_task_id ? <form onSubmit={event => saveDescription(event, task)}>
              <label>Task wording <input autoFocus required maxLength={300} disabled={saving} value={description} onChange={event => setDescription(event.target.value)} /></label>
              <button disabled={saving || !description.trim()} type="submit">{saving ? "Saving…" : "Save task"}</button>
              <button disabled={saving} type="button" onClick={() => setEditing(null)}>Cancel</button>
            </form> : <>
            <label><input type="checkbox" disabled={saving || loading} checked={task.is_complete} onChange={() => toggleTask(task)} /> <span>{task.description}</span></label>
              <button type="button" disabled={saving || loading} onClick={() => { setEditing(task.prep_task_id); setDescription(task.description); }}>Edit task</button>
            </>}

          </li>)}
        </ul>
      </div>}
  </section>;
}
