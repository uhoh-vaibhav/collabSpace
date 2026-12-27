import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { computeDropMove } from '../src/features/tasks/board-utils';
import { ApiError } from '../src/services/api';
import { workService } from '../src/services/work.service';
import { useAuthStore } from '../src/store/auth.store';
import type { AuthUser } from '../src/types/auth';
import type { MemberUser, ProjectItem, TaskItem, WorkspaceItem } from '../src/types/work';

const authUser: AuthUser = {
  id: 'u1',
  name: 'Owner User',
  email: 'owner@example.com',
  avatar: '',
  emailVerified: true,
  theme: 'system',
  preferences: { theme: 'system', timezone: 'UTC' },
  hasPassword: true,
  googleLinked: false,
};

const workspace: WorkspaceItem = { _id: 'w1', name: 'Product', role: 'owner' };
const members: MemberUser[] = [
  { _id: 'u1', name: 'Owner User', email: 'owner@example.com', avatar: '', role: 'owner' },
  { _id: 'u2', name: 'Alex Member', email: 'alex@example.com', avatar: '', role: 'member' },
];
const privateProject: ProjectItem = {
  _id: 'p1',
  workspaceId: 'w1',
  name: 'Private Core',
  visibility: 'private',
  memberIds: ['u1', 'u2'],
};

const sampleTasks: TaskItem[] = [
  {
    _id: 't1',
    projectId: 'p1',
    title: 'First task',
    description: '',
    status: 'todo',
    priority: 'medium',
    assignees: ['u1'],
    labels: ['frontend'],
    dueDate: '2020-01-01T00:00:00.000Z',
    position: 1000,
    version: 1,
  },
  {
    _id: 't2',
    projectId: 'p1',
    title: 'Hidden filtered task',
    description: '',
    status: 'todo',
    priority: 'low',
    assignees: ['u2'],
    labels: ['backend'],
    dueDate: null,
    position: 2000,
    version: 1,
  },
  {
    _id: 't3',
    projectId: 'p1',
    title: 'Third task',
    description: '',
    status: 'todo',
    priority: 'urgent',
    assignees: ['u1'],
    labels: ['frontend'],
    dueDate: null,
    position: 3000,
    version: 1,
  },
];

