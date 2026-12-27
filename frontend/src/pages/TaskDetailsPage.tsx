import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Plus, RefreshCw, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { ApiError } from '../services/api';
import { workService } from '../services/work.service';
import type { MemberUser, TaskItem, TaskPriority, TaskStatus } from '../types/work';

export function TaskDetailsPage() {
  const { workspaceId = '', projectId = '', taskId = '' } = useParams();
  const boardUrl = `/app/${workspaceId}/projects/${projectId}`;

  const [task, setTask] = useState<TaskItem | null>(null);
  const [members, setMembers] = useState<MemberUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('backlog');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [assignees, setAssignees] = useState<string[]>([]);
  const [labels, setLabels] = useState<string[]>([]);
  const [labelInput, setLabelInput] = useState('');

  const applyTaskToForm = useCallback((t: TaskItem) => {
    setTask(t);
    setTitle(t.title);
    setDescription(t.description ?? '');
    setStatus(t.status);
    setPriority(t.priority);
    setDueDate(t.dueDate ? t.dueDate.slice(0, 10) : '');
    setAssignees(t.assignees ?? []);
    setLabels(t.labels ?? []);
  }, []);

  const loadData = useCallback(async () => {
    const [t, m] = await Promise.all([
      workService.getTask(taskId),
      workService.listProjectMembers(projectId),
    ]);
    applyTaskToForm(t);
    setMembers(m);
    setConflict(false);
    setSaveError('');
    setLoadError('');
  }, [taskId, projectId, applyTaskToForm]);

  useEffect(() => {
    let active = true;
    Promise.all([workService.getTask(taskId), workService.listProjectMembers(projectId)])
      .then(([t, m]) => {
        if (!active) return;
        applyTaskToForm(t);
        setMembers(m);
        setConflict(false);
        setSaveError('');
        setLoadError('');
      })
      .catch((err) => {
        if (active) setLoadError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [taskId, projectId, applyTaskToForm]);

  function toggleAssignee(userId: string) {
    setAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  }

  function handleAddLabel() {
    const trimmed = labelInput.trim();
    if (!trimmed) return;
    if (trimmed.length > 30) {
      setSaveError('Each label must be 30 characters or fewer.');
      return;
    }
    if (labels.length >= 10) {
      setSaveError('You can add up to 10 labels.');
      return;
    }
    if (!labels.includes(trimmed)) {
      setLabels([...labels, trimmed]);
    }
    setLabelInput('');
    setSaveError('');
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!task) return;
    setSaveError('');
    setSavedNotice('');
    setConflict(false);
    setSaving(true);
    try {
      const updated = await workService.updateTask(task._id, {
        version: task.version,
        title: title.trim(),
        description,
        status,
        priority,
        assignees,
        labels,
        dueDate: dueDate ? dueDate : null,
      });
      applyTaskToForm(updated);
      setSavedNotice('Task saved.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Keep the user's draft intact and let them reload explicitly
        setConflict(true);
      } else {
        setSaveError((err as Error).message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl p-6 text-sm text-[var(--text-muted)]">Loading task...</div>
    );
  }

  if (loadError || !task) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Alert variant="error">{loadError || 'Task not found or you do not have access.'}</Alert>
        <Link
          to={boardUrl}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to board
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to={boardUrl}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] no-underline hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to board
        </Link>
        <span className="text-xs text-[var(--text-muted)]">Version {task.version}</span>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          {conflict && (
            <Alert variant="warning">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  This task was updated by someone else. Your draft changes have been preserved.
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={() => void loadData()}>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reload latest task
                </Button>
              </div>
            </Alert>
          )}
          {saveError && <Alert variant="error">{saveError}</Alert>}
          {savedNotice && <Alert variant="success">{savedNotice}</Alert>}

          <Input
            label="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
          />

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="task-description"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Description
              </label>
              <span className="text-xs text-[var(--text-muted)]">{description.length}/5000</span>
            </div>
            <textarea
              id="task-description"
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, acceptance criteria, or notes..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-2 focus:outline-offset-0 focus:outline-[var(--accent)]/25"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-status"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">Todo</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="task-priority"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="task-due" className="text-sm font-medium text-[var(--text-primary)]">
                Due date
              </label>
              <div className="flex gap-1.5">
                <input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                />
                {dueDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDueDate('')}
                    aria-label="Clear due date"
                    className="h-10"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-[var(--text-primary)]">Assignees</p>
            {members.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No assignable members found.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const selected = assignees.includes(m._id);
                  return (
                    <label
                      key={m._id}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleAssignee(m._id)}
                        className="accent-[var(--accent)]"
                      />
                      <span>{m.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="task-label-input"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Labels ({labels.length}/10)
            </label>
            <div className="flex gap-2">
              <input
                id="task-label-input"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddLabel();
                  }
                }}
                placeholder="e.g. frontend, bug, v1"
                maxLength={30}
                className="h-9 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleAddLabel}
                className="h-9"
              >
                <Plus className="h-4 w-4" />
                Add label
              </Button>
            </div>
            {labels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {labels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)]"
                  >
                    {lbl}
                    <button
                      type="button"
                      aria-label={`Remove ${lbl}`}
                      onClick={() => setLabels(labels.filter((l) => l !== lbl))}
                      className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="submit" loading={saving}>
              Save task
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
