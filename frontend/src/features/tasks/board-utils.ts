import type { TaskItem, TaskStatus } from '../../types/work';

const MIN_POSITION_GAP = 0.001;

export function isTaskOverdue(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === 'done') return false;
  const dueDay = dueDate.slice(0, 10);
  const now = new Date();
  const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return dueDay < todayLocal;
}

export function computeDropMove(
  allTasks: TaskItem[],
  draggedId: string,
  targetStatus: TaskStatus,
  beforeTaskId?: string,
): { status: TaskStatus; position: number; renumber: boolean } | null {
  if (!draggedId || beforeTaskId === draggedId) return null;

  const fullColumn = allTasks
    .filter((t) => t.status === targetStatus && t._id !== draggedId)
    .sort((a, b) => a.position - b.position);

  let prev: TaskItem | undefined;
  let next: TaskItem | undefined;

  if (beforeTaskId) {
    const idx = fullColumn.findIndex((t) => t._id === beforeTaskId);
    if (idx === -1) {
      prev = fullColumn[fullColumn.length - 1];
    } else {
      prev = fullColumn[idx - 1];
      next = fullColumn[idx];
    }
  } else {
    prev = fullColumn[fullColumn.length - 1];
  }

  let position = 1000;
  if (!prev && next) {
    position = next.position - 1000;
  } else if (prev && !next) {
    position = prev.position + 1000;
  } else if (prev && next) {
    position = (prev.position + next.position) / 2;
  }

  const renumber = Boolean(prev && next && next.position - prev.position < MIN_POSITION_GAP);
  return { status: targetStatus, position, renumber };
}
