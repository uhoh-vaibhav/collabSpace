import { Router } from 'express';
import mongoose, { type Types } from 'mongoose';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../utils/http-error.js';
import { User } from '../users/user.model.js';
import { Member, Project, Task, Workspace } from './models.js';

const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const name = z.string().trim().min(2).max(80);
const email = z.string().trim().toLowerCase().pipe(z.email());
const labelSchema = z.string().trim().min(1).max(30);
const labelsSchema = z
  .array(labelSchema)
  .max(10, 'At most 10 labels allowed')
  .transform((arr) => Array.from(new Set(arr)));
const dueDateSchema = z
  .union([z.string().trim().min(1), z.null()])
  .refine((val) => val === null || !Number.isNaN(new Date(val).getTime()), 'Invalid due date')
  .transform((val) => (val === null ? null : new Date(val)));

const taskFields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000),
  status: z.enum(['backlog', 'todo', 'in_progress', 'done']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  assignees: z
    .array(id)
    .max(20)
    .transform((arr) => Array.from(new Set(arr))),
  labels: labelsSchema,
  dueDate: dueDateSchema,
};

const MIN_POSITION_GAP = 0.001;

async function membership(workspaceId: unknown, userId: string) {
  const m = await Member.findOne({ workspaceId: id.parse(String(workspaceId)), userId });
  if (!m) throw new HttpError(404, 'Not found');
  return m;
}

async function projectAccess(projectId: unknown, userId: string) {
  const p = await Project.findById(id.parse(String(projectId)));
  if (!p) throw new HttpError(404, 'Not found');
  const me = await membership(p.workspaceId, userId);
  if (p.visibility === 'private' && !p.memberIds.some((m) => String(m) === userId)) {
    throw new HttpError(404, 'Not found');
  }
  return { project: p, me };
}

async function userByEmail(value: string) {
  const user = await User.findOne({ email: value });
  if (!user) throw new HttpError(404, 'No registered user with that email');
  return user;
}

async function getAssignableMembers(project: {
  workspaceId: Types.ObjectId;
  visibility: string;
  memberIds: Types.ObjectId[];
}) {
  const filter: Record<string, unknown> = { workspaceId: project.workspaceId };
  if (project.visibility === 'private') {
    filter.userId = { $in: project.memberIds };
  }
  const rows = await Member.find(filter).populate<{
    userId: { _id: Types.ObjectId; name: string; email: string; avatar?: string } | null;
  }>('userId', 'name email avatar');

  return rows
    .filter((r) => Boolean(r.userId))
    .map((r) => ({
      _id: String(r.userId!._id),
      name: r.userId!.name,
      email: r.userId!.email,
      avatar: r.userId!.avatar ?? '',
      role: r.role,
    }));
}

async function assertValidAssignees(
  project: { workspaceId: Types.ObjectId; visibility: string; memberIds: Types.ObjectId[] },
  assigneeIds: string[],
) {
  if (assigneeIds.length === 0) return;

  const workspaceMembers = await Member.find({
    workspaceId: project.workspaceId,
    userId: { $in: assigneeIds },
  }).select('userId');

  const workspaceMemberIds = new Set(workspaceMembers.map((m) => String(m.userId)));
  const projectMemberIds = new Set(project.memberIds.map((m) => String(m)));

  for (const assigneeId of assigneeIds) {
    if (!workspaceMemberIds.has(assigneeId)) {
      throw new HttpError(400, 'Assignee does not have access to this project');
    }
    if (project.visibility === 'private' && !projectMemberIds.has(assigneeId)) {
      throw new HttpError(400, 'Assignee does not have access to this private project');
    }
  }
}

async function renumberColumnIfNeeded(
  projectId: Types.ObjectId,
  status: 'backlog' | 'todo' | 'in_progress' | 'done',
  force = false,
): Promise<boolean> {
  const columnTasks = await Task.find({ projectId, status })
    .sort({ position: 1, _id: 1 })
    .select('_id position')
    .lean<Array<{ _id: Types.ObjectId; position: number }>>();

  if (columnTasks.length < 2) return false;

  let tightGap = force;
  if (!tightGap) {
    for (let i = 1; i < columnTasks.length; i++) {
      if (columnTasks[i]!.position - columnTasks[i - 1]!.position < MIN_POSITION_GAP) {
        tightGap = true;
        break;
      }
    }
  }
  if (!tightGap) return false;

  const ops = columnTasks.map((t, index) => ({
    updateOne: {
      filter: { _id: t._id },
      update: { $set: { position: (index + 1) * 1000 }, $inc: { version: 1 } },
    },
  }));
  await Task.bulkWrite(ops);
  return true;
}

