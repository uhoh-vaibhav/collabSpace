# CollabSpace

## Project Overview, Product Requirements & Technical Implementation Plan

**Document version:** 1.0\
**Status:** Approved project blueprint\
**Project type:** Full-stack, multi-tenant SaaS application\
**Primary goal:** Build a production-minded portfolio project that
demonstrates practical frontend, backend, database, security, real-time,
testing, and deployment skills.

------------------------------------------------------------------------

## 1. Executive Summary

**CollabSpace** is a web-based team collaboration and project management
platform. It gives teams one shared place to organize work, manage
projects, assign tasks, discuss work, share files, track progress, and
stay informed about changes.

The product combines a project dashboard, Kanban task boards, workspace
and member management, task discussions, notifications, calendar views,
and productivity analytics.

The project will be developed as a complete product, but delivered
incrementally through independently testable milestones. The initial
release will focus on a secure foundation and core collaboration
workflows. Advanced capabilities will be introduced after the underlying
product is reliable.

### Product tagline

> One workspace. Every project. Better collaboration.

### Product decisions

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Product                             CollabSpace

  Product category                    Team collaboration and project
                                      management SaaS

  Application                         Responsive web application

  Architecture                        Modular monolith

  Frontend                            React, TypeScript, Vite

  Backend                             Node.js, Express.js, TypeScript

  Database                            MongoDB Atlas with Mongoose

  Authentication                      Email/password and Google OAuth

  Real-time communication             Socket.IO

  Background jobs                     Redis and BullMQ

  File storage                        Cloudinary

  Client/server data                  TanStack Query and Zustand

  Styling                             Tailwind CSS and shared design
                                      tokens

  Themes                              Both dark and light, with system
                                      preference support

  Testing                             Jest, Supertest, Playwright

  Deployment                          Vercel for frontend; Render or a
                                      suitable Node hosting service for
                                      backend

  Source control                      Git and GitHub
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 2. Problem Statement

Small teams, student groups, freelancers, agencies, and startups often
spread their work across several disconnected tools. Project plans may
live in one application, task assignments in another, discussions in
chat, and files in separate storage.

This fragmentation can cause:

-   Unclear ownership of tasks.
-   Missed deadlines and forgotten follow-ups.
-   Discussions separated from the work they relate to.
-   Limited visibility into project progress.
-   Repeated manual status updates.
-   Difficulty understanding team workload.

CollabSpace addresses these problems by connecting project organization,
task execution, team collaboration, and progress tracking in one
workspace.

## 3. Product Vision and Goals

### Vision

Create a clear, approachable workspace where teams can coordinate
projects and understand what needs to happen next.

### Primary goals

1.  Let users create or join multiple workspaces.
2.  Let workspace owners and admins invite and manage team members.
3.  Let teams create projects and organize work into tasks.
4.  Provide a Kanban board for visual task management.
5.  Support task discussions, mentions, and file attachments.
6.  Synchronize important changes in real time.
7.  Persist notifications so users do not miss updates while offline.
8.  Provide calendar and analytics views.
9.  Protect workspace and project data through server-side
    authorization.
10. Deliver a responsive, accessible interface with dark and light
    themes.

### Target users

-   Student project teams.
-   Small software and product teams.
-   Startups and small businesses.
-   Freelancers and creative agencies.
-   Project coordinators and team leads.

### Product principles

-   **Clarity:** Make ownership, status, and deadlines easy to
    understand.
-   **Low friction:** Common actions should take as few steps as
    practical.
-   **Reliability:** The database is the source of truth.
-   **Security:** Users only access workspaces and projects they are
    authorized to access.
-   **Maintainability:** Keep modules and responsibilities clearly
    separated.
-   **Progressive complexity:** Start with useful core workflows; add
    advanced capabilities when needed.

------------------------------------------------------------------------

## 4. Scope and Feature Priorities

The product vision includes all modules below. Implementation priority
determines when each module is built.

### P0 --- Core product

These features are required before the first usable product release:

-   Registration and login.
-   Email/password authentication.
-   Google OAuth.
-   User profile.
-   Workspace creation and switching.
-   Workspace membership and roles.
-   Invitations.
-   Project creation and membership.
-   Task creation, editing, assignment, and status.
-   Kanban board with drag-and-drop.
-   Basic filtering and search.
-   Server-side access control.

### P1 --- Collaboration

-   Task comments and replies.
-   Real-time task updates.
-   Activity history.
-   1.  
-   In-app notifications.
-   Project and workspace activity feed.

### P2 --- Productivity and administration

-   File attachments.
-   Email notifications.
-   Calendar view.
-   Analytics dashboard.
-   Redis and BullMQ background jobs.
-   Saved views.
-   Advanced filtering and sorting.

### P3 --- Polish and future enhancements

-   Command palette.
-   Keyboard shortcuts.
-   Additional accessibility improvements.
-   More advanced reporting.
-   Optional integrations.
-   Potential AI-assisted productivity features, only if they solve a
    demonstrated user problem.

### Explicit non-goals for the first release

To keep the project focused, the first release will not include:

-   Video or voice conferencing.
-   A full Slack-style direct messaging system.
-   Native Android or iOS applications.
-   Complex enterprise billing and subscription management.
-   Microservices.
-   AI features added solely for marketing or resume keywords.

------------------------------------------------------------------------

## 5. User Roles and Access Model

