import { Schema, model } from 'mongoose';

const id = { type: Schema.Types.ObjectId, required: true };
const text = { type: String, required: true, trim: true };
const opts = { timestamps: true };

export const Workspace = model('Workspace', new Schema({ name: text, ownerId: id }, opts));

const member = new Schema(
  {
    workspaceId: { ...id, ref: 'Workspace' },
    userId: { ...id, ref: 'User' },
    role: { type: String, enum: ['owner', 'admin', 'member'], required: true },
  },
  opts,
);
member.index({ workspaceId: 1, userId: 1 }, { unique: true });
export const Member = model('Member', member);

export const Project = model(
  'Project',
  new Schema(
    {
      workspaceId: { ...id, ref: 'Workspace', index: true },
      name: text,
      visibility: { type: String, enum: ['workspace', 'private'], default: 'workspace' },
      memberIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    },
    opts,
  ),
);

const task = new Schema(
  {
    projectId: { ...id, ref: 'Project' },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', trim: true, maxlength: 5000 },
    status: {
      type: String,
      enum: ['backlog', 'todo', 'in_progress', 'done'],
      default: 'backlog',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    assignees: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    labels: { type: [String], default: [] },
    dueDate: { type: Date, default: null },
    position: { type: Number, default: Date.now },
    version: { type: Number, default: 1 },
  },
  opts,
);
task.index({ projectId: 1, status: 1, position: 1 });
task.index({ projectId: 1, assignees: 1 });
export const Task = model('Task', task);
