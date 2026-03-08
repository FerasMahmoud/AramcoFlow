# AramcoFlow — Product Requirements Document
**Version**: 1.0 | **Date**: 2026-03-07 | **Status**: Planning

---

## 1. Project Overview

AramcoFlow is an on-premise enterprise project management platform built for Aramco teams. It combines task management (Kanban boards) with a team wiki/documentation system — similar to Jira + Confluence — designed for 300 users across 30+ hierarchical departments.

### Goals
- Replace fragmented tools (email, SharePoint, spreadsheets) with a unified workspace
- Give teams private spaces to manage tasks and documentation
- Support org hierarchy with inherited permissions
- English-first, Arabic RTL-ready for Phase 3

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Backend | C# ASP.NET Core 9 (Razor Pages + Web API) |
| Database | Microsoft SQL Server 2022 |
| Frontend | HTML/CSS + Vanilla JS (server-rendered) |
| ORM | Entity Framework Core 9 |
| Auth | Cookie sessions (LDAP-ready interface) |
| Real-time | ASP.NET Core SignalR |
| Background Jobs | Hangfire (same SQL Server instance) |
| Search | SQL Server Full-Text Search |
| File Storage | On-premise disk (structured folders) |
| Email | SMTP via MailKit |
| Hosting | IIS on Windows Server (on-premise) |

---

## 3. Scale & Constraints

- **Users**: ~300 total
- **Teams**: 30+ departments/divisions/project teams
- **Hierarchy**: Unlimited nesting depth (Department > Division > Project Team > Squad)
- **Hosting**: On-premise Windows Server
- **Auth**: Username + password (LDAP integration ready via interface swap)
- **Language**: English first, Arabic RTL in Phase 3
- **File limit**: 50MB per file, configurable quota per team

---

## 4. Solution Architecture

### Clean Architecture Layers

```
Presentation  →  Application  →  Domain
                    ↑
              Infrastructure (implements interfaces)
```

### Project Structure

```
AramcoFlow/
├── src/
│   ├── AramcoFlow.Web/              # Razor Pages + MVC Controllers
│   ├── AramcoFlow.Api/              # REST endpoints (JSON for AJAX/SignalR)
│   ├── AramcoFlow.Application/      # Use cases, commands, queries, DTOs
│   ├── AramcoFlow.Domain/           # Entities, value objects, domain events
│   └── AramcoFlow.Infrastructure/   # EF Core, SQL Server, file storage, email
├── tests/
│   ├── AramcoFlow.UnitTests/
│   └── AramcoFlow.IntegrationTests/
└── tools/
    ├── db-migrations/
    └── deployment/
```

### Key Architectural Decisions

| Decision | Choice | Reason |
|---|---|---|
| ORM | EF Core 9 | Productivity + raw SQL escape hatches |
| CQRS | Lite (no MediatR) | Avoid ceremony at this scale |
| Auth | Cookie sessions, not JWT | SSR app — simpler revocation |
| Frontend | Vanilla JS + SSR | No build toolchain; .NET devs can maintain |
| Search | SQL Server FTS | No external service; 300 users fine |
| Team hierarchy | Materialized path + closure table | O(1) subtree queries |
| Background jobs | Hangfire on same SQL Server | No Redis dependency |
| File storage | Local disk (structured) | No cloud dependency on-premise |
| Real-time | SignalR (WS → SSE → Long-poll) | Native .NET; no external broker |
| Wiki editor | TipTap v2 (ProseMirror) | Best extensibility + RTL support |

---

## 5. Database Schema (24 Tables)

### Table List

| Category | Tables |
|---|---|
| Auth & Users | Users, UserSessions, UserPasswordResets |
| Teams | Teams, TeamMembers |
| RBAC | Roles, Permissions, RolePermissions, UserTeamRoles, UserDirectPermissions |
| Boards | Boards, BoardColumns, Labels |
| Tasks | Tasks, TaskLabels, TaskAssignees, TaskComments, TaskWatchers, TaskTimeLogs |
| Wiki | WikiSpaces, WikiPages, WikiPageVersions, WikiPageComments |
| System | Attachments, Notifications, NotificationPreferences, ActivityLog |