Workspace roles and project membership must be treated separately. A
user's workspace role does not automatically grant access to every
private project.

  -----------------------------------------------------------------------
  Role                                Intended permissions
  ----------------------------------- -----------------------------------
  Owner                               Full workspace control, ownership
                                      transfer, workspace deletion

  Admin                               Manage workspace settings, members,
                                      invitations, and projects

  Member                              Participate in projects and manage
                                      permitted work

  Guest                               Access only projects explicitly
                                      shared with them
  -----------------------------------------------------------------------

Project membership may provide additional restrictions. For example, a
workspace member who is not a member of a private project must not be
able to read its tasks.

### Authorization rules

-   All protected API operations must authenticate the user.
-   Every workspace-owned resource must be checked against the user's
    workspace membership.
-   Private project access must also check project membership.
-   The backend must derive permissions from trusted database records,
    not role values sent by the browser.
-   Socket.IO room membership must be authorized on the server.
-   Changing an ID in a URL or request body must never grant access to
    another user's data.
-   Ownership transfer and workspace deletion require explicit
    owner-level permission.

------------------------------------------------------------------------

## 6. Functional Requirements

### 6.1 Authentication and user accounts

Users must be able to:

-   Register using name, email, and password.
-   Log in using email and password.
-   Authenticate using Google OAuth.
-   Verify their email address.
-   Request a password reset.
-   Set a new password using a short-lived, single-use reset token.
-   Log out and revoke the active refresh-token session.
-   View and update their profile.
-   Manage account sessions where supported.

Security requirements:

-   Hash passwords using bcrypt or another appropriate password-hashing
    algorithm.
-   Never return password hashes or secret tokens in API responses.
-   Normalize email addresses and enforce uniqueness.
-   Use short-lived access tokens.
-   Store refresh tokens securely, preferably in HTTP-only cookies.
-   Hash refresh tokens before storing them in the database.
-   Rotate refresh tokens and revoke sessions on logout.
-   Use secure cookie settings appropriate to the deployment
    environment.
-   Validate OAuth state and callback behavior.
-   Link an existing account to Google only after verifying ownership
    safely.
-   Rate-limit authentication and password-reset endpoints.
-   Avoid revealing whether an email address exists in password-reset
    responses.

### 6.2 Workspace management

-   Create a workspace.
-   Edit workspace name and description.
-   Switch between workspaces.
-   View workspace members.
-   Invite users by email.
-   Accept or decline invitations.
-   Change member roles according to permission rules.
-   Remove members.
-   Transfer ownership.
-   Delete a workspace with appropriate confirmation and authorization.

### 6.3 Project management

-   Create, view, edit, archive, and restore projects.
-   Set project descriptions, colors, dates, and visibility.
-   Add and remove project members.
-   Display project progress.
-   Filter projects by status and membership.
-   Restrict private projects to authorized users.

### 6.4 Task management

Each task should support:

-   Title and description.
-   Status and priority.
-   One or more assignees.
-   Due date.
-   Labels.
-   Position within a Kanban column.
-   Creator and timestamps.
-   Comments and activity history.
-   Attachments.
-   Subtasks and checklists in a later iteration.

Initial statuses:

-   Backlog
-   Todo
-   In Progress
-   Done

Initial priorities:

-   Low
-   Medium
-   High
-   Urgent

### 6.5 Kanban board

-   Display tasks grouped by status.
-   Support drag-and-drop movement.
-   Support task creation from a column.
-   Allow reordering within a column.
-   Filter by assignee, priority, and label.
-   Search tasks.
-   Show useful task details on cards.
-   Synchronize persisted changes with other authorized users.

Task movement must be validated and saved on the server. The frontend
may use optimistic updates, but it must roll back or reconcile the UI if
the server rejects the operation.

### 6.6 Collaboration

-   Add comments to tasks.
-   Support replies to comments.
-   Mention workspace or project members.
-   Upload task attachments.
-   View task activity.
-   Display recent workspace and project activity.

### 6.7 Notifications

Notification types may include:

-   Task assigned.
-   Mention received.
-   Comment added to a relevant task.
-   Workspace invitation received.
-   Project membership changed.
-   Deadline approaching.
-   Relevant project or workspace update.

Notifications must be stored persistently. Socket.IO may deliver them
immediately to online users, but offline users must still be able to
retrieve them later.

### 6.8 Calendar

-   Display tasks by due date.
-   Provide monthly calendar navigation.
-   Show project milestones.
-   Filter by project and assignee.
-   Open the related task from a calendar item.

### 6.9 Analytics

Workspace and project dashboards should show metrics derived from actual
stored data:

-   Total and active projects.
-   Completed projects.
-   Total tasks.
-   Tasks by status and priority.
-   Overdue tasks.
-   Tasks completed over time.
-   Member workload.
-   Weekly activity.

Metrics must use clearly defined calculations. For example, project
completion should be calculated from eligible task records, with a
documented rule for archived or cancelled tasks.

### 6.10 Search and productivity

-   Search projects and tasks.
-   Search members where authorized.
-   Filter and sort task lists.
-   Save useful views.
-   Provide a command palette and keyboard shortcuts in a later
    iteration.

------------------------------------------------------------------------

## 7. User Journeys

### New user journey

1.  User opens CollabSpace.
2.  User registers with email/password or Google.
3.  User verifies their email when required.
4.  User creates a workspace or accepts an invitation.
5.  Workspace owner invites teammates.
6.  User lands on the workspace dashboard.

### Project workflow