export const workRouter = Router();
workRouter.use(requireAuth);

workRouter.get('/workspaces', async (_req, res) => {
  const list = await Member.find({ userId: res.locals.userId }).populate<{
    workspaceId: { _id: string; name: string } | null;
  }>('workspaceId');
  res.json({
    data: list
      .filter((m) => Boolean(m.workspaceId))
      .map((m) => ({ _id: m.workspaceId!._id, name: m.workspaceId!.name, role: m.role })),
  });
});

workRouter.post('/workspaces', async (req, res) => {
  const body = z.object({ name }).parse(req.body);
  const userId = res.locals.userId;
  let created: unknown = null;
  await mongoose.connection.transaction(async (session) => {
    const [ws] = await Workspace.create([{ ...body, ownerId: userId }], { session });
    await Member.create([{ workspaceId: ws!._id, userId, role: 'owner' }], { session });
    created = ws;
  });
  res.status(201).json({ data: created });
});

workRouter.get('/workspaces/:wid/members', async (req, res) => {
  const { workspaceId } = await membership(req.params.wid, res.locals.userId);
  const rows = await Member.find({ workspaceId }).populate<{
    userId: { _id: Types.ObjectId; name: string; email: string; avatar?: string } | null;
  }>('userId', 'name email avatar');
  res.json({
    data: rows
      .filter((r) => Boolean(r.userId))
      .map((r) => ({
        _id: String(r.userId!._id),
        name: r.userId!.name,
        email: r.userId!.email,
        avatar: r.userId!.avatar ?? '',
        role: r.role,
      })),
  });
});

workRouter.post('/workspaces/:wid/members', async (req, res) => {
  const me = await membership(req.params.wid, res.locals.userId);
  const body = z
    .object({ email, role: z.enum(['admin', 'member']).default('member') })
    .parse(req.body);
  if (me.role === 'member' || (body.role === 'admin' && me.role !== 'owner')) {
    throw new HttpError(403, 'Not allowed');
  }
  const user = await userByEmail(body.email);
  await Member.create({ workspaceId: me.workspaceId, userId: user._id, role: body.role });
  res.status(201).json({ data: null });
});

workRouter.get('/workspaces/:wid/projects', async (req, res) => {
  const { workspaceId } = await membership(req.params.wid, res.locals.userId);
  const data = await Project.find({
    workspaceId,
    $or: [{ visibility: 'workspace' }, { memberIds: res.locals.userId }],
  });
  res.json({ data });
});

workRouter.post('/workspaces/:wid/projects', async (req, res) => {
  const me = await membership(req.params.wid, res.locals.userId);
  if (me.role === 'member') throw new HttpError(403, 'Not allowed');
  const body = z
    .object({ name, visibility: z.enum(['workspace', 'private']).default('workspace') })
    .parse(req.body);
  const data = await Project.create({
    ...body,
    workspaceId: me.workspaceId,
    memberIds: [me.userId],
  });
  res.status(201).json({ data });
});

workRouter.get('/projects/:pid', async (req, res) => {
  const { project } = await projectAccess(req.params.pid, res.locals.userId);
  res.json({ data: project });
});

workRouter.patch('/projects/:pid', async (req, res) => {
  const { project, me } = await projectAccess(req.params.pid, res.locals.userId);
  if (me.role === 'member') throw new HttpError(403, 'Not allowed');

  const body = z
    .object({
      name: name.optional(),
      visibility: z.enum(['workspace', 'private']).optional(),
    })
    .refine((v) => v.name !== undefined || v.visibility !== undefined, 'No changes provided')
    .parse(req.body);

  const setFields: Record<string, unknown> = {};
  if (body.name !== undefined) setFields.name = body.name;
  if (body.visibility !== undefined) setFields.visibility = body.visibility;
  const update: Record<string, unknown> = { $set: setFields };
  if (body.visibility === 'private') {
    update.$addToSet = { memberIds: me.userId };
  }

  const updated = await Project.findByIdAndUpdate(project._id, update, {
    returnDocument: 'after',
  });
  if (!updated) throw new HttpError(404, 'Not found');

  if (updated.visibility === 'private') {
    await Task.updateMany(
      { projectId: updated._id },
      { $pull: { assignees: { $nin: updated.memberIds } } },
    );
  }

  res.json({ data: updated });
});