### Key Design Patterns

**Team Hierarchy — Materialized Path**
```sql
Teams (
    id, name, slug, parent_team_id,
    ancestor_path  NVARCHAR(MAX),  -- "/root/dept-id/div-id/team-id"
    depth          INT
)
```
Enables `WHERE ancestor_path LIKE '/root/dept-id%'` — no recursive CTE at query time.

**Permission Resolution SP**
```sql
sp_GetUserPermissions(@user_id, @team_id)
-- Walks ancestor path, resolves role permissions + direct grants + denies
-- Returns: list of permission slugs the user has in this team context
```

**Task Move (atomic)**
```sql
sp_MoveTask(@task_id, @new_column_id, @new_position, @moved_by)
-- Shifts positions in destination, compacts source, logs activity — all in one TX
```

**Wiki Versioning**
```sql
sp_SnapshotWikiPage(@page_id, @change_summary, @edited_by)
-- Called before every edit. Saves full content snapshot to WikiPageVersions.
```

### Database Settings
```sql
ALTER DATABASE AramcoFlow SET READ_COMMITTED_SNAPSHOT ON;  -- MVCC: readers don't block writers
ALTER DATABASE AramcoFlow SET ALLOW_SNAPSHOT_ISOLATION ON;
```

### Full-Text Search Setup
```sql
CREATE FULLTEXT CATALOG FTCatalog_Main AS DEFAULT;
-- Indexes on: Tasks(title, description), WikiPages(title, content),
--             TaskComments(content), WikiPageComments(content), Users(display_name)
-- CHANGE_TRACKING AUTO — live index, no manual population jobs
```

---

## 6. Team Hierarchy & Permissions

### Hierarchy Rules

- Teams can nest unlimited levels (Department > Division > Project Team > Squad > Custom)
- Moving a team recalculates `ancestor_path` for the entire subtree (Hangfire job)
- Circular references blocked at application layer
- Deleting a parent with children is blocked — reassign children first

### Permission Inheritance

```
Rule 1: Team Admin of parent = implicit Admin of all descendants (can be disabled per-team)
Rule 2: Parent members see child team name + member count, NOT content
Rule 3: Content access (tasks, pages) requires explicit membership at each level
Rule 4: Child team admin has NO upward access to parent
Rule 5: Super Admins bypass all hierarchy rules
```

### Roles

| Role | Scope | Key Capabilities |
|---|---|---|
| Super Admin | Global | Everything. Max 5 per instance. |
| Team Admin | Team + descendants | Members, boards, wiki, sub-teams |
| Project Manager | Specific boards | Column management, task assignment |
| Member | Team content | Create/edit tasks + wiki pages |
| Viewer | Team content | Read-only |
| Guest | Specific content | Cross-team read, max 30-day grant |

### Permission Matrix (key rows)

| Action | Super Admin | Team Admin | PM | Member | Viewer | Guest |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Create task | A | A | A | A | D | D |
| Move task | A | A | A | A | D | D |
| Delete any task | A | A | D | D | D | D |
| Create wiki page | A | A | D | A | D | D |
| Delete wiki page | A | A | D | D | D | D |
| Invite members | A | A | D | D | D | D |
| Create sub-team | A | A | D | D | D | D |
| View audit log | A | Team | D | D | D | D |
| Admin panel | A | Team | D | D | D | D |

### ASP.NET Core Authorization

```csharp
// Policy-based auth with custom handlers
builder.Services.AddAuthorization(options => {
    options.AddPolicy("CanCreateTask",
        p => p.Requirements.Add(new TeamPermissionRequirement(Permission.CreateTask)));
});
builder.Services.AddScoped<IAuthorizationHandler, TeamPermissionHandler>();
builder.Services.AddScoped<IPermissionService, HierarchyAwarePermissionService>();
// Permission cache: IMemoryCache, 5-min TTL per user
```

---

## 7. Kanban Feature Spec

### Board Structure
- Multiple boards per team
- Each board has configurable columns (ordered, draggable)
- Column types: NotStarted, Active, Review, Blocked, Completed, Custom
- At least one Completed column required per board