1.  Authorized user creates a project.
2.  Project members are added.
3.  Team creates tasks.
4.  Tasks receive assignees, priorities, and due dates.
5.  Members move tasks across Kanban columns.
6.  Members discuss tasks through comments and mentions.
7.  Relevant changes create activity records and notifications.
8.  Team reviews project progress and analytics.

### Invitation workflow

1.  Owner or authorized admin enters an email and role.
2.  Backend validates permission and creates an invitation.
3.  A random invitation token is generated; only its hash is stored.
4.  Invitation email is sent.
5.  Recipient opens the invitation link.
6.  Backend validates token, expiration, and invitation status.
7.  Membership is created safely and the invitation is marked accepted.
8.  Relevant activity and notification records are created.

------------------------------------------------------------------------

## 8. User Interface and Design System

### Design direction

CollabSpace will use a premium, minimal SaaS design. Both dark and light
themes are required.

Design references may include the clarity and density of modern
project-management products, but the interface, branding, and components
must be original.

### Visual principles

-   Neutral charcoal surfaces in dark mode.
-   Soft off-white surfaces in light mode.
-   Indigo/violet as the primary accent.
-   Restrained borders and shadows.
-   Clear typography using Inter or a similar readable font.
-   Lucide icons.
-   Consistent spacing and sizing.
-   Subtle hover, focus, and transition states.
-   Responsive sidebar and navigation.
-   Clear empty, loading, error, and success states.

### Theme behavior

-   Support Light, Dark, and System preferences.
-   Respect the operating system preference when System is selected.
-   Allow users to switch themes manually.
-   Persist the preference in the user profile for signed-in users and
    locally for pre-authentication or temporary use.
-   Use shared semantic design tokens so components do not need separate
    implementations for each theme.
-   Avoid hard-coded colors inside individual components.

### Main routes

  Route                              Purpose
  ---------------------------------- ----------------------------
  `/login`                           Login
  `/register`                        Registration
  `/forgot-password`                 Password reset request
  `/reset-password`                  Set a new password
  `/onboarding`                      Create or join a workspace
  `/app`                             Workspace dashboard
  `/app/projects`                    Project listing
  `/app/projects/:projectId`         Project overview
  `/app/projects/:projectId/board`   Kanban board
  `/app/tasks/:taskId`               Task details
  `/app/calendar`                    Calendar
  `/app/analytics`                   Analytics
  `/app/inbox`                       Notifications
  `/app/settings`                    Workspace settings

The backend remains the authority for permissions even when frontend
routes are protected.

------------------------------------------------------------------------

## 9. Technical Architecture

### Architecture choice: Modular monolith

The backend will be one deployable application organized into domain
modules. This is simpler to develop, test, deploy, and operate than
microservices for the intended project size.

Each module owns its routes, controller, service, validation, and model
where appropriate.

### High-level architecture

``` text
                 React + TypeScript
                         |
                  HTTP / REST API
                         |
              Express.js Application
                         |
        ---------------------------------
        |               |               |
   Auth & RBAC     Domain Modules    Socket.IO
        |          (Projects, Tasks,     |
        |           Workspaces, etc.)    |
        |               |               |
        --------------- | ---------------
                        |
                 MongoDB Atlas
                        |
              -------------------
              |                 |
          Redis Cache       Persistent Jobs
                                |
                             BullMQ
                                |
                         Background Workers
                                |
                      Email / Notifications
```

### Frontend responsibilities

-   Render pages and reusable UI components.
-   Manage local UI state.
-   Fetch and cache server data.
-   Validate forms for usability.
-   Display loading, error, and empty states.
-   Connect to authorized real-time events.
-   Perform optimistic updates where appropriate.
-   Never be trusted as the source of authorization decisions.

### Backend responsibilities

-   Authenticate requests.
-   Authorize workspace and project operations.
-   Validate incoming data.
-   Execute business rules.
-   Read and write database records.
-   Create activity and notification records.
-   Emit real-time events after successful persistence.
-   Schedule background jobs.
-   Return consistent API responses and safe error messages.

### Data ownership

MongoDB is the source of truth for application data. Socket.IO events,
browser state, and caches are delivery or presentation mechanisms, not
authoritative records.

------------------------------------------------------------------------

## 10. Technology Stack and Why It Is Used

  -----------------------------------------------------------------------
  Technology              Role                    Reason
  ----------------------- ----------------------- -----------------------
  React                   UI library              Component-based
                                                  interactive interface

  TypeScript              Frontend and backend    Static typing and
                          language                maintainability

  Vite                    Frontend tooling        Fast development and
                                                  build

  Tailwind CSS            Styling                 Consistent responsive
                                                  styling

  Zustand                 Client state            Lightweight UI state
                                                  management

  TanStack Query          Server state            Fetching, caching,
                                                  invalidation, mutations

  Node.js                 Runtime                 JavaScript/TypeScript
                                                  backend

  Express.js              HTTP framework          REST API and middleware

  MongoDB Atlas           Database                Managed document
                                                  database

  Mongoose                ODM                     Schemas, models,
                                                  validation helpers

  Socket.IO               Real-time transport     Live collaboration
                                                  events

  Redis                   Cache and job           Shared fast data and
                          infrastructure          queue support

  BullMQ                  Background jobs         Retryable asynchronous
                                                  processing

  Cloudinary              File storage            Managed file and image
                                                  handling

  Zod                     Validation              Runtime validation and
                                                  typed schemas

  Jest                    Unit testing            Test business logic

  Supertest               API testing             Test HTTP endpoints

  Playwright              E2E testing             Test user journeys in a
                                                  browser

  Docker                  Containerization        Reproducible
                                                  environments

  GitHub Actions          CI                      Automated checks

  Vercel                  Frontend hosting        Frontend deployment

  Render or equivalent    Backend hosting         Node.js service and
                                                  worker hosting
  -----------------------------------------------------------------------

