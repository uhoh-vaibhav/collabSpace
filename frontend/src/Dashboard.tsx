import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderKanban, Globe, Lock, Plus, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert } from './components/ui/Alert';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';
import { workService } from './services/work.service';
import type { MemberUser, ProjectItem, ProjectVisibility, WorkspaceItem } from './types/work';

export function AddForm({
  label,
  onAdd,
}: {
  label: string;
  onAdd: (value: string) => Promise<unknown>;
}) {
  const [value, setValue] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onAdd(value.trim());
      setValue('');
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex gap-1.5">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={label}
        required
        className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
      />
      <Button type="submit" size="sm" loading={submitting} className="h-9">
        Add
      </Button>
    </form>
  );
}

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const wid = searchParams.get('workspace') ?? '';

  const [spaces, setSpaces] = useState<WorkspaceItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [members, setMembers] = useState<MemberUser[]>([]);
  const [projectName, setProjectName] = useState('');
  const [projectVisibility, setProjectVisibility] = useState<ProjectVisibility>('workspace');
  const [creatingProject, setCreatingProject] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const activeWorkspace = spaces.find((s) => s._id === wid);
  const canManage = activeWorkspace ? activeWorkspace.role !== 'member' : false;

  const loadSpaces = useCallback(async () => {
    const list = await workService.listWorkspaces();
    setSpaces(list);
    return list;
  }, []);

  const loadWorkspaceData = useCallback(async (workspaceId: string) => {
    const [projList, memberList] = await Promise.all([
      workService.listProjects(workspaceId),
      workService.listWorkspaceMembers(workspaceId),
    ]);
    setProjects(projList);
    setMembers(memberList);
  }, []);

  useEffect(() => {
    let active = true;
    workService
      .listWorkspaces()
      .then((list) => {
        if (!active) return;
        setSpaces(list);
        if (!wid && list.length === 1) {
          setSearchParams({ workspace: list[0]!._id }, { replace: true });
        }
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [wid, setSearchParams]);

  useEffect(() => {
    let live = true;
    if (!wid) return;
    Promise.all([workService.listProjects(wid), workService.listWorkspaceMembers(wid)])
      .then(([projList, memberList]) => {
        if (live) {
          setProjects(projList);
          setMembers(memberList);
          setError('');
        }
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      });
    return () => {
      live = false;
    };
  }, [wid]);

  function selectWorkspace(nextId: string) {
    setError('');
    setFeedback('');
    setProjects([]);
    setMembers([]);
    if (nextId) {
      setSearchParams({ workspace: nextId });
    } else {
      setSearchParams({});
    }
  }

  async function handleCreateWorkspace(name: string) {
    setError('');
    const created = await workService.createWorkspace(name);
    await loadSpaces();
    if (created?._id) {
      setSearchParams({ workspace: created._id });
    }
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    if (!wid || !projectName.trim()) return;
    setError('');
    setFeedback('');
    setCreatingProject(true);
    try {
      await workService.createProject(wid, {
        name: projectName.trim(),
        visibility: projectVisibility,
      });
      setProjectName('');
      setProjectVisibility('workspace');
      await loadWorkspaceData(wid);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreatingProject(false);
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!wid || !memberEmail.trim()) return;
    setError('');
    setFeedback('');
    setAddingMember(true);
    try {
      await workService.addWorkspaceMember(wid, memberEmail.trim());
      setMemberEmail('');
      setFeedback('Member added to workspace.');
      await loadWorkspaceData(wid);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAddingMember(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-4 border-b border-[var(--border-default)] bg-[var(--bg-surface)] p-4 md:w-72 md:border-r md:border-b-0">
        <div className="space-y-1.5">
          <label
            htmlFor="workspace-select"
            className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
          >
            Workspace
          </label>
          <select
            id="workspace-select"
            value={wid}
            onChange={(e) => selectWorkspace(e.target.value)}
            className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
          >
            <option value="">Select workspace</option>
            {spaces.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.role})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Create workspace
          </p>
          <AddForm label="Workspace name" onAdd={handleCreateWorkspace} />
        </div>

        {wid && canManage && (
          <form
            onSubmit={handleAddMember}
            className="space-y-2 border-t border-[var(--border-default)] pt-4"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Add workspace member
            </p>
            <input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="teammate@company.com"
              required
              className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <Button type="submit" size="sm" variant="secondary" fullWidth loading={addingMember}>
              Add member
            </Button>
          </form>
        )}

        {wid && members.length > 0 && (
          <div className="space-y-2 border-t border-[var(--border-default)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Members ({members.length})
            </p>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              {members.map((m) => (
                <li key={m._id} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-[var(--text-primary)]">{m.name}</span>
                  <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 capitalize text-[var(--text-muted)]">
                    {m.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>

      <main className="min-w-0 flex-1 space-y-6 p-4 sm:p-6">
        {error && <Alert variant="error">{error}</Alert>}
        {feedback && <Alert variant="success">{feedback}</Alert>}

        {!wid ? (
          <Card className="p-8 text-center">
            <FolderKanban
              className="mx-auto mb-3 h-8 w-8 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">
              Select or create a workspace
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Choose a workspace from the sidebar or create a new one to organize projects and
              tasks.
            </p>
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {activeWorkspace?.name ?? 'Workspace'}
                </h1>
                <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                  Open a project board or create a new project.
                </p>
              </div>
            </div>

            {canManage && (
              <Card className="p-4">
                <form onSubmit={handleCreateProject} className="flex flex-wrap items-end gap-3">
                  <div className="min-w-48 flex-1 space-y-1">
                    <label
                      htmlFor="new-project-name"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Project name
                    </label>
                    <input
                      id="new-project-name"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Website Redesign"
                      required
                      minLength={2}
                      maxLength={80}
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div className="w-40 space-y-1">
                    <label
                      htmlFor="new-project-visibility"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Visibility
                    </label>
                    <select
                      id="new-project-visibility"
                      value={projectVisibility}
                      onChange={(e) => setProjectVisibility(e.target.value as ProjectVisibility)}
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
                    >
                      <option value="workspace">Workspace</option>
                      <option value="private">Private</option>
                    </select>
                  </div>

                  <Button type="submit" size="sm" loading={creatingProject} className="h-9">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Create project
                  </Button>
                </form>
              </Card>
            )}

            {projects.length === 0 ? (
              <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
                No projects available in this workspace yet.
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((p) => (
                  <Link
                    key={p._id}
                    to={`/app/${wid}/projects/${p._id}`}
                    className="group block rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 no-underline shadow-xs transition-colors hover:border-[var(--accent)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                        {p.name}
                      </h2>
                      {p.visibility === 'private' ? (
                        <span
                          title="Private project"
                          aria-label="Private project"
                          className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-xs font-medium text-[var(--warning)]"
                        >
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Private
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                          <Globe className="h-3 w-3" aria-hidden="true" />
                          Workspace
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-[var(--text-muted)]">Open Kanban board →</p>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