### Task Card Fields
- Title (required, max 500 chars)
- Description (rich text HTML)
- Task Key: `{BOARD_PREFIX}-{SEQ}` e.g. "HARADH-42" (per-board sequence, race-condition safe)
- Assignees (multi, max 10)
- Reporter (single)
- Priority: Critical / High / Medium / Low
- Labels (custom color, max 10 per task)
- Due date, Start date
- Story points (Fibonacci: 1,2,3,5,8,13,21,40,100)
- Estimated hours, Logged hours
- Checklist (max 50 items)
- Attachments (max 20 per task, 50MB each)
- Linked tasks (blocks/blocked-by/relates-to)

### Drag & Drop API
```
PATCH /api/tasks/{id}/position
{ "columnId": "guid", "afterTaskId": "guid|null", "beforeTaskId": "guid|null" }
```
Backend uses gap-based integers (increments of 1000). Rebalances when gap < 1.

### Board Views
| View | Phase |
|---|---|
| Kanban (default) | Phase 1 |
| List | Phase 1 |
| Calendar | Phase 1 |
| Timeline/Gantt | Phase 2 |
| Sprint Board | Phase 2 |

### WIP Limits
- Soft (warning shown) or Hard (drag blocked) — configurable per column
- Count turns orange at 80% of limit, red when exceeded
- Column header shakes briefly when card dropped onto over-limit column (CSS animation)

---

## 8. Wiki Feature Spec

### Structure
- One WikiSpace per team (auto-created on team creation)
- Pages nest unlimited levels with materialized path
- Page siblings have integer `position` for ordering (draggable in tree)

### Editor: TipTap v2
- Stores content as ProseMirror JSON (`content_json`) + rendered HTML (`content_html`)
- HTML used for FTS indexing
- Extensions: bold, italic, link, code, table, checklist, @mentions, [[internal links]]

### Versioning
- Full snapshot on every save → `WikiPageVersions`
- Diff view: frontend diffs two `content_html` snapshots via `diff-match-patch`
- Retention: all versions 90 days, then every 5th version (configurable)

### Page Templates (built-in)
- Meeting Notes, Project Brief, Technical Design, Incident Report, Weekly Update
- Team Admins can create custom templates per space

### @Mentions
- `@username` in editor → MentionExtension queries `/api/users/search`
- On save, backend scans JSON for mention nodes → creates Notification records

### Cross-Page Links
- `[[page-slug]]` or `[[team-slug/page-slug]]` for cross-space
- `PageLinks` junction table updated on every save for broken link detection

### Inline Comments
- Anchored to ProseMirror position range `{from, to, text}`
- Threaded replies
- When anchor text deleted: comment marked `IsOrphaned`

---

## 9. Notification System

### Notification Types

| Type | Trigger | Recipients | Channel |
|---|---|---|---|
| TASK_ASSIGNED | Assignee changed | New assignees | In-app + email |
| TASK_COMMENTED | Comment added | Assignees + reporter | In-app + email |
| TASK_DUE_SOON | 24h before due (cron) | All assignees | In-app + email |
| TASK_OVERDUE | Past due (cron) | All assignees | In-app + email |
| TASK_STATUS | Column changed | Reporter + assignees | In-app |
| PAGE_EDITED | Wiki page saved | Page watchers | In-app + email |
| MENTION | @mention in any content | Mentioned user | In-app + email (immediate) |
| TEAM_INVITE | Added to team | Invited user | In-app + email (immediate) |
| GUEST_EXPIRING | 3 days before expiry | Guest user | In-app + email (immediate) |

### In-App Bell
- Real-time via SignalR: `NotificationHub` pushes to `user-{userId}` group
- Badge count (capped at "99+")
- Panel: last 20 notifications, "Mark all read", filter tabs (All / Mentions / Assignments / Due)
- Unread indicator: 6px teal dot on left edge

### Email Digest
- Per-user preference: None / Daily (8 AM local) / Weekly (Monday 8 AM)
- Hangfire job runs hourly, batches pending emails by recipient
- Immediate emails (no batching): TEAM_INVITE, MENTION, GUEST_EXPIRING
- Unsubscribe link in every email (signed token, no login required)

---

## 10. Search System