### Dependency discipline

Do not add every dependency at project initialization. Install tools
when their milestone requires them. Keep versions consistent and commit
the lockfile.

Redis, BullMQ, Cloudinary, and advanced real-time behavior should be
introduced when the core application is working, not before.

------------------------------------------------------------------------

## 11. Database Design

MongoDB Atlas will store application records. Related records will
generally use references so membership, access control, and high-volume
records can be queried and indexed independently.

### Main collections

  Collection         Purpose
  ------------------ --------------------------------------
  Users              User identity and profile
  Sessions           Refresh-token session records
  Workspaces         Workspace information
  WorkspaceMembers   User membership and workspace roles
  Invitations        Pending and historical invitations
  Projects           Project metadata
  ProjectMembers     Project membership
  Tasks              Task details and status
  Comments           Task discussions and replies
  Attachments        File metadata and storage references
  Notifications      Persistent user notifications
  ActivityLogs       Audit-style activity history
  Labels             Workspace labels

### Example User document

``` javascript
{
  _id: ObjectId,
  name: "Alex",
  email: "alex@example.com",
  passwordHash: "...",
  avatar: "...",
  emailVerified: false,
  preferences: {
    theme: "system",
    timezone: "Asia/Kolkata"
  },
  createdAt: Date,
  updatedAt: Date
}
```

Google OAuth accounts may not have a password hash. Authentication
providers should be represented safely so a user can have linked login
methods without creating duplicate identities.

### Example Workspace document

``` javascript
{
  _id: ObjectId,
  name: "Engineering Team",
  slug: "engineering-team",
  description: "Product development workspace",
  ownerId: ObjectId,
  settings: {
    visibility: "private"
  },
  createdAt: Date,
  updatedAt: Date
}
```

### Example WorkspaceMember document

``` javascript
{
  _id: ObjectId,
  workspaceId: ObjectId,
  userId: ObjectId,
  role: "member",
  status: "active",
  joinedAt: Date,
  createdAt: Date
}
```

### Example Project document

``` javascript
{
  _id: ObjectId,
  workspaceId: ObjectId,
  name: "Website Redesign",
  description: "Redesign the company website",
  color: "#7565E8",
  visibility: "private",
  status: "active",
  startDate: Date,
  dueDate: Date,
  createdBy: ObjectId,
  createdAt: Date,
  updatedAt: Date
}
```

### Example Task document

``` javascript
{
  _id: ObjectId,
  workspaceId: ObjectId,
  projectId: ObjectId,
  title: "Implement authentication",
  description: "Build secure account authentication",
  status: "in_progress",
  priority: "high",
  assignees: [ObjectId],
  labels: [ObjectId],
  dueDate: Date,
  position: 1000,
  version: 1,
  createdBy: ObjectId,
  createdAt: Date,
  updatedAt: Date
}
```

### Example Comment document

``` javascript
{
  _id: ObjectId,
  workspaceId: ObjectId,
  taskId: ObjectId,
  authorId: ObjectId,
  content: "Authentication API is ready for review.",
  parentCommentId: null,
  mentions: [],
  createdAt: Date,
  updatedAt: Date,
  deletedAt: null
}
```

### Example Notification document

``` javascript
{
  _id: ObjectId,
  userId: ObjectId,
  workspaceId: ObjectId,
  type: "task_assigned",
  title: "New task assigned",
  message: "You were assigned a task.",
  entityType: "task",
  entityId: ObjectId,
  isRead: false,
  readAt: null,
  createdAt: Date
}
```

### Example ActivityLog document

``` javascript
{
  _id: ObjectId,
  workspaceId: ObjectId,
  projectId: ObjectId,
  actorId: ObjectId,
  action: "task_status_changed",
  entityType: "task",
  entityId: ObjectId,
  metadata: {
    previousValue: "todo",
    newValue: "in_progress"
  },
  createdAt: Date
}
```

### Important indexes

  Collection         Index
  ------------------ -------------------------------
  Users              Unique normalized email
  Workspaces         Unique slug
  WorkspaceMembers   Unique workspaceId + userId
  Invitations        workspaceId + email + status
  Projects           workspaceId + status
  ProjectMembers     Unique projectId + userId
  Tasks              projectId + status + position
  Tasks              workspaceId + assignees
  Comments           taskId + createdAt
  Notifications      userId + isRead + createdAt
  ActivityLogs       workspaceId + createdAt
  Sessions           userId + expiresAt

Indexes must be validated against actual query patterns. Avoid adding
indexes without a reason because indexes also consume storage and affect
write performance.

### Database integrity rules

-   Validate referenced workspace and project relationships.
-   Prevent duplicate workspace and project memberships.
-   Use transactions for multi-document operations that must succeed
    together.
-   Use conditional updates or version checks to prevent silent task
    overwrites.
-   Use pagination for comments, notifications, and activity logs.
-   Define retention rules for temporary tokens and old activity data.
-   Do not store actual uploaded file binaries in ordinary MongoDB
    documents.

------------------------------------------------------------------------

## 12. Backend API Design

Use a versioned API prefix such as `/api/v1`.

