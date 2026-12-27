import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Calendar, Search, Tag, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from './components/ui/Alert';
import { Button } from './components/ui/Button';
import { computeDropMove, isTaskOverdue } from './features/tasks/board-utils';
import { workService } from './services/work.service';
import type { MemberUser, TaskItem, TaskPriority, TaskStatus } from './types/work';

const columns: Array<{ status: TaskStatus; label: string }> = [
  { status: 'backlog', label: 'Backlog' },
  { status: 'todo', label: 'Todo' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
];

const priorityColors: Record<TaskPriority, string> = {
  low: 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
  medium: 'bg-[var(--accent-soft)] text-[var(--accent)]',
  high: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  urgent: 'bg-[var(--danger-soft)] text-[var(--danger)]',
};

export default function Board({
  workspaceId,
  projectId,
}: {
  workspaceId: string;
  projectId: string;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [members, setMembers] = useState<MemberUser[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState('');

  const search = searchParams.get('q') ?? '';
  const assigneeFilter = searchParams.get('assignee') ?? '';
  const priorityFilter = searchParams.get('priority') ?? '';
  const labelFilter = searchParams.get('label') ?? '';

  const load = useCallback(async () => {
    const [taskList, memberList] = await Promise.all([
      workService.listTasks(projectId),
      workService.listProjectMembers(projectId),
    ]);
    setTasks(taskList);
    setMembers(memberList);
  }, [projectId]);

  useEffect(() => {
    let active = true;
    Promise.all([workService.listTasks(projectId), workService.listProjectMembers(projectId)])
      .then(([taskList, memberList]) => {
        if (!active) return;
        setTasks(taskList);
        setMembers(memberList);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setSearchParams({}, { replace: true });
  }

  const membersById = useMemo(() => {
    const map = new Map<string, MemberUser>();
    members.forEach((m) => map.set(m._id, m));
    return map;
  }, [members]);

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.labels?.forEach((l) => set.add(l)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (labelFilter && !(t.labels ?? []).includes(labelFilter)) return false;
      if (assigneeFilter === 'unassigned' && (t.assignees ?? []).length > 0) return false;
      if (
        assigneeFilter &&
        assigneeFilter !== 'unassigned' &&
        !(t.assignees ?? []).includes(assigneeFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, priorityFilter, labelFilter, assigneeFilter]);

  async function handleCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError('');
    setCreating(true);
    try {
      await workService.createTask(projectId, { title: newTitle.trim() });
      setNewTitle('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  }

  async function moveTask(id: string, targetStatus: TaskStatus, beforeTaskId?: string) {
    const task = tasks.find((t) => t._id === id);
    if (!task) return;

    const moveSpec = computeDropMove(tasks, id, targetStatus, beforeTaskId);
    if (!moveSpec) return;

    setError('');
    const previousTasks = tasks;
    setTasks(
      tasks
        .map((t) =>
          t._id === id ? { ...t, status: moveSpec.status, position: moveSpec.position } : t,
        )
        .sort((a, b) => a.position - b.position),
    );

    try {
      await workService.updateTask(id, {
        status: moveSpec.status,
        position: moveSpec.position,
        renumber: moveSpec.renumber,
        version: task.version,
      });
      await load();
    } catch (err) {
      setTasks(previousTasks);
      setError((err as Error).message);
      await load().catch(() => {});
    }
  }

  const hasFilters = Boolean(search || assigneeFilter || priorityFilter || labelFilter);

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)]">Loading board...</p>;
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              aria-label="Search tasks"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setFilter('q', e.target.value)}
              className="h-9 w-48 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-8 pr-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setFilter('assignee', e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setFilter('priority', e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
          >
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </select>

          <select
            aria-label="Filter by label"
            value={labelFilter}
            onChange={(e) => setFilter('label', e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
          >
            <option value="">All labels</option>
            {allLabels.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </div>

        <form onSubmit={handleCreateTask} className="flex w-full max-w-xs gap-1.5">
          <input
            aria-label="New task title"
            placeholder="New task..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <Button type="submit" size="sm" loading={creating} className="h-9">
            Add task
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {columns.map(({ status, label }) => {
          const columnCards = filteredTasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.position - b.position);

          return (
            <section
              key={status}
              data-status={status}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id =
                  e.dataTransfer.getData('id') ||
                  e.dataTransfer.getData('text/plain') ||
                  draggedTaskId;
                setDraggedTaskId('');
                if (id) void moveTask(id, status);
              }}
              className="flex min-h-64 flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)]/60 p-3"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {label}
                </h3>
                <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                  {columnCards.length}
                </span>
              </div>

              <div className="flex-1 space-y-2">
                {columnCards.map((t) => {
                  const overdue = isTaskOverdue(t.dueDate, t.status);
                  const assignedUsers = (t.assignees ?? [])
                    .map((aid) => membersById.get(aid))
                    .filter((m): m is MemberUser => Boolean(m));

                  return (
                    <article
                      key={t._id}
                      data-task-id={t._id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedTaskId(t._id);
                        e.dataTransfer.setData('id', t._id);
                        e.dataTransfer.setData('text/plain', t._id);
                      }}
                      onDragEnd={() => setDraggedTaskId('')}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const id =
                          e.dataTransfer.getData('id') ||
                          e.dataTransfer.getData('text/plain') ||
                          draggedTaskId;
                        setDraggedTaskId('');
                        if (id) void moveTask(id, status, t._id);
                      }}
                      className={`cursor-grab rounded-lg border bg-[var(--bg-surface)] p-3 shadow-xs transition-colors ${
                        overdue
                          ? 'border-[var(--danger)]/60 bg-[var(--danger-soft)]/25'
                          : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <Link
                        to={`/app/${workspaceId}/projects/${projectId}/tasks/${t._id}`}
                        className="block text-sm font-medium text-[var(--text-primary)] no-underline hover:text-[var(--accent)]"
                      >
                        {t.title}
                      </Link>

                      {(t.labels ?? []).length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {t.labels.map((lbl) => (
                            <span
                              key={lbl}
                              className="inline-flex items-center gap-1 rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                              {lbl}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium capitalize ${priorityColors[t.priority]}`}
                          >
                            {t.priority}
                          </span>

                          {t.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                overdue
                                  ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                                  : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                              }`}
                            >
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              {t.dueDate.slice(0, 10)}
                              {overdue ? ' (Overdue)' : ''}
                            </span>
                          )}
                        </div>

                        <select
                          aria-label={`Status for ${t.title}`}
                          value={t.status}
                          onChange={(e) => void moveTask(t._id, e.target.value as TaskStatus)}
                          className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]"
                        >
                          {columns.map((col) => (
                            <option key={col.status} value={col.status}>
                              {col.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {assignedUsers.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-[var(--border-default)] pt-2">
                          {assignedUsers.map((member) => (
                            <span
                              key={member._id}
                              title={member.name}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                            >
                              {member.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