workRouter.get('/projects/:pid/members', async (req, res) => {
  const { project } = await projectAccess(req.params.pid, res.locals.userId);
  res.json({ data: await getAssignableMembers(project) });
});

workRouter.post('/projects/:pid/members', async (req, res) => {
  const { project, me } = await projectAccess(req.params.pid, res.locals.userId);
  if (me.role === 'member') throw new HttpError(403, 'Not allowed');

  const body = z
    .object({ email: email.optional(), userId: id.optional() })
    .refine((v) => Boolean(v.email || v.userId), 'Provide email or userId')
    .parse(req.body);

  const user = body.userId ? await User.findById(body.userId) : await userByEmail(body.email!);
  if (!user) throw new HttpError(404, 'User not found');

  await membership(project.workspaceId, user.id);
  const updated = await Project.findByIdAndUpdate(
    project._id,
    { $addToSet: { memberIds: user._id } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(404, 'Not found');
  res.json({ data: await getAssignableMembers(updated) });
});

workRouter.delete('/projects/:pid/members/:userId', async (req, res) => {
  const { project, me } = await projectAccess(req.params.pid, res.locals.userId);
  if (me.role === 'member') throw new HttpError(403, 'Not allowed');

  const targetId = id.parse(String(req.params.userId));
  const targetObjectId = new mongoose.Types.ObjectId(targetId);

  if (project.visibility === 'private') {
    const remaining = project.memberIds.filter((m) => String(m) !== targetId);
    if (remaining.length === 0) {
      throw new HttpError(400, 'A private project must keep at least one member');
    }
  }

  const updated = await Project.findByIdAndUpdate(
    project._id,
    { $pull: { memberIds: targetObjectId } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(404, 'Not found');

  if (updated.visibility === 'private') {
    await Task.updateMany({ projectId: updated._id }, { $pull: { assignees: targetObjectId } });
  }

  res.json({ data: await getAssignableMembers(updated) });
});

workRouter.get('/projects/:pid/tasks', async (req, res) => {
  const { project } = await projectAccess(req.params.pid, res.locals.userId);
  res.json({ data: await Task.find({ projectId: project._id }).sort({ position: 1, _id: 1 }) });
});

workRouter.post('/projects/:pid/tasks', async (req, res) => {
  const { project } = await projectAccess(req.params.pid, res.locals.userId);
  const body = z
    .object({
      title: taskFields.title,
      description: taskFields.description.optional(),
      status: taskFields.status.optional(),
      priority: taskFields.priority.optional(),
      assignees: taskFields.assignees.optional(),
      labels: taskFields.labels.optional(),
      dueDate: taskFields.dueDate.optional(),
    })
    .parse(req.body);

  if (body.assignees) {
    await assertValidAssignees(project, body.assignees);
  }

  const targetStatus = body.status ?? 'backlog';
  const lastInCol = await Task.findOne({ projectId: project._id, status: targetStatus })
    .sort({ position: -1 })
    .select('position')
    .lean<{ position: number } | null>();
  const position = (lastInCol?.position ?? 0) + 1000;

  res.status(201).json({ data: await Task.create({ ...body, projectId: project._id, position }) });
});

workRouter.get('/tasks/:tid', async (req, res) => {
  const task = await Task.findById(id.parse(String(req.params.tid)));
  if (!task) throw new HttpError(404, 'Not found');
  await projectAccess(task.projectId, res.locals.userId);
  res.json({ data: task });
});

workRouter.patch('/tasks/:tid', async (req, res) => {
  const { version, renumber, ...changes } = z
    .object(taskFields)
    .partial()
    .extend({
      position: z.number().finite().optional(),
      renumber: z.boolean().optional(),
      version: z.number().int(),
    })
    .parse(req.body);

  const task = await Task.findById(id.parse(String(req.params.tid)));
  if (!task) throw new HttpError(404, 'Not found');
  const { project } = await projectAccess(task.projectId, res.locals.userId);

  if (changes.assignees !== undefined) {
    await assertValidAssignees(project, changes.assignees);
  }

  const updated = await Task.findOneAndUpdate(
    { _id: task._id, version },
    { $set: changes, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new HttpError(409, 'Task was changed by someone else');

  const didRenumber =
    changes.position !== undefined || changes.status !== undefined || Boolean(renumber)
      ? await renumberColumnIfNeeded(project._id, updated.status, Boolean(renumber))
      : false;

  const finalTask = didRenumber ? await Task.findById(updated._id) : updated;
  res.json({ data: finalTask ?? updated });
});
