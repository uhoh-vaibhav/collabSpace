import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, Trash2, UserPlus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { workService } from '../services/work.service';
import type { MemberUser, ProjectItem, ProjectVisibility, WorkspaceItem } from '../types/work';

export function ProjectSettingsPage() {
  const { workspaceId = '', projectId = '' } = useParams();
  const boardUrl = `/app/${workspaceId}/projects/${projectId}`;

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceItem | null>(null);
  const [projectMembers, setProjectMembers] = useState<MemberUser[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<MemberUser[]>([]);

  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState<ProjectVisibility>('workspace');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    const [proj, spaces, projMembers, wsMembers] = await Promise.all([
      workService.getProject(projectId),
      workService.listWorkspaces(),
      workService.listProjectMembers(projectId),
      workService.listWorkspaceMembers(workspaceId),
    ]);
    setProject(proj);
    setName(proj.name);
    setVisibility(proj.visibility);
    setWorkspace(spaces.find((s) => s._id === workspaceId) ?? null);
    setProjectMembers(projMembers);
    setWorkspaceMembers(wsMembers);
  }, [projectId, workspaceId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      workService.getProject(projectId),
      workService.listWorkspaces(),
      workService.listProjectMembers(projectId),
      workService.listWorkspaceMembers(workspaceId),
    ])
      .then(([proj, spaces, projMembers, wsMembers]) => {
        if (!active) return;
        setProject(proj);
        setName(proj.name);
        setVisibility(proj.visibility);
        setWorkspace(spaces.find((s) => s._id === workspaceId) ?? null);
        setProjectMembers(projMembers);
        setWorkspaceMembers(wsMembers);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId, workspaceId]);

  const canManage = workspace ? workspace.role !== 'member' : false;
  const memberIdsSet = new Set(projectMembers.map((m) => m._id));
  const addableMembers = workspaceMembers.filter((m) => !memberIdsSet.has(m._id));

  async function handleSaveProject(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await workService.updateProject(projectId, { name: name.trim(), visibility });
      await loadAll();
      setNotice('Project settings updated.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setError('');
    setNotice('');
    setAddingMember(true);
    try {
      const updatedMembers = await workService.addProjectMember(projectId, {
        userId: selectedUserId,
      });
      setProjectMembers(updatedMembers);
      setSelectedUserId('');
      setNotice('Member added to project.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(userId: string) {
    setError('');
    setNotice('');
    try {
      const updatedMembers = await workService.removeProjectMember(projectId, userId);
      setProjectMembers(updatedMembers);
      setNotice('Member removed from project.');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl p-6 text-sm text-[var(--text-muted)]">
        Loading project settings...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 p-6">
        <Alert variant="error">{error || 'Project not found or you do not have access.'}</Alert>
        <Link
          to="/app"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to workspaces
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
      </div>

      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          {project.visibility === 'private' && (
            <Lock className="h-5 w-5 text-[var(--warning)]" aria-hidden="true" />
          )}
          Project settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage project visibility and who has access to {project.name}.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {!canManage ? (
        <Alert variant="info">
          Only workspace owners and admins can change project settings or manage project members.
        </Alert>
      ) : (
        <>
          <Card className="p-6">
            <h2 className="mb-4 text-base font-semibold text-[var(--text-primary)]">General</h2>
            <form onSubmit={handleSaveProject} className="space-y-4">
              <Input
                label="Project name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="project-visibility"
                  className="text-sm font-medium text-[var(--text-primary)]"
                >
                  Visibility
                </label>
                <select
                  id="project-visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as ProjectVisibility)}
                  className="h-10 max-w-xs rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="workspace">Workspace (all workspace members)</option>
                  <option value="private">Private (selected members only)</option>
                </select>
                <p className="text-xs text-[var(--text-muted)]">
                  Private projects are visible only to explicitly added members, including workspace
                  owners and admins.
                </p>
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  Save settings
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <h2 className="mb-1 text-base font-semibold text-[var(--text-primary)]">
              Project members ({projectMembers.length})
            </h2>
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              {project.visibility === 'private'
                ? 'Only these members can view this private project or be assigned its tasks.'
                : 'Workspace visibility grants access to all workspace members automatically.'}
            </p>

            {project.visibility === 'private' && addableMembers.length > 0 && (
              <form onSubmit={handleAddMember} className="mb-4 flex flex-wrap gap-2">
                <select
                  aria-label="Workspace member to add"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  required
                  className="h-9 min-w-52 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Select workspace member to add...</option>
                  {addableMembers.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} ({m.email})
                    </option>
                  ))}
                </select>
                <Button type="submit" size="sm" loading={addingMember} className="h-9">
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Add member
                </Button>
              </form>
            )}

            <ul className="divide-y divide-[var(--border-default)]">
              {projectMembers.map((m) => (
                <li
                  key={m._id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{m.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {m.email} · {m.role}
                    </p>
                  </div>
                  {project.visibility === 'private' && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => void handleRemoveMember(m._id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
