import { describe, expect, it } from '@jest/globals';
import request from 'supertest';
import { app } from '../../src/app.js';

async function registerUser(name: string, email: string) {
  const res = await request(app).post('/api/v1/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.data.accessToken as string,
    user: res.body.data.user as { id: string; name: string; email: string },
  };
}

describe('Handoff Features — Theme, Tasks, Reordering & Private Projects', () => {
  it('accepts { theme } directly on PATCH /auth/me and returns theme on user responses', async () => {
    const owner = await registerUser('Owner User', 'owner@example.com');

    const patch = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ theme: 'dark' });

    expect(patch.status).toBe(200);
    expect(patch.body.data.user.theme).toBe('dark');
    expect(patch.body.data.user.preferences.theme).toBe('dark');

    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.theme).toBe('dark');
  });

  it('hides private projects and their tasks from non-members (including workspace owners/admins)', async () => {
    const owner = await registerUser('Owner', 'owner@example.com');
    const admin = await registerUser('Admin', 'admin@example.com');
    const outsider = await registerUser('Outsider', 'outsider@example.com');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Product Team' });
    expect(wsRes.status).toBe(201);
    const wid = wsRes.body.data._id as string;

    // Owner adds Admin as admin
    const addAdmin = await request(app)
      .post(`/api/v1/workspaces/${wid}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: admin.user.email, role: 'admin' });
    expect(addAdmin.status).toBe(201);

    // Admin creates a private project (only Admin is in memberIds initially!)
    const projRes = await request(app)
      .post(`/api/v1/workspaces/${wid}/projects`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Secret Launch', visibility: 'private' });
    expect(projRes.status).toBe(201);
    const pid = projRes.body.data._id as string;

    const taskRes = await request(app)
      .post(`/api/v1/projects/${pid}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ title: 'Confidential Task' });
    expect(taskRes.status).toBe(201);
    const tid = taskRes.body.data._id as string;

    // Workspace owner who is NOT a member of the private project cannot list or read it by URL
    const ownerList = await request(app)
      .get(`/api/v1/workspaces/${wid}/projects`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data).toHaveLength(0);

    const ownerProj = await request(app)
      .get(`/api/v1/projects/${pid}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerProj.status).toBe(404);

    const ownerTasks = await request(app)
      .get(`/api/v1/projects/${pid}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerTasks.status).toBe(404);

    const ownerTaskDetail = await request(app)
      .get(`/api/v1/tasks/${tid}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerTaskDetail.status).toBe(404);

    const outsiderProj = await request(app)
      .get(`/api/v1/projects/${pid}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(outsiderProj.status).toBe(404);
  });

  it('validates task assignees against project access and enforces 409 version conflicts', async () => {
    const owner = await registerUser('Owner', 'owner2@example.com');
    const member = await registerUser('Member', 'member2@example.com');
    const nonMember = await registerUser('NonMember', 'nonmember2@example.com');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Core Team' });
    const wid = wsRes.body.data._id as string;

    await request(app)
      .post(`/api/v1/workspaces/${wid}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: member.user.email, role: 'member' });

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${wid}/projects`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Private App', visibility: 'private' });
    const pid = projRes.body.data._id as string;

    const createTask = await request(app)
      .post(`/api/v1/projects/${pid}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Build API' });
    expect(createTask.status).toBe(201);
    const task = createTask.body.data as { _id: string; version: number };

    // Workspace member WITHOUT private project access cannot be assigned
    const assignNonProjMember = await request(app)
      .patch(`/api/v1/tasks/${task._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: task.version, assignees: [member.user.id] });
    expect(assignNonProjMember.status).toBe(400);

    // Non-workspace user cannot be assigned
    const assignOutsider = await request(app)
      .patch(`/api/v1/tasks/${task._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: task.version, assignees: [nonMember.user.id] });
    expect(assignOutsider.status).toBe(400);

    // Add member to private project -> now assignment succeeds
    const addProjMember = await request(app)
      .post(`/api/v1/projects/${pid}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: member.user.id });
    expect(addProjMember.status).toBe(200);
    expect(addProjMember.body.data.map((m: { _id: string }) => m._id)).toContain(member.user.id);

    const edit1 = await request(app)
      .patch(`/api/v1/tasks/${task._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        version: task.version,
        description: 'Implement endpoints safely',
        assignees: [member.user.id],
        labels: ['backend', 'v1'],
        dueDate: '2026-12-31',
      });
    expect(edit1.status).toBe(200);
    expect(edit1.body.data.version).toBe(2);
    expect(edit1.body.data.labels).toEqual(['backend', 'v1']);
    expect(edit1.body.data.assignees).toEqual([member.user.id]);

    // Second edit with stale version gets 409
    const edit2Stale = await request(app)
      .patch(`/api/v1/tasks/${task._id}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ version: task.version, title: 'Conflicting edit' });
    expect(edit2Stale.status).toBe(409);
  });

  it('enforces private project rules on member removal, last member, and visibility switch', async () => {
    const owner = await registerUser('Owner', 'owner3@example.com');
    const member = await registerUser('Member', 'member3@example.com');

    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Alpha' });
    const wid = wsRes.body.data._id as string;

    await request(app)
      .post(`/api/v1/workspaces/${wid}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ email: member.user.email, role: 'member' });

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${wid}/projects`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Alpha Proj', visibility: 'private' });
    const pid = projRes.body.data._id as string;

    // Cannot remove the last remaining member of a private project
    const removeLast = await request(app)
      .delete(`/api/v1/projects/${pid}/members/${owner.user.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(removeLast.status).toBe(400);

    // Add member and assign them a task
    await request(app)
      .post(`/api/v1/projects/${pid}/members`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ userId: member.user.id });

    const taskRes = await request(app)
      .post(`/api/v1/projects/${pid}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Assigned task', assignees: [member.user.id] });
    const tid = taskRes.body.data._id as string;

    // Member cannot edit project settings
    const memberPatch = await request(app)
      .patch(`/api/v1/projects/${pid}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ name: 'Renamed by member' });
    expect(memberPatch.status).toBe(403);

    // Removing member from private project also unassigns them from tasks
    const removeMember = await request(app)
      .delete(`/api/v1/projects/${pid}/members/${member.user.id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(removeMember.status).toBe(200);

    const taskAfter = await request(app)
      .get(`/api/v1/tasks/${tid}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(taskAfter.status).toBe(200);
    expect(taskAfter.body.data.assignees).toEqual([]);

    // Switching workspace -> private keeps current user as member
    await request(app)
      .patch(`/api/v1/projects/${pid}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ visibility: 'workspace' });
    const backToPrivate = await request(app)
      .patch(`/api/v1/projects/${pid}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ visibility: 'private' });
    expect(backToPrivate.status).toBe(200);
    expect(backToPrivate.body.data.memberIds).toContain(owner.user.id);
  });

  it('renumbers column positions on the server when adjacent position gap becomes too small', async () => {
    const owner = await registerUser('Owner', 'owner4@example.com');
    const wsRes = await request(app)
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Order Team' });
    const wid = wsRes.body.data._id as string;

    const projRes = await request(app)
      .post(`/api/v1/workspaces/${wid}/projects`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ name: 'Order Board', visibility: 'workspace' });
    const pid = projRes.body.data._id as string;

    const t1 = (
      await request(app)
        .post(`/api/v1/projects/${pid}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'First', status: 'todo' })
    ).body.data;
    expect(t1.position).toBe(1000);
    const t2 = (
      await request(app)
        .post(`/api/v1/projects/${pid}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Second', status: 'todo' })
    ).body.data;
    const t3 = (
      await request(app)
        .post(`/api/v1/projects/${pid}/tasks`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ title: 'Third', status: 'todo' })
    ).body.data;

    // t1=1000, t2=2000, t3=3000 initially. Move t2 to 1000.0015 (gap 0.0015 >= 0.001, no renumber yet),
    // then move t3 between t1 and t2 at 1000.00075 -> gap < 0.001 triggers server renumber.
    const moveT2 = await request(app)
      .patch(`/api/v1/tasks/${t2._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: t2.version, position: 1000.0015 });
    expect(moveT2.status).toBe(200);

    const tightMove = await request(app)
      .patch(`/api/v1/tasks/${t3._id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ version: t3.version, position: 1000.00075 });
    expect(tightMove.status).toBe(200);

    const list = await request(app)
      .get(`/api/v1/projects/${pid}/tasks`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.map((t: { title: string }) => t.title)).toEqual([
      'First',
      'Third',
      'Second',
    ]);
    expect(list.body.data.map((t: { position: number }) => t.position)).toEqual([1000, 2000, 3000]);
  });
});