### Architecture
- **Engine**: SQL Server Full-Text Search (no Elasticsearch needed at 300 users)
- **Indexes**: Tasks, WikiPages, TaskComments, WikiPageComments, Users
- **Change tracking**: AUTO (live index)

### Search API
```
GET /api/v1/search?q={query}&type={tasks|pages|comments|all}
    &teamId={guid}&dateFrom={iso}&dateTo={iso}&authorId={guid}
    &priority={1,2}&labelId={guid}&page={int}&pageSize={int}
```

### Security
- All search results filtered by user's accessible teams before returning
- Permission check is a required JOIN — cannot be skipped

### Performance Targets
| Metric | Target |
|---|---|
| Simple keyword search | <200ms p95 |
| Filtered cross-team search | <500ms p95 |
| Index freshness | <30 seconds |
| Results per type | 20 (paginated) |

### Recent Searches
- Stored in `UserSearchHistory` (last 10 per user)
- Shown in command palette before typing
- Clearable on user request

---

## 11. SignalR Hubs

| Hub | URL | Events |
|---|---|---|
| NotificationHub | `/hubs/notifications` | `NewNotification`, `NotificationCountUpdated` |
| BoardHub | `/hubs/boards` | `ItemMoved`, `ItemCreated`, `ItemUpdated`, `ItemDeleted` |
| TaskHub | `/hubs/tasks/{taskId}` | `TaskUpdated`, `CommentAdded`, `AssigneeChanged` |
| WikiHub | `/hubs/wiki/{pageId}` | `PageSaved`, `InlineCommentAdded` |

---

## 12. File Storage

### Disk Structure
```
C:\AramcoFlowStorage\
├── teams\{teamId}\
│   ├── avatars\
│   └── attachments\
│       ├── tasks\{taskId}\{guid}_filename.pdf
│       └── pages\{pageId}\{guid}_filename.png
├── users\{userId}\avatar.webp
└── temp\uploads\  (cleaned daily)
```

### Security
- Files never served directly from disk — all access via `FilesController`
- Controller validates user has access to the owning entity before streaming
- MIME type whitelist enforced server-side
- Max 50MB per file (configurable in `appsettings.json`)

---

## 13. Background Jobs (Hangfire)

| Job | Queue | Schedule |
|---|---|---|
| Email digest batching | email | Hourly |
| Activity log writer | activity | Fire-and-forget |
| Daily cleanup (soft-deleted items >30d) | default | Daily |
| Notification purge (read >90d) | default | Daily |
| FTS catalog reindex | default | Weekly |
| Ancestor path rebuild (team move) | default | On-demand |
| Session purge (expired) | default | Nightly |

---

## 14. REST API Summary

```
# Auth
POST   /api/v1/auth/login
POST   /api/v1/auth/logout

# Teams
GET    /api/v1/teams                         # My teams
GET    /api/v1/teams/tree                    # Full hierarchy
POST   /api/v1/teams
GET/PUT/DELETE /api/v1/teams/{id}
GET    /api/v1/teams/{id}/members
POST   /api/v1/teams/{id}/members
PUT    /api/v1/teams/{id}/members/{userId}
DELETE /api/v1/teams/{id}/members/{userId}

# Boards
GET    /api/v1/teams/{id}/boards
POST   /api/v1/teams/{id}/boards
GET    /api/v1/boards/{id}                   # Full board with columns + items
POST   /api/v1/boards/{id}/columns
PUT/DELETE /api/v1/boards/{id}/columns/{colId}
PATCH  /api/v1/tasks/{id}/position           # Drag-drop move

# Tasks
GET    /api/v1/boards/{id}/items             # With filters
POST   /api/v1/boards/{id}/items
GET/PATCH/DELETE /api/v1/items/{id}
POST   /api/v1/items/{id}/comments
POST   /api/v1/items/{id}/attachments
GET    /api/v1/items/my                      # My assigned tasks

# Wiki
GET    /api/v1/spaces/{id}/pages/tree
POST   /api/v1/spaces/{id}/pages
GET/PATCH/DELETE /api/v1/pages/{id}
GET    /api/v1/pages/{id}/history
POST   /api/v1/pages/{id}/restore/{version}
POST   /api/v1/pages/{id}/comments

# Notifications
GET    /api/v1/notifications
GET    /api/v1/notifications/count
PATCH  /api/v1/notifications/{id}/read
POST   /api/v1/notifications/read-all

# Search
GET    /api/v1/search
GET    /api/v1/search/history

# Admin
GET    /api/v1/admin/users
POST   /api/v1/admin/users
PUT    /api/v1/admin/users/{id}
POST   /api/v1/admin/users/{id}/deactivate
GET    /api/v1/admin/roles
```