describe('Handoff Frontend Features', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: authUser,
      status: 'authenticated',
      googleEnabled: false,
    });
  });

  it('computes midpoint positions using the FULL column even when tasks are filtered', () => {
    // Moving t1 (pos 1000) before t3 (pos 3000) while t2 (pos 2000) sits between them in the full column:
    const moveMid = computeDropMove(sampleTasks, 't1', 'todo', 't3');
    expect(moveMid).toEqual({ status: 'todo', position: 2500, renumber: false });

    // Moving t3 before first card t1 -> next - 1000
    const moveFirst = computeDropMove(sampleTasks, 't3', 'todo', 't1');
    expect(moveFirst).toEqual({ status: 'todo', position: 0, renumber: false });

    // Dropping on empty column space -> last + 1000
    const moveLast = computeDropMove(sampleTasks, 't1', 'todo');
    expect(moveLast).toEqual({ status: 'todo', position: 4000, renumber: false });

    // Tight gap flags renumber: true
    const tightTasks: TaskItem[] = [
      { ...sampleTasks[0]!, position: 1000 },
      { ...sampleTasks[1]!, position: 1000.0005 },
      { ...sampleTasks[2]!, position: 3000 },
    ];
    const tightMove = computeDropMove(tightTasks, 't3', 'todo', 't2');
    expect(tightMove).toEqual({ status: 'todo', position: 1000.00025, renumber: true });
  });

  it('renders URL-synced filters, overdue badges, and private lock icon on board', async () => {
    vi.spyOn(workService, 'getProject').mockResolvedValue(privateProject);
    vi.spyOn(workService, 'listWorkspaces').mockResolvedValue([workspace]);
    vi.spyOn(workService, 'listTasks').mockResolvedValue(sampleTasks);
    vi.spyOn(workService, 'listProjectMembers').mockResolvedValue(members);

    render(
      <MemoryRouter initialEntries={['/app/w1/projects/p1?priority=medium&label=frontend']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('First task')).toBeInTheDocument();
    expect(screen.queryByText('Hidden filtered task')).not.toBeInTheDocument();
    expect(screen.queryByText('Third task')).not.toBeInTheDocument();
    expect(screen.getByText(/overdue/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Private project')).toBeInTheDocument();
  });

  it('preserves user draft on 409 conflict and allows reloading latest task', async () => {
    const initialTask = { ...sampleTasks[0]!, version: 1 };
    const latestTask = { ...sampleTasks[0]!, title: 'Server updated title', version: 2 };

    const getTaskSpy = vi
      .spyOn(workService, 'getTask')
      .mockResolvedValueOnce(initialTask)
      .mockResolvedValueOnce(latestTask);
    vi.spyOn(workService, 'listProjectMembers').mockResolvedValue(members);
    vi.spyOn(workService, 'updateTask').mockRejectedValue(
      new ApiError('Task was changed by someone else', 409),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/app/w1/projects/p1/tasks/t1']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    const titleInput = await screen.findByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'My unsaved draft title');
    await user.click(screen.getByRole('button', { name: /save task/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      /draft changes have been preserved/i,
    );
    expect((screen.getByLabelText(/title/i) as HTMLInputElement).value).toBe(
      'My unsaved draft title',
    );

    await user.click(screen.getByRole('button', { name: /reload latest task/i }));

    await waitFor(() => {
      expect((screen.getByLabelText(/title/i) as HTMLInputElement).value).toBe(
        'Server updated title',
      );
    });
    expect(getTaskSpy).toHaveBeenCalledTimes(2);
  });

  it('shows NotFoundPage for unknown routes', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown/page/path']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });

  it('supports private project creation with visibility picker on Dashboard', async () => {
    vi.spyOn(workService, 'listWorkspaces').mockResolvedValue([workspace]);
    vi.spyOn(workService, 'listProjects').mockResolvedValue([privateProject]);
    vi.spyOn(workService, 'listWorkspaceMembers').mockResolvedValue(members);
    const createProjSpy = vi.spyOn(workService, 'createProject').mockResolvedValue(privateProject);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/app?workspace=w1']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Private Core')).toBeInTheDocument();
    expect(screen.getByLabelText('Private project')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/project name/i), 'New Secret Project');
    await user.selectOptions(screen.getByLabelText(/visibility/i), 'private');
    await user.click(screen.getByRole('button', { name: /create project/i }));

    await waitFor(() => {
      expect(createProjSpy).toHaveBeenCalledWith('w1', {
        name: 'New Secret Project',
        visibility: 'private',
      });
    });
  });

  it('manages project visibility and members on ProjectSettingsPage', async () => {
    const soloMemberList = [members[0]!];
    const soloProject: ProjectItem = { ...privateProject, memberIds: ['u1'] };

    vi.spyOn(workService, 'getProject').mockResolvedValue(soloProject);
    vi.spyOn(workService, 'listWorkspaces').mockResolvedValue([workspace]);
    vi.spyOn(workService, 'listProjectMembers').mockResolvedValue(soloMemberList);
    vi.spyOn(workService, 'listWorkspaceMembers').mockResolvedValue(members);
    const addMemberSpy = vi.spyOn(workService, 'addProjectMember').mockResolvedValue(members);
    const removeMemberSpy = vi
      .spyOn(workService, 'removeProjectMember')
      .mockResolvedValue(soloMemberList);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/app/w1/projects/p1/settings']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /project settings/i })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/workspace member to add/i), 'u2');
    await user.click(screen.getByRole('button', { name: /add member/i }));

    await waitFor(() => {
      expect(addMemberSpy).toHaveBeenCalledWith('p1', { userId: 'u2' });
    });

    const removeButtons = await screen.findAllByRole('button', { name: /remove/i });
    expect(removeButtons).toHaveLength(2);
    await user.click(removeButtons[1]!);

    await waitFor(() => {
      expect(removeMemberSpy).toHaveBeenCalledWith('p1', 'u2');
    });
  });
});
