export type PrepTask = { prep_task_id: string; description: string; position: number; is_complete: boolean };
export type PrepList = { prep_list_id: string; prep_date: string; title: string; tasks: PrepTask[] };

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n;

/** Only explicit null means an empty day. Never coerce completion values or IDs. */
export function readPrepList(data: unknown, expectedDate: string): PrepList | null {
  const invalid = () => new Error('Unexpected prep list response. Retry loading this day’s prep.');
  if (!record(data) || !Object.hasOwn(data, 'prep_list')) throw invalid();
  const list = data.prep_list;
  if (list === null) return null;
  if (!record(list) || !id(list.prep_list_id) || list.prep_date !== expectedDate || typeof list.title !== 'string' || !Array.isArray(list.tasks)) throw invalid();
  const seen = new Set<string>();
  for (const task of list.tasks) {
    if (!record(task) || !id(task.prep_task_id) || seen.has(task.prep_task_id) || typeof task.description !== 'string' || typeof task.is_complete !== 'boolean' || typeof task.position !== 'number' || !Number.isInteger(task.position) || task.position < 0) throw invalid();
    seen.add(task.prep_task_id);
  }
  return list as PrepList;
}

/** A creation acknowledgement must contain the saved list, never an empty day. */
export function readCreatedPrepList(data: unknown, expectedDate: string): PrepList {
  const list = readPrepList(data, expectedDate);
  if (!list || !list.tasks.length) throw new Error('The saved prep list could not be confirmed.');
  return list;
}