---

## 15. UI/UX Design System

### Design Direction
**Archetype**: Swiss/Industrial — Linear.app meets enterprise.
**Feel**: Dark-first, zero decoration, surgical precision. Every element earns its place.
**Differentiator**: Feels like a premium developer tool — not a generic enterprise portal.

### Committed Design Statement
> "Dark glass with single electric teal accent. Industrial grid, monospace details, zero gratuitous animation. Feels like Linear.app built for Aramco engineers."

### Token System

```css
/* Accent — single color, used sparingly */
--accent: oklch(65% 0.18 195);   /* Electric teal */

/* Surfaces — dark mode */
--bg-base:     oklch(10% 0.005 240);   /* Canvas */
--bg-surface:  oklch(13% 0.006 240);   /* Cards */
--bg-elevated: oklch(16% 0.007 240);   /* Modals */

/* Text */
--text-primary:   oklch(92% 0.003 240);
--text-secondary: oklch(60% 0.008 240);
--text-tertiary:  oklch(42% 0.006 240);

/* Semantic (status only) */
--status-critical: oklch(62% 0.22 25);   /* Red */
--status-high:     oklch(68% 0.18 45);   /* Orange */
--status-medium:   oklch(72% 0.16 88);   /* Amber */
--status-low:      oklch(65% 0.12 160);  /* Green */

/* Typography */
--font-display: 'Plus Jakarta Sans', system-ui, sans-serif;
--font-mono:    'DM Mono', 'Cascadia Code', monospace;

/* Radius (industrial — tight) */
--radius-sm: 3px; --radius-md: 5px; --radius-lg: 8px;
```

### App Shell Layout
```css
.app-shell {
  display: grid;
  grid-template-rows: 52px 1fr;
  grid-template-columns: 240px 1fr;
  /* Optional: 3rd column (320px) for right panel */
  height: 100dvh;
}
```

### Screen List
| Screen | Key Components |
|---|---|
| Dashboard | 4 stat cards, My Tasks list, Team grid, Activity feed |
| Team Space | Header + member stack, Quick links, Sub-teams list |
| Kanban Board | Columns + cards + drag states, Filter bar, View toggle |
| Task Detail | Inline-edit title, Rich text, Checklist, Right metadata panel |
| Wiki | Page tree (left), Content (editorial typography), ToC (right) |
| Command Palette | Cmd+K, grouped results, keyboard nav, match highlighting |
| Notifications Panel | Slide-in from right, type badges, unread dots |
| Admin Panel | User/team tables with row actions, Audit log, System settings |

### Key Design Rules
- **One accent color only** — teal `oklch(65% 0.18 195)`, nowhere else
- **No soft drop shadows with color** — only `oklch(0% 0 0 / x)` black
- **No gradient backgrounds** — flat surfaces only
- **No border-radius > 8px** (except modals: 12px)
- **Monospace for IDs, counts, timestamps** — DM Mono
- **ALL CAPS + tracked letters** for section labels (eyebrow text)
- **Skeleton loaders** not spinners for perceived performance
- **Row actions hidden until hover** to reduce visual noise
- **Active nav items**: 2px teal left rail + muted teal background (no filled box)
- **Priority coded by left rail** on task cards (2px, semantic color)

### Animations
- Hover transitions: 120ms `cubic-bezier(0.16, 1, 0.3, 1)`
- Modal enter: `scale(0.97) + fade`, 200ms
- Panel slide-in: `translateX(100%) → 0`, 200ms
- Command palette: `scale(0.96) + translateY(-8px) → natural`, 200ms
- Toast enter: `translateY(8px) + scale(0.97) → natural`, 200ms
- NO bouncy/spring animations on navigation
- `prefers-reduced-motion` handled — all animations disabled

