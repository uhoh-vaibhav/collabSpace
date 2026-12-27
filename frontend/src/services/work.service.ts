import type {
  MemberUser,
  ProjectItem,
  ProjectVisibility,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WorkspaceItem,
} from '../types/work';
import { api } from './api';

export const workService = {
  listWorkspaces() {
    return api<WorkspaceItem[]>('/workspaces');
  },

  createWorkspace(name: string) {
    return api<WorkspaceItem>('/workspaces', 'POST', { name });
  },

  listWorkspaceMembers(workspaceId: string) {
    return api<MemberUser[]>(`/workspaces/${workspaceId}/members`);
  },

  addWorkspaceMember(workspaceId: string, email: string, role: 'admin' | 'member' = 'member') {
    return api<null>(`/workspaces/${workspaceId}/members`, 'POST', { email, role });
  },

  listProjects(workspaceId: string) {
    return api<ProjectItem[]>(`/workspaces/${workspaceId}/projects`);
  },

  createProject(workspaceId: string, data: { name: string; visibility: ProjectVisibility }) {
    return api<ProjectItem>(`/workspaces/${workspaceId}/projects`, 'POST', data);
  },

  getProject(projectId: string) {
    return api<ProjectItem>(`/projects/${projectId}`);
  },

  updateProject(projectId: string, data: { name?: string; visibility?: ProjectVisibility }) {
    return api<ProjectItem>(`/projects/${projectId}`, 'PATCH', data);
  },

  listProjectMembers(projectId: string) {
    return api<MemberUser[]>(`/projects/${projectId}/members`);
  },

  addProjectMember(projectId: string, data: { email?: string; userId?: string }) {
    return api<MemberUser[]>(`/projects/${projectId}/members`, 'POST', data);
  },

  removeProjectMember(projectId: string, userId: string) {
    return api<MemberUser[]>(`/projects/${projectId}/members/${userId}`, 'DELETE');
  },

  listTasks(projectId: string) {
    return api<TaskItem[]>(`/projects/${projectId}/tasks`);
  },

  createTask(
    projectId: string,
    data: {
      title: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assignees?: string[];
      labels?: string[];
      dueDate?: string | null;
    },
  ) {
    return api<TaskItem>(`/projects/${projectId}/tasks`, 'POST', data);
  },

  getTask(taskId: string) {
    return api<TaskItem>(`/tasks/${taskId}`);
  },

  updateTask(
    taskId: string,
    data: {
      version: number;
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      assignees?: string[];
      labels?: string[];
      dueDate?: string | null;
      position?: number;
      renumber?: boolean;
    },
  ) {
    return api<TaskItem>(`/tasks/${taskId}`, 'PATCH', data);
  },
};
