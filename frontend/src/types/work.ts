export type Role = 'owner' | 'admin' | 'member';
export type ProjectVisibility = 'workspace' | 'private';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface WorkspaceItem {
  _id: string;
  name: string;
  role: Role;
}

export interface MemberUser {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  role: Role;
}

export interface ProjectItem {
  _id: string;
  workspaceId: string;
  name: string;
  visibility: ProjectVisibility;
  memberIds: string[];
}

export interface TaskItem {
  _id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignees: string[];
  labels: string[];
  dueDate: string | null;
  position: number;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}