### Authentication

  Method   Endpoint                         Purpose
  -------- -------------------------------- --------------------
  POST     `/api/v1/auth/register`          Register
  POST     `/api/v1/auth/login`             Login
  GET      `/api/v1/auth/google`            Start Google OAuth
  GET      `/api/v1/auth/google/callback`   OAuth callback
  POST     `/api/v1/auth/refresh`           Refresh session
  POST     `/api/v1/auth/logout`            Revoke session
  GET      `/api/v1/auth/me`                Current user
  POST     `/api/v1/auth/forgot-password`   Request reset
  POST     `/api/v1/auth/reset-password`    Reset password
  POST     `/api/v1/auth/verify-email`      Verify email

### Workspaces and invitations

  Method   Endpoint                                   Purpose
  -------- ------------------------------------------ ------------------------
  POST     `/api/v1/workspaces`                       Create workspace
  GET      `/api/v1/workspaces`                       List user's workspaces
  GET      `/api/v1/workspaces/:id`                   Workspace details
  PATCH    `/api/v1/workspaces/:id`                   Update workspace
  GET      `/api/v1/workspaces/:id/members`           List members
  POST     `/api/v1/workspaces/:id/invitations`       Invite member
  POST     `/api/v1/invitations/:token/accept`        Accept invitation
  DELETE   `/api/v1/workspaces/:id/members/:userId`   Remove member

### Projects and tasks

  Method   Endpoint                       Purpose
  -------- ------------------------------ --------------------
  POST     `/api/v1/projects`             Create project
  GET      `/api/v1/projects`             List projects
  GET      `/api/v1/projects/:id`         Project details
  PATCH    `/api/v1/projects/:id`         Update project
  POST     `/api/v1/tasks`                Create task
  GET      `/api/v1/tasks`                List/filter tasks
  GET      `/api/v1/tasks/:id`            Task details
  PATCH    `/api/v1/tasks/:id`            Update task
  PATCH    `/api/v1/tasks/:id/status`     Change task status
  POST     `/api/v1/tasks/:id/comments`   Add comment

### Other modules

  Method   Endpoint                           Purpose
  -------- ---------------------------------- -----------------------------
  GET      `/api/v1/notifications`            List notifications
  PATCH    `/api/v1/notifications/:id/read`   Mark notification read
  GET      `/api/v1/analytics/:workspaceId`   Workspace analytics
  GET      `/api/v1/calendar`                 Calendar data
  GET      `/api/v1/search`                   Search authorized resources

All endpoints must validate input, authenticate where required,
authorize access to the target resource, and return consistent error
responses.

------------------------------------------------------------------------

## 13. Real-Time Collaboration Design

Socket.IO will provide live updates for authorized users.

### Planned events

  Event                Meaning
  -------------------- ---------------------------------
  `task:created`       A task was created
  `task:updated`       Task details changed
  `task:moved`         Task status or position changed
  `comment:created`    A comment was added
  `member:joined`      A member joined a workspace
  `notification:new`   A notification is available

### Event flow

1.  Client sends a normal authenticated HTTP request or an authorized
    socket action.
2.  Backend validates the user and resource permissions.
3.  Backend applies the change to MongoDB.
4.  Backend creates required activity and notification records.
5.  After successful persistence, backend emits an event to authorized
    rooms.
6.  Connected clients update their views.
7.  Disconnected clients retrieve missed information through normal
    APIs.

### Socket security

-   Authenticate socket connections.
-   Authorize room joins on the server.
-   Do not trust client-provided workspace or project membership.
-   Validate every event payload.
-   Prevent users from subscribing to unauthorized rooms.
-   Avoid broadcasting private task or project data to an entire
    workspace when project-level restrictions apply.

### Reliability

The database remains authoritative. A socket event is not proof that a
write succeeded. For more robust delivery, consider an outbox pattern so
persisted changes and event publication can be reconciled after
failures.

------------------------------------------------------------------------

## 14. Background Jobs and Notifications

Redis and BullMQ will handle work that should not block normal HTTP
requests.

Potential jobs:

-   Sending workspace invitations.
-   Sending password reset and verification emails.
-   Sending deadline reminders.
-   Processing notification delivery.
-   Cleaning expired invitation and reset records.
-   Generating periodic analytics summaries if needed.

Job requirements:

-   Jobs should be retryable.
-   Jobs should be idempotent where possible.
-   Failures should be logged.
-   Sensitive tokens must not be exposed in logs.
-   Workers should be deployed and monitored separately from the API
    process when appropriate.

Start with a simple email integration. Introduce BullMQ when there are
enough asynchronous workflows to justify it.

------------------------------------------------------------------------

## 15. File Upload Design

Cloudinary will store uploaded files and images. MongoDB will store
metadata and storage references.

The backend must:

-   Authenticate the uploader.
-   Authorize access to the target workspace and task.
-   Validate file size and permitted MIME types.
-   Avoid trusting the filename or MIME type alone.
-   Use secure upload configuration.
-   Store the storage identifier and URL.
-   Check permissions before allowing access or deletion.
-   Avoid exposing private files through unrestricted public URLs.

------------------------------------------------------------------------

## 16. Security Requirements

Security is part of the product, not a final polishing task.

### Authentication

-   Secure password hashing.
-   Short-lived access tokens.
-   Refresh-token rotation.
-   Refresh-token hashing at rest.
-   Session revocation.
-   Secure HTTP-only cookies.
-   OAuth state validation.
-   Password-reset token expiration and single use.
-   Email verification.

### Authorization

