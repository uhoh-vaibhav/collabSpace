import { useEffect, useState } from 'react';
import { ArrowLeft, Lock, Settings } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Board from '../Board';
import { Alert } from '../components/ui/Alert';
import { Card } from '../components/ui/Card';
import { workService } from '../services/work.service';
import type { ProjectItem, WorkspaceItem } from '../types/work';

export function ProjectBoardPage() {
  const { workspaceId = '', projectId = '' } = useParams();
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([workService.getProject(projectId), workService.listWorkspaces()])
      .then(([proj, spaces]) => {
        if (!active) return;
        setProject(proj);
        setWorkspace(spaces.find((s) => s._id === workspaceId) ?? null);
        setError('');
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

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-6 text-sm text-[var(--text-muted)]">
        Loading project...
      </div>
    );
  }

  if (error || !project) {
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

  const canManage = workspace ? workspace.role !== 'member' : false;

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6">
      <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            to={`/app?workspace=${workspaceId}`}
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] no-underline hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {workspace?.name ?? 'Workspaces'}
          </Link>
          <span className="text-[var(--text-muted)]">/</span>
          <h1 className="flex items-center gap-1.5 text-base font-semibold text-[var(--text-primary)]">
            {project.visibility === 'private' && (
              <Lock className="h-4 w-4 text-[var(--warning)]" aria-label="Private project" />
            )}
            <span>{project.name}</span>
          </h1>
        </div>

        {canManage && (
          <Link
            to={`/app/${workspaceId}/projects/${projectId}/settings`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] no-underline hover:bg-[var(--bg-subtle)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Project settings
          </Link>
        )}
      </Card>

      <Board workspaceId={workspaceId} projectId={projectId} />
    </div>
  );
}