### Razor Pages + CSS/JS Structure
```
Views/Shared/
  _Layout.cshtml        — App shell
  _Sidebar.cshtml       — Nav + team tree
  _Topbar.cshtml        — Breadcrumb + search + actions
  _CommandPalette.cshtml — Search overlay
  _Notifications.cshtml  — Notification panel

wwwroot/css/
  tokens.css            — All CSS custom properties
  layout.css            — Shell, sidebar, topbar
  components/           — kanban.css, wiki.css, tables.css, forms.css...

wwwroot/js/
  app.js                — Theme toggle, sidebar collapse
  command-palette.js    — Cmd+K, keyboard nav, fetch
  kanban.js             — HTML5 drag-and-drop
  notifications.js      — Panel toggle, mark-read
  toc.js                — IntersectionObserver for wiki ToC
```

---

## 16. Implementation Roadmap

### Phase 1 — Core Platform (12 weeks)

| Week | Milestone |
|---|---|
| 1–2 | DB schema, EF Core, migrations, cookie auth |
| 3–4 | Team hierarchy CRUD + RBAC permission engine |
| 5–6 | Kanban boards: columns, tasks CRUD, drag-drop API |
| 7–8 | Task detail: comments, attachments, checklist, labels |
| 9–10 | Wiki: spaces, pages, TipTap editor, versioning |
| 11 | Notifications: in-app bell + SignalR real-time |
| 12 | Search: FTS setup, global search API + command palette |

### Phase 2 — Enhanced Features (8 weeks)

| Week | Milestone |
|---|---|
| 13–14 | Sprint support + velocity charts |
| 15–16 | Email digest, page watching, notification preferences |
| 17–18 | Calendar view + Timeline/Gantt view |
| 19 | Advanced admin panel: audit logs, user management |
| 20 | Performance tuning, caching, load testing |

### Phase 3 — Arabic + Advanced (6 weeks)

| Week | Milestone |
|---|---|
| 21–22 | Arabic localization (i18n), RTL layout support |
| 23–24 | Mobile-responsive design pass |
| 25 | Elasticsearch migration (if scale demands) |
| 26 | Analytics dashboard, export to Excel/PDF |

---

## 17. Critical Files (Start Here)

| File | Why Critical |
|---|---|
| `Domain/Teams/Team.cs` | Core aggregate with materialized path logic — everything depends on this |
| `Application/Permissions/HierarchyAwarePermissionService.cs` | Every API endpoint calls this — must be correct before feature work |
| `Infrastructure/Persistence/AppDbContext.cs` | Central EF Core wiring, FTS, soft-delete filters |
| `Infrastructure/SignalR/Hubs/NotificationHub.cs` | Real-time contract used by all modules |
| `Infrastructure/SignalR/Hubs/BoardHub.cs` | Kanban drag-drop wire format — must be stable before frontend JS |
| `wwwroot/css/tokens.css` | Design token source of truth — all components inherit from here |
| `Views/Shared/_Layout.cshtml` | App shell grid — foundational Razor layout |
| `wwwroot/js/command-palette.js` | Most JS-heavy component — sets pattern for all overlays |
| `Web/Program.cs` | Composition root — middleware order is critical (auth before authz) |

---

## 18. Deployment

### IIS Configuration
```xml
<aspNetCore processPath="dotnet"
            arguments=".\AramcoFlow.Web.dll"
            stdoutLogEnabled="false"
            hostingModel="InProcess" />
```

### appsettings.Production.json
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=.;Database=AramcoFlow;Integrated Security=true;",
    "HangfireConnection": "Server=.;Database=AramcoFlow_Jobs;Integrated Security=true;"
  },
  "Auth": { "Provider": "Local", "SessionTimeoutHours": 8 },
  "FileStorage": {
    "BasePath": "C:\\AramcoFlowStorage",
    "MaxFileSizeMB": 50
  },
  "Email": { "SmtpHost": "mail.company.local", "SmtpPort": 25 }
}
```

---

*Document generated: 2026-03-07 | Agents used: Architecture, Database, Features/Permissions, UI/UX, Files*