-   Server-side role checks.
-   Workspace membership checks.
-   Project membership checks.
-   Ownership checks for sensitive operations.
-   Resource-level authorization on every relevant endpoint.
-   Socket room authorization.

### API security

-   Zod validation.
-   Rate limiting.
-   Safe CORS configuration.
-   Security headers.
-   Request-size limits.
-   Consistent error handling.
-   No raw internal error messages in production responses.
-   No secrets committed to Git.
-   Avoid logging passwords, tokens, or private user content.

### Data protection

-   Do not expose private workspace data.
-   Validate ownership of uploaded files.
-   Restrict database credentials.
-   Use environment variables and hosting secrets.
-   Use HTTPS in production.
-   Apply backup and recovery practices appropriate to the deployment.

------------------------------------------------------------------------

## 17. Testing Strategy

### Unit tests

Test isolated business logic:

-   Password validation.
-   Role and permission decisions.
-   Task status transitions.
-   Project completion calculations.
-   Invitation expiration.
-   Input validation.

### Integration tests

Test API and database behavior:

-   Registration and login.
-   Refresh and logout.
-   Workspace creation.
-   Invitation acceptance.
-   Project access control.
-   Task creation and assignment.
-   Comment creation.
-   Notification persistence.

### End-to-end tests

Use Playwright to test complete user journeys:

-   Register and log in.
-   Create a workspace.
-   Invite a teammate.
-   Create a project.
-   Create and assign a task.
-   Move a task on the Kanban board.
-   Add a comment.
-   Change the theme.
-   Verify unauthorized access is blocked.

### Critical concurrency tests

-   Two users updating the same task.
-   Duplicate invitation acceptance.
-   Duplicate membership creation.
-   Simultaneous task movement.
-   Multiple notification deliveries.

### Testing principle

Do not measure quality only by test count. Test important business
rules, security boundaries, failure cases, and user journeys.

------------------------------------------------------------------------

## 18. Deployment and DevOps Plan

### Environments

Maintain separate development and production configurations.

Development: - Local frontend. - Local backend. - MongoDB Atlas
development database. - Optional local Redis through Docker.

Production: - Frontend hosted on Vercel or equivalent. - API hosted on
Render or equivalent. - MongoDB Atlas production database. - Managed
Redis. - Cloudinary storage. - Configured OAuth callback URLs. - HTTPS
and production secrets.

### CI pipeline

GitHub Actions should eventually run:

1.  Dependency installation.
2.  Formatting and lint checks.
3.  TypeScript checks.
4.  Unit tests.
5.  Integration tests where configured.
6.  Production builds.

Deployment should happen only after required checks pass.

### Operational requirements

-   Health-check endpoint.
-   Structured application logs.
-   Error monitoring.
-   Database backups.
-   Environment-specific configuration.
-   Worker health monitoring.
-   Documented deployment and recovery steps.

------------------------------------------------------------------------

## 19. Repository and Folder Structure

Use a monorepo with separate frontend and backend applications.

``` text
collabspace/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   └── feedback/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── workspaces/
│   │   │   ├── projects/
│   │   │   ├── tasks/
│   │   │   ├── comments/
│   │   │   ├── notifications/
│   │   │   ├── analytics/
│   │   │   └── calendar/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── store/
│   │   ├── lib/
│   │   ├── types/
│   │   ├── routes/
│   │   ├── styles/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── .env.example
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── workspaces/
│   │   │   ├── invitations/
│   │   │   ├── projects/
│   │   │   ├── tasks/
│   │   │   ├── comments/
│   │   │   ├── notifications/
│   │   │   └── analytics/
│   │   ├── middleware/
│   │   ├── sockets/
│   │   ├── jobs/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   ├── .env.example
│   └── package.json
│
├── docs/
│   ├── PRD.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   ├── ARCHITECTURE.md
│   ├── UI_GUIDELINES.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── CONTRIBUTING.md
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── .gitignore
├── README.md
└── docker-compose.yml
```

Each backend domain module should keep routes, controllers, services,
models, and validation close together. The structure can evolve as
implementation reveals better boundaries.

------------------------------------------------------------------------

## 20. Development Roadmap

The project will be built incrementally. The schedule is an estimate and
may change based on implementation and testing.

  Milestone   Scope                                            Target
  ----------- ------------------------------------------------ --------
  M1          Repository, foundation, authentication, themes   Week 1
  M2          Workspaces, members, invitations, roles          Week 2
  M3          Projects, project members, tasks                 Week 3
  M4          Kanban board, filtering, task concurrency        Week 4
  M5          Real-time updates, comments, activity            Week 5
  M6          Notifications, attachments, background jobs      Week 6
  M7          Calendar, analytics, search                      Week 7
  M8          Testing, hardening, deployment, documentation    Week 8

### Milestone 1 --- Foundation and Authentication

**Objective:** Establish the frontend/backend foundation and deliver
secure authentication.

Tasks:

**Repository and setup** - Create the GitHub repository. - Initialize
React + TypeScript + Vite. - Initialize Express + TypeScript. -
Configure ESLint and Prettier. - Configure environment variables. -
Connect MongoDB Atlas. - Add development scripts.

**Backend** - Configure Express application. - Configure database
connection. - Add health-check endpoint. - Add centralized error
handling. - Add security middleware and CORS. - Create User and Session
models. - Add request validation. - Implement registration and login. -
Implement password hashing. - Implement access and refresh token
handling. - Implement logout and session revocation. - Implement Google
OAuth. - Implement email verification and password reset.

**Frontend** - Configure React Router. - Build login and registration
pages. - Build forgot-password and reset-password pages. - Build
authentication state handling. - Add protected routes. - Integrate the
API. - Add loading and error states. - Implement light, dark, and system
themes. - Build reusable form components.

**Testing** - Registration success and failure. - Duplicate email
rejection. - Valid and invalid login. - Google OAuth callback. - Expired
access token behavior. - Refresh and logout. - Protected route
behavior. - Theme persistence.

**Acceptance criteria** - A user can register and authenticate. - Google
OAuth works with configured credentials. - Protected APIs reject
unauthenticated requests. - Refresh sessions can be revoked. - Password
reset and email verification work. - The theme preference survives
reloads. - Critical authentication tests pass.

### Milestone 2 --- Workspace and Membership

-   Create and switch workspaces.
-   Create membership records.
-   Implement workspace roles.
-   Send and accept invitations.
-   Enforce membership permissions.
-   Build workspace settings and member screens.
-   Test unauthorized workspace access.

### Milestone 3 --- Projects and Tasks

-   Create and manage projects.
-   Add project members.
-   Create and edit tasks.
-   Assign members.
-   Add priorities, labels, and due dates.
-   Add task listing and filtering.
-   Enforce project-level access.

### Milestone 4 --- Kanban Board

-   Build status columns.
-   Add drag-and-drop.
-   Support task reordering.
-   Persist task positions.
-   Implement version checks or conditional updates.
-   Handle failed optimistic updates.
-   Test concurrent task changes.

### Milestone 5 --- Real-Time Collaboration

-   Configure Socket.IO.
-   Authenticate socket connections.
-   Authorize workspace and project rooms.
-   Emit persisted task updates.
-   Add comments and replies.
-   Add 1.
-   Add activity logs.
-   Test multiple connected users.

### Milestone 6 --- Notifications and Files

-   Persist notifications.
-   Deliver live notifications.
-   Add email notifications.
-   Integrate Redis and BullMQ.
-   Add retryable background jobs.
-   Integrate Cloudinary.
-   Implement secure attachment permissions.

### Milestone 7 --- Analytics and Calendar

-   Build calendar view.
-   Add date and member filters.
-   Build workspace analytics.
-   Define task and project completion calculations.
-   Add member workload metrics.
-   Add global search and saved views.

### Milestone 8 --- Testing and Release

-   Complete unit and integration tests.
-   Complete critical Playwright user journeys.
-   Test permission boundaries.
-   Test concurrency scenarios.
-   Run basic load testing.
-   Configure Docker and CI.
-   Deploy frontend, backend, and workers.
-   Configure production secrets.
-   Write README and API documentation.
-   Prepare demo accounts and seed data.
-   Record a product walkthrough.

------------------------------------------------------------------------

## 21. Git and Collaboration Workflow

Even if the project is developed by one person, use a disciplined
workflow.

### Branch structure

``` text
main
  └── develop
        ├── feature/project-setup
        ├── feature/user-auth
        ├── feature/google-oauth
        ├── feature/theme-system
        ├── feature/workspace-management
        ├── feature/project-management
        ├── feature/task-management
        └── feature/realtime-collaboration
```

### Commit conventions

Use clear, conventional commit messages:

``` text
feat: add email registration
feat: integrate google oauth
fix: resolve refresh token validation
refactor: separate authentication service logic
test: add authentication integration tests
docs: update API documentation
```

### Pull request checklist

-   Does the change solve the intended problem?
-   Are permissions enforced on the backend?
-   Is input validated?
-   Are errors handled safely?
-   Are relevant tests included?
-   Is the UI responsive?
-   Are loading and failure states covered?
-   Is documentation updated where necessary?

------------------------------------------------------------------------

## 22. Quality and Release Checklist

Before declaring the product portfolio-ready, verify the following.

### Authentication and security

-   [ ] Email/password registration works.
-   [ ] Google OAuth works.
-   [ ] Password reset and email verification work.
-   [ ] Sessions can be revoked.
-   [ ] Unauthorized API access is blocked.
-   [ ] Workspace isolation is tested.
-   [ ] Project-level permissions are tested.
-   [ ] Secrets are not committed.

### Core product

-   [ ] Users can create and switch workspaces.
-   [ ] Invitations work.
-   [ ] Members and roles are manageable.
-   [ ] Projects can be created and managed.
-   [ ] Tasks can be assigned and updated.
-   [ ] Kanban movement persists correctly.
-   [ ] Task comments and activity work.
-   [ ] Notifications persist.
-   [ ] Calendar and analytics use real data.

### Real-time and reliability

-   [ ] Multiple users see authorized updates.
-   [ ] Socket room access is protected.
-   [ ] Failed writes do not emit success events.
-   [ ] Concurrent updates are handled.
-   [ ] Background jobs retry safely.
-   [ ] Offline users can retrieve missed notifications.

### UX and accessibility

-   [ ] Dark theme works.
-   [ ] Light theme works.
-   [ ] System theme works.
-   [ ] Mobile and desktop layouts work.
-   [ ] Keyboard navigation is supported.
-   [ ] Loading, empty, and error states are clear.
-   [ ] Forms have useful validation feedback.

### Release readiness

-   [ ] Automated tests pass.
-   [ ] Production build succeeds.
-   [ ] Application is deployed.
-   [ ] Demo account and sample workspace exist.
-   [ ] README contains setup instructions.
-   [ ] API documentation is available.
-   [ ] Architecture and database decisions are documented.
-   [ ] Screenshots and a demo walkthrough are prepared.

------------------------------------------------------------------------

## 23. Portfolio and Resume Positioning

The project should demonstrate engineering decisions, not just a long
feature list.

### Skills demonstrated

  -----------------------------------------------------------------------
  Area                                Evidence from the project
  ----------------------------------- -----------------------------------
  Frontend engineering                React, TypeScript, reusable
                                      components, responsive UI

  Backend engineering                 Express, modular services, REST
                                      APIs

  Database                            MongoDB schemas, references,
                                      indexes, transactions

  Authentication                      JWT sessions, OAuth, password
                                      security

  Authorization                       Workspace and project-level RBAC

  Real-time systems                   Socket.IO, room authorization,
                                      event synchronization

  Concurrency                         Version checks and safe task
                                      updates

  Asynchronous processing             Redis, BullMQ, retries

  Testing                             Unit, integration, and browser
                                      tests

  DevOps                              Docker, CI, deployment, environment
                                      management
  -----------------------------------------------------------------------

### Suggested resume entry after implementation

**CollabSpace --- Team Collaboration & Project Management Platform**

*React, TypeScript, Node.js, Express.js, MongoDB Atlas, Socket.IO,
Redis, BullMQ*

-   Developed a multi-tenant team collaboration platform with workspace
    management, project organization, task assignment, and Kanban-based
    workflows.
-   Implemented secure authentication and workspace/project-level
    role-based access control.
-   Built real-time task synchronization and collaborative updates using
    Socket.IO.
-   Designed persistent notifications, activity tracking, and
    asynchronous job processing.
-   Added automated testing and deployment workflows.

Only include features and technologies that have actually been
implemented and tested. Add measurable results only after measuring
them.

------------------------------------------------------------------------

## 24. Important Engineering Decisions

These principles should guide implementation throughout the project.

1.  **Start with a modular monolith.** Do not introduce microservices
    without a demonstrated need.
2.  **MongoDB is the source of truth.** Real-time events and frontend
    caches must reflect persisted data.
3.  **Authorization is server-side.** Hiding a button in React is not
    access control.
4.  **Keep tenant boundaries explicit.** Every workspace-owned resource
    must be scoped and checked.
5.  **Avoid premature infrastructure.** Add Redis, BullMQ, and advanced
    services when the relevant workflow is ready.
6.  **Use TypeScript consistently.** Keep types clear at API and domain
    boundaries.
7.  **Validate all external input.** Browser input, uploaded files,
    OAuth callbacks, and socket events require validation.
8.  **Test failure cases.** Include expired sessions, denied
    permissions, duplicate actions, network failures, and concurrent
    updates.
9.  **Document decisions.** Record why important architecture and
    database choices were made.
10. **Prefer a complete, reliable workflow over superficial feature
    count.**

------------------------------------------------------------------------

## 25. Immediate Next Steps

The first implementation session should focus only on the project
foundation.

### Step 1 --- Create the repository

Repository name: `collabspace`

Suggested description:

> A full-stack team collaboration and project management platform
> featuring multi-workspace organization, Kanban boards, real-time task
> updates, and team productivity analytics.

### Step 2 --- Initialize the applications

Frontend:

``` bash
mkdir collabspace
cd collabspace

mkdir frontend backend docs

cd frontend
npm create vite@latest . -- --template react-ts
npm install
```

Backend:

``` bash
cd ../backend
npm init -y

npm install express mongoose cors dotenv
npm install jsonwebtoken bcryptjs zod
npm install socket.io

npm install -D typescript tsx
npm install -D @types/node @types/express
```

Install additional packages only when their functionality is introduced.
Configure scripts, linting, formatting, and TypeScript settings before
adding business features.

### Step 3 --- Configure services

-   Create a MongoDB Atlas development database.
-   Configure Google OAuth credentials.
-   Set up local environment files.
-   Configure frontend and backend origins.
-   Add `.env` files to `.gitignore`.
-   Create `.env.example` files without secrets.

### Step 4 --- Build the first vertical slice

Implement one complete flow:

1.  User submits registration form.
2.  Frontend sends validated input to the API.
3.  Backend validates and creates the account.
4.  Password is securely hashed.
5.  Session is established.
6.  User can retrieve their profile.
7.  User can log out and the session is revoked.

Then implement login, Google OAuth, verification, and password recovery.

------------------------------------------------------------------------

## 26. Definition of Done

A feature is not complete merely because its UI exists.

A feature is considered done when:

-   Its expected behavior is implemented.
-   Inputs are validated.
-   Permissions are enforced.
-   Data is persisted correctly.
-   Loading and failure states are handled.
-   Relevant tests pass.
-   The code follows the project structure.
-   Documentation is updated where necessary.

A milestone is complete only when its acceptance criteria are met and
the application remains functional.

------------------------------------------------------------------------

# Final Product Definition

**CollabSpace is a multi-tenant, full-stack SaaS collaboration platform
built with React, TypeScript, Node.js, Express, and MongoDB. It enables
teams to manage workspaces, projects, tasks, discussions, and progress
through a responsive application with real-time collaboration, secure
access control, notifications, and analytics.**

The objective is to build a reliable, maintainable, deployed product
that demonstrates practical software engineering skills and can be
confidently explained during technical placement interviews.

**Development principle: Understand the problem, design the solution,
implement incrementally, test thoroughly, and document the decisions.**
