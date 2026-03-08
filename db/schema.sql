-- ============================================================
-- ARAMCOFLOW — SQL Server Schema
-- 24 Tables | Version 1.0 | 2026-03-07
-- Run in order: foundation → users → teams → rbac → boards → wiki → system
-- ============================================================

USE master;
GO

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'AramcoFlow')
BEGIN
    CREATE DATABASE AramcoFlow
    COLLATE SQL_Latin1_General_CP1_CI_AS;
END
GO

ALTER DATABASE AramcoFlow SET RECOVERY FULL;
ALTER DATABASE AramcoFlow SET READ_COMMITTED_SNAPSHOT ON;
ALTER DATABASE AramcoFlow SET ALLOW_SNAPSHOT_ISOLATION ON;
GO

USE AramcoFlow;
GO

-- ============================================================
-- FULL-TEXT CATALOG
-- ============================================================

IF NOT EXISTS (SELECT * FROM sys.fulltext_catalogs WHERE name = 'FTCatalog_Main')
BEGIN
    CREATE FULLTEXT CATALOG FTCatalog_Main
    WITH ACCENT_SENSITIVITY = OFF AS DEFAULT;
END
GO

-- ============================================================
-- USERS & AUTH
-- ============================================================

CREATE TABLE Users (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    username        NVARCHAR(64)    NOT NULL,
    email           NVARCHAR(320)   NOT NULL,
    password_hash   NVARCHAR(256)   NOT NULL,
    display_name    NVARCHAR(128)   NOT NULL,
    avatar_path     NVARCHAR(512)   NULL,
    bio             NVARCHAR(1000)  NULL,
    timezone        NVARCHAR(64)    NOT NULL DEFAULT 'UTC',
    locale          NVARCHAR(16)    NOT NULL DEFAULT 'en-US',
    is_active       BIT             NOT NULL DEFAULT 1,
    is_system       BIT             NOT NULL DEFAULT 0,
    ldap_dn         NVARCHAR(512)   NULL,
    last_login_at   DATETIME2(3)    NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2(3)    NULL,

    CONSTRAINT PK_Users PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Users_username UNIQUE (username),
    CONSTRAINT UQ_Users_email   UNIQUE (email),
    CONSTRAINT CK_Users_email   CHECK (email LIKE '%_@_%.__%')
);

CREATE INDEX IX_Users_email    ON Users (email)    WHERE deleted_at IS NULL;
CREATE INDEX IX_Users_username ON Users (username) WHERE deleted_at IS NULL;
CREATE INDEX IX_Users_ldap_dn  ON Users (ldap_dn)  WHERE ldap_dn IS NOT NULL;
GO

CREATE TABLE UserSessions (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    user_id         BIGINT          NOT NULL,
    token_hash      NVARCHAR(256)   NOT NULL,
    device_name     NVARCHAR(128)   NULL,
    ip_address      NVARCHAR(45)    NULL,
    user_agent      NVARCHAR(512)   NULL,
    is_active       BIT             NOT NULL DEFAULT 1,
    expires_at      DATETIME2(3)    NOT NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    last_used_at    DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_UserSessions PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_UserSessions_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE
);

CREATE INDEX IX_UserSessions_token_hash ON UserSessions (token_hash);
CREATE INDEX IX_UserSessions_user_id    ON UserSessions (user_id) WHERE is_active = 1;
CREATE INDEX IX_UserSessions_expires_at ON UserSessions (expires_at) WHERE is_active = 1;
GO

-- ============================================================
-- TEAMS (self-referencing + materialized path)
-- ============================================================

CREATE TABLE Teams (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    name            NVARCHAR(128)   NOT NULL,
    slug            NVARCHAR(128)   NOT NULL,
    parent_team_id  BIGINT          NULL,
    ancestor_path   NVARCHAR(MAX)   NOT NULL DEFAULT '/',
    depth           INT             NOT NULL DEFAULT 0,
    description     NVARCHAR(2000)  NULL,
    icon            NVARCHAR(64)    NULL,
    color           NCHAR(7)        NULL,
    is_active       BIT             NOT NULL DEFAULT 1,
    created_by      BIGINT          NOT NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2(3)    NULL,

    CONSTRAINT PK_Teams PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Teams_slug UNIQUE (slug),
    CONSTRAINT FK_Teams_Parent
        FOREIGN KEY (parent_team_id) REFERENCES Teams (id) ON DELETE NO ACTION,
    CONSTRAINT FK_Teams_CreatedBy
        FOREIGN KEY (created_by) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_Teams_parent_team_id ON Teams (parent_team_id) WHERE deleted_at IS NULL;
CREATE INDEX IX_Teams_ancestor_path  ON Teams (ancestor_path)  WHERE deleted_at IS NULL;
GO

CREATE TABLE TeamMembers (
    team_id     BIGINT          NOT NULL,
    user_id     BIGINT          NOT NULL,
    role        NVARCHAR(32)    NOT NULL DEFAULT 'member',
    joined_at   DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    invited_by  BIGINT          NULL,

    CONSTRAINT PK_TeamMembers PRIMARY KEY CLUSTERED (team_id, user_id),
    CONSTRAINT FK_TeamMembers_Teams
        FOREIGN KEY (team_id) REFERENCES Teams (id) ON DELETE CASCADE,
    CONSTRAINT FK_TeamMembers_Users
        FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE,
    CONSTRAINT CK_TeamMembers_role
        CHECK (role IN ('owner', 'admin', 'member', 'viewer'))
);

CREATE INDEX IX_TeamMembers_user_id ON TeamMembers (user_id);
GO

-- ============================================================
-- RBAC: ROLES & PERMISSIONS
-- ============================================================

CREATE TABLE Roles (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    name        NVARCHAR(64)    NOT NULL,
    slug        NVARCHAR(64)    NOT NULL,
    description NVARCHAR(512)   NULL,
    is_system   BIT             NOT NULL DEFAULT 0,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Roles PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Roles_slug UNIQUE (slug)
);

INSERT INTO Roles (name, slug, description, is_system) VALUES
('Super Admin',     'super-admin',    'Full system access',                     1),
('Team Owner',      'team-owner',     'Full control over a team',               1),
('Team Admin',      'team-admin',     'Manage team members and settings',       1),
('Team Member',     'team-member',    'Create and edit content',                1),
('Team Viewer',     'team-viewer',    'Read-only access',                       1),
('Board Manager',   'board-manager',  'Full control over a specific board',     1),
('Guest',           'guest',          'Limited cross-team read access',         1);
GO

CREATE TABLE Permissions (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    name        NVARCHAR(128)   NOT NULL,
    slug        NVARCHAR(128)   NOT NULL,
    category    NVARCHAR(64)    NOT NULL,
    description NVARCHAR(512)   NULL,

    CONSTRAINT PK_Permissions PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Permissions_slug UNIQUE (slug)
);

INSERT INTO Permissions (name, slug, category) VALUES
('View Team',           'team.view',            'team'),
('Manage Team',         'team.manage',          'team'),
('Manage Members',      'team.members.manage',  'team'),
('Delete Team',         'team.delete',          'team'),
('View Board',          'board.view',           'board'),
('Create Board',        'board.create',         'board'),
('Edit Board',          'board.edit',           'board'),
('Delete Board',        'board.delete',         'board'),
('Manage Columns',      'board.columns.manage', 'board'),
('Create Task',         'task.create',          'board'),
('Edit Task',           'task.edit',            'board'),
('Delete Task',         'task.delete',          'board'),
('Assign Task',         'task.assign',          'board'),
('Comment Task',        'task.comment',         'board'),
('View Wiki',           'wiki.view',            'wiki'),
('Create Page',         'wiki.page.create',     'wiki'),
('Edit Page',           'wiki.page.edit',       'wiki'),
('Delete Page',         'wiki.page.delete',     'wiki'),
('Manage Wiki',         'wiki.manage',          'wiki'),
('Manage Users',        'system.users.manage',  'system'),
('View Audit Log',      'system.audit.view',    'system'),
('System Admin',        'system.admin',         'system');
GO

CREATE TABLE RolePermissions (
    role_id         BIGINT  NOT NULL,
    permission_id   BIGINT  NOT NULL,

    CONSTRAINT PK_RolePermissions PRIMARY KEY CLUSTERED (role_id, permission_id),
    CONSTRAINT FK_RolePermissions_Roles       FOREIGN KEY (role_id) REFERENCES Roles (id) ON DELETE CASCADE,
    CONSTRAINT FK_RolePermissions_Permissions FOREIGN KEY (permission_id) REFERENCES Permissions (id) ON DELETE CASCADE
);
GO

CREATE TABLE UserTeamRoles (
    id          BIGINT  NOT NULL IDENTITY(1,1),
    user_id     BIGINT  NOT NULL,
    team_id     BIGINT  NOT NULL,
    role_id     BIGINT  NOT NULL,
    granted_by  BIGINT  NOT NULL,
    granted_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    expires_at  DATETIME2(3) NULL,

    CONSTRAINT PK_UserTeamRoles PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_UserTeamRoles UNIQUE (user_id, team_id, role_id),
    CONSTRAINT FK_UTR_Users    FOREIGN KEY (user_id)   REFERENCES Users (id) ON DELETE CASCADE,
    CONSTRAINT FK_UTR_Teams    FOREIGN KEY (team_id)   REFERENCES Teams (id) ON DELETE CASCADE,
    CONSTRAINT FK_UTR_Roles    FOREIGN KEY (role_id)   REFERENCES Roles (id) ON DELETE CASCADE,
    CONSTRAINT FK_UTR_Granted  FOREIGN KEY (granted_by) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_UserTeamRoles_user_team ON UserTeamRoles (user_id, team_id);
GO

CREATE TABLE UserDirectPermissions (
    id              BIGINT  NOT NULL IDENTITY(1,1),
    user_id         BIGINT  NOT NULL,
    permission_id   BIGINT  NOT NULL,
    scope_type      NVARCHAR(32) NULL,
    scope_id        BIGINT       NULL,
    is_grant        BIT          NOT NULL DEFAULT 1,
    granted_by      BIGINT       NOT NULL,
    granted_at      DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    expires_at      DATETIME2(3) NULL,

    CONSTRAINT PK_UserDirectPermissions PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_UDP_Users       FOREIGN KEY (user_id)       REFERENCES Users (id) ON DELETE CASCADE,
    CONSTRAINT FK_UDP_Permissions FOREIGN KEY (permission_id) REFERENCES Permissions (id) ON DELETE CASCADE,
    CONSTRAINT FK_UDP_GrantedBy   FOREIGN KEY (granted_by)    REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_UDP_user_scope ON UserDirectPermissions (user_id, scope_type, scope_id);
GO

-- ============================================================
-- KANBAN BOARDS
-- ============================================================

CREATE TABLE Boards (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    team_id     BIGINT          NOT NULL,
    name        NVARCHAR(128)   NOT NULL,
    slug        NVARCHAR(128)   NOT NULL,
    description NVARCHAR(2000)  NULL,
    board_type  NVARCHAR(32)    NOT NULL DEFAULT 'kanban',
    is_active   BIT             NOT NULL DEFAULT 1,
    settings    NVARCHAR(MAX)   NULL CHECK (ISJSON(settings) = 1),
    created_by  BIGINT          NOT NULL,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at  DATETIME2(3)    NULL,

    CONSTRAINT PK_Boards PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Boards_team_slug UNIQUE (team_id, slug),
    CONSTRAINT FK_Boards_Teams     FOREIGN KEY (team_id)   REFERENCES Teams (id) ON DELETE CASCADE,
    CONSTRAINT FK_Boards_CreatedBy FOREIGN KEY (created_by) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_Boards_team_id ON Boards (team_id) WHERE deleted_at IS NULL;
GO

CREATE TABLE BoardColumns (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    board_id    BIGINT          NOT NULL,
    name        NVARCHAR(64)    NOT NULL,
    position    SMALLINT        NOT NULL DEFAULT 0,
    color       NCHAR(7)        NULL,
    wip_limit   SMALLINT        NULL,
    is_done     BIT             NOT NULL DEFAULT 0,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_BoardColumns PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_BoardColumns_Boards FOREIGN KEY (board_id) REFERENCES Boards (id) ON DELETE CASCADE
);

CREATE INDEX IX_BoardColumns_board_id ON BoardColumns (board_id, position);
GO

CREATE TABLE Labels (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    team_id     BIGINT          NOT NULL,
    name        NVARCHAR(64)    NOT NULL,
    color       NCHAR(7)        NOT NULL DEFAULT '#6B7280',
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Labels PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Labels_team_name UNIQUE (team_id, name),
    CONSTRAINT FK_Labels_Teams FOREIGN KEY (team_id) REFERENCES Teams (id) ON DELETE CASCADE
);
GO

CREATE TABLE Tasks (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    board_id        BIGINT          NOT NULL,
    column_id       BIGINT          NOT NULL,
    parent_task_id  BIGINT          NULL,
    title           NVARCHAR(512)   NOT NULL,
    description     NVARCHAR(MAX)   NULL,
    task_key        NVARCHAR(32)    NOT NULL,   -- e.g. HARADH-42
    assignee_id     BIGINT          NULL,
    reporter_id     BIGINT          NOT NULL,
    priority        NVARCHAR(16)    NOT NULL DEFAULT 'medium',
    status          NVARCHAR(32)    NOT NULL DEFAULT 'open',
    task_type       NVARCHAR(32)    NOT NULL DEFAULT 'task',
    due_date        DATE            NULL,
    start_date      DATE            NULL,
    story_points    TINYINT         NULL,
    position        INT             NOT NULL DEFAULT 0,
    estimated_hours DECIMAL(6,2)    NULL,
    logged_hours    DECIMAL(6,2)    NULL DEFAULT 0,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2(3)    NULL,

    CONSTRAINT PK_Tasks PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_Tasks_key UNIQUE (board_id, task_key),
    CONSTRAINT FK_Tasks_Boards    FOREIGN KEY (board_id)       REFERENCES Boards (id) ON DELETE CASCADE,
    CONSTRAINT FK_Tasks_Columns   FOREIGN KEY (column_id)      REFERENCES BoardColumns (id) ON DELETE NO ACTION,
    CONSTRAINT FK_Tasks_Parent    FOREIGN KEY (parent_task_id) REFERENCES Tasks (id) ON DELETE NO ACTION,
    CONSTRAINT FK_Tasks_Assignee  FOREIGN KEY (assignee_id)    REFERENCES Users (id) ON DELETE SET NULL,
    CONSTRAINT FK_Tasks_Reporter  FOREIGN KEY (reporter_id)    REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT CK_Tasks_priority  CHECK (priority IN ('critical', 'high', 'medium', 'low', 'none')),
    CONSTRAINT CK_Tasks_status    CHECK (status IN ('open', 'in_progress', 'in_review', 'done', 'cancelled')),
    CONSTRAINT CK_Tasks_type      CHECK (task_type IN ('task', 'bug', 'story', 'epic', 'subtask'))
);

CREATE INDEX IX_Tasks_board_column ON Tasks (board_id, column_id, position) WHERE deleted_at IS NULL;
CREATE INDEX IX_Tasks_assignee     ON Tasks (assignee_id)                   WHERE deleted_at IS NULL AND assignee_id IS NOT NULL;
CREATE INDEX IX_Tasks_due_date     ON Tasks (due_date)                      WHERE deleted_at IS NULL AND due_date IS NOT NULL;
CREATE INDEX IX_Tasks_status       ON Tasks (board_id, status)              WHERE deleted_at IS NULL;
GO

CREATE TABLE TaskLabels (
    task_id     BIGINT NOT NULL,
    label_id    BIGINT NOT NULL,
    CONSTRAINT PK_TaskLabels PRIMARY KEY CLUSTERED (task_id, label_id),
    CONSTRAINT FK_TaskLabels_Tasks  FOREIGN KEY (task_id)  REFERENCES Tasks (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskLabels_Labels FOREIGN KEY (label_id) REFERENCES Labels (id) ON DELETE CASCADE
);
GO

CREATE TABLE TaskAssignees (
    task_id     BIGINT          NOT NULL,
    user_id     BIGINT          NOT NULL,
    assigned_at DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    assigned_by BIGINT          NOT NULL,
    CONSTRAINT PK_TaskAssignees PRIMARY KEY CLUSTERED (task_id, user_id),
    CONSTRAINT FK_TaskAssignees_Tasks FOREIGN KEY (task_id) REFERENCES Tasks (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskAssignees_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskAssignees_By    FOREIGN KEY (assigned_by) REFERENCES Users (id) ON DELETE NO ACTION
);
GO

CREATE TABLE TaskComments (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    task_id     BIGINT          NOT NULL,
    author_id   BIGINT          NOT NULL,
    parent_id   BIGINT          NULL,
    content     NVARCHAR(MAX)   NOT NULL,
    is_edited   BIT             NOT NULL DEFAULT 0,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at  DATETIME2(3)    NULL,

    CONSTRAINT PK_TaskComments PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_TaskComments_Tasks  FOREIGN KEY (task_id)   REFERENCES Tasks (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskComments_Author FOREIGN KEY (author_id) REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT FK_TaskComments_Parent FOREIGN KEY (parent_id) REFERENCES TaskComments (id) ON DELETE NO ACTION
);

CREATE INDEX IX_TaskComments_task_id ON TaskComments (task_id, created_at) WHERE deleted_at IS NULL;
GO

CREATE TABLE TaskWatchers (
    task_id    BIGINT          NOT NULL,
    user_id    BIGINT          NOT NULL,
    watched_at DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_TaskWatchers PRIMARY KEY CLUSTERED (task_id, user_id),
    CONSTRAINT FK_TaskWatchers_Tasks FOREIGN KEY (task_id) REFERENCES Tasks (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskWatchers_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE
);
GO

CREATE TABLE TaskTimeLogs (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    task_id     BIGINT          NOT NULL,
    user_id     BIGINT          NOT NULL,
    hours       DECIMAL(6,2)    NOT NULL,
    log_date    DATE            NOT NULL,
    description NVARCHAR(512)   NULL,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_TaskTimeLogs PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_TaskTimeLogs_Tasks FOREIGN KEY (task_id) REFERENCES Tasks (id) ON DELETE CASCADE,
    CONSTRAINT FK_TaskTimeLogs_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT CK_TaskTimeLogs_hours CHECK (hours > 0 AND hours <= 24)
);
GO

-- ============================================================
-- WIKI
-- ============================================================

CREATE TABLE WikiSpaces (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    team_id     BIGINT          NOT NULL,
    name        NVARCHAR(128)   NOT NULL,
    slug        NVARCHAR(128)   NOT NULL,
    description NVARCHAR(2000)  NULL,
    is_public   BIT             NOT NULL DEFAULT 0,
    homepage_id BIGINT          NULL,
    created_by  BIGINT          NOT NULL,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at  DATETIME2(3)    NULL,

    CONSTRAINT PK_WikiSpaces PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_WikiSpaces_team_slug UNIQUE (team_id, slug),
    CONSTRAINT FK_WikiSpaces_Teams     FOREIGN KEY (team_id)   REFERENCES Teams (id) ON DELETE CASCADE,
    CONSTRAINT FK_WikiSpaces_CreatedBy FOREIGN KEY (created_by) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_WikiSpaces_team_id ON WikiSpaces (team_id) WHERE deleted_at IS NULL;
GO

CREATE TABLE WikiPages (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    space_id        BIGINT          NOT NULL,
    parent_page_id  BIGINT          NULL,
    ancestor_path   NVARCHAR(MAX)   NOT NULL DEFAULT '/',
    depth           INT             NOT NULL DEFAULT 0,
    title           NVARCHAR(512)   NOT NULL,
    slug            NVARCHAR(512)   NOT NULL,
    content         NVARCHAR(MAX)   NULL,
    content_html    NVARCHAR(MAX)   NULL,
    content_type    NVARCHAR(32)    NOT NULL DEFAULT 'prosemirror',
    version         INT             NOT NULL DEFAULT 1,
    is_published    BIT             NOT NULL DEFAULT 0,
    is_template     BIT             NOT NULL DEFAULT 0,
    position        INT             NOT NULL DEFAULT 0,
    created_by      BIGINT          NOT NULL,
    updated_by      BIGINT          NOT NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2(3)    NULL,

    CONSTRAINT PK_WikiPages PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_WikiPages_space_slug UNIQUE (space_id, slug),
    CONSTRAINT FK_WikiPages_Spaces     FOREIGN KEY (space_id)       REFERENCES WikiSpaces (id) ON DELETE CASCADE,
    CONSTRAINT FK_WikiPages_Parent     FOREIGN KEY (parent_page_id) REFERENCES WikiPages (id) ON DELETE NO ACTION,
    CONSTRAINT FK_WikiPages_CreatedBy  FOREIGN KEY (created_by)     REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT FK_WikiPages_UpdatedBy  FOREIGN KEY (updated_by)     REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_WikiPages_space_id  ON WikiPages (space_id, is_published) WHERE deleted_at IS NULL;
CREATE INDEX IX_WikiPages_parent    ON WikiPages (parent_page_id) WHERE parent_page_id IS NOT NULL;
GO

ALTER TABLE WikiSpaces ADD CONSTRAINT FK_WikiSpaces_Homepage
    FOREIGN KEY (homepage_id) REFERENCES WikiPages (id) ON DELETE NO ACTION;
GO

CREATE TABLE WikiPageVersions (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    page_id         BIGINT          NOT NULL,
    version         INT             NOT NULL,
    title           NVARCHAR(512)   NOT NULL,
    content         NVARCHAR(MAX)   NULL,
    content_html    NVARCHAR(MAX)   NULL,
    change_summary  NVARCHAR(512)   NULL,
    created_by      BIGINT          NOT NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_WikiPageVersions PRIMARY KEY CLUSTERED (id),
    CONSTRAINT UQ_WikiPageVersions_page_version UNIQUE (page_id, version),
    CONSTRAINT FK_WikiPageVersions_Pages     FOREIGN KEY (page_id)    REFERENCES WikiPages (id) ON DELETE CASCADE,
    CONSTRAINT FK_WikiPageVersions_CreatedBy FOREIGN KEY (created_by) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_WikiPageVersions_page_id ON WikiPageVersions (page_id, version DESC);
GO

CREATE TABLE WikiPageComments (
    id          BIGINT          NOT NULL IDENTITY(1,1),
    page_id     BIGINT          NOT NULL,
    author_id   BIGINT          NOT NULL,
    parent_id   BIGINT          NULL,
    content     NVARCHAR(MAX)   NOT NULL,
    is_edited   BIT             NOT NULL DEFAULT 0,
    created_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    updated_at  DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at  DATETIME2(3)    NULL,

    CONSTRAINT PK_WikiPageComments PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_WikiPageComments_Pages  FOREIGN KEY (page_id)   REFERENCES WikiPages (id) ON DELETE CASCADE,
    CONSTRAINT FK_WikiPageComments_Author FOREIGN KEY (author_id) REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT FK_WikiPageComments_Parent FOREIGN KEY (parent_id) REFERENCES WikiPageComments (id) ON DELETE NO ACTION
);

CREATE INDEX IX_WikiPageComments_page_id ON WikiPageComments (page_id, created_at) WHERE deleted_at IS NULL;
GO

-- ============================================================
-- SYSTEM: ATTACHMENTS, NOTIFICATIONS, ACTIVITY
-- ============================================================

CREATE TABLE Attachments (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    entity_type     NVARCHAR(64)    NOT NULL,
    entity_id       BIGINT          NOT NULL,
    filename        NVARCHAR(512)   NOT NULL,
    original_name   NVARCHAR(512)   NOT NULL,
    storage_path    NVARCHAR(1024)  NOT NULL,
    size_bytes      BIGINT          NOT NULL,
    mime_type       NVARCHAR(256)   NOT NULL,
    checksum_sha256 NCHAR(64)       NULL,
    is_image        BIT             NOT NULL DEFAULT 0,
    thumbnail_path  NVARCHAR(1024)  NULL,
    uploaded_by     BIGINT          NOT NULL,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),
    deleted_at      DATETIME2(3)    NULL,

    CONSTRAINT PK_Attachments PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_Attachments_UploadedBy FOREIGN KEY (uploaded_by) REFERENCES Users (id) ON DELETE NO ACTION,
    CONSTRAINT CK_Attachments_entity_type CHECK (entity_type IN ('task', 'wiki_page', 'task_comment', 'wiki_comment', 'team'))
);

CREATE INDEX IX_Attachments_entity ON Attachments (entity_type, entity_id) WHERE deleted_at IS NULL;
GO

CREATE TABLE Notifications (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    user_id         BIGINT          NOT NULL,
    actor_id        BIGINT          NULL,
    type            NVARCHAR(64)    NOT NULL,
    reference_type  NVARCHAR(64)    NULL,
    reference_id    BIGINT          NULL,
    message         NVARCHAR(1024)  NOT NULL,
    action_url      NVARCHAR(512)   NULL,
    is_read         BIT             NOT NULL DEFAULT 0,
    read_at         DATETIME2(3)    NULL,
    is_emailed      BIT             NOT NULL DEFAULT 0,
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Notifications PRIMARY KEY CLUSTERED (id),
    CONSTRAINT FK_Notifications_Users FOREIGN KEY (user_id)  REFERENCES Users (id) ON DELETE CASCADE,
    CONSTRAINT FK_Notifications_Actor FOREIGN KEY (actor_id) REFERENCES Users (id) ON DELETE NO ACTION
);

CREATE INDEX IX_Notifications_user_unread ON Notifications (user_id, is_read, created_at DESC) WHERE is_read = 0;
CREATE INDEX IX_Notifications_user_all    ON Notifications (user_id, created_at DESC);
GO

CREATE TABLE NotificationPreferences (
    user_id             BIGINT          NOT NULL,
    notification_type   NVARCHAR(64)    NOT NULL,
    in_app              BIT             NOT NULL DEFAULT 1,
    email               BIT             NOT NULL DEFAULT 1,

    CONSTRAINT PK_NotificationPreferences PRIMARY KEY CLUSTERED (user_id, notification_type),
    CONSTRAINT FK_NotifPrefs_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE CASCADE
);
GO

CREATE TABLE ActivityLog (
    id              BIGINT          NOT NULL IDENTITY(1,1),
    user_id         BIGINT          NULL,
    actor_ip        NVARCHAR(45)    NULL,
    action_type     NVARCHAR(128)   NOT NULL,
    entity_type     NVARCHAR(64)    NOT NULL,
    entity_id       BIGINT          NOT NULL,
    entity_title    NVARCHAR(512)   NULL,
    old_value       NVARCHAR(MAX)   NULL CHECK (old_value IS NULL OR ISJSON(old_value) = 1),
    new_value       NVARCHAR(MAX)   NULL CHECK (new_value IS NULL OR ISJSON(new_value) = 1),
    metadata        NVARCHAR(MAX)   NULL CHECK (metadata  IS NULL OR ISJSON(metadata)  = 1),
    created_at      DATETIME2(3)    NOT NULL DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_ActivityLog PRIMARY KEY CLUSTERED (id, created_at),
    CONSTRAINT FK_ActivityLog_Users FOREIGN KEY (user_id) REFERENCES Users (id) ON DELETE SET NULL
);

CREATE INDEX IX_ActivityLog_entity ON ActivityLog (entity_type, entity_id, created_at DESC);
CREATE INDEX IX_ActivityLog_user   ON ActivityLog (user_id, created_at DESC) WHERE user_id IS NOT NULL;
GO

-- ============================================================
-- FULL-TEXT SEARCH INDEXES
-- ============================================================

CREATE FULLTEXT INDEX ON Tasks (title LANGUAGE 1033, description LANGUAGE 1033)
    KEY INDEX PK_Tasks ON FTCatalog_Main WITH CHANGE_TRACKING AUTO;

CREATE FULLTEXT INDEX ON WikiPages (title LANGUAGE 1033, content_html LANGUAGE 1033)
    KEY INDEX PK_WikiPages ON FTCatalog_Main WITH CHANGE_TRACKING AUTO;

CREATE FULLTEXT INDEX ON TaskComments (content LANGUAGE 1033)
    KEY INDEX PK_TaskComments ON FTCatalog_Main WITH CHANGE_TRACKING AUTO;

CREATE FULLTEXT INDEX ON WikiPageComments (content LANGUAGE 1033)
    KEY INDEX PK_WikiPageComments ON FTCatalog_Main WITH CHANGE_TRACKING AUTO;

CREATE FULLTEXT INDEX ON Users (display_name LANGUAGE 1033, username LANGUAGE 1033)
    KEY INDEX PK_Users ON FTCatalog_Main WITH CHANGE_TRACKING AUTO;
GO

-- ============================================================
-- AUTO-UPDATE TRIGGERS (updated_at)
-- ============================================================

CREATE OR ALTER TRIGGER TR_Users_UpdatedAt     ON Users     AFTER UPDATE AS BEGIN SET NOCOUNT ON; UPDATE Users     SET updated_at = SYSUTCDATETIME() WHERE id IN (SELECT id FROM inserted); END;
GO
CREATE OR ALTER TRIGGER TR_Teams_UpdatedAt     ON Teams     AFTER UPDATE AS BEGIN SET NOCOUNT ON; UPDATE Teams     SET updated_at = SYSUTCDATETIME() WHERE id IN (SELECT id FROM inserted); END;
GO
CREATE OR ALTER TRIGGER TR_Boards_UpdatedAt    ON Boards    AFTER UPDATE AS BEGIN SET NOCOUNT ON; UPDATE Boards    SET updated_at = SYSUTCDATETIME() WHERE id IN (SELECT id FROM inserted); END;
GO
CREATE OR ALTER TRIGGER TR_Tasks_UpdatedAt     ON Tasks     AFTER UPDATE AS BEGIN SET NOCOUNT ON; UPDATE Tasks     SET updated_at = SYSUTCDATETIME() WHERE id IN (SELECT id FROM inserted); END;
GO
CREATE OR ALTER TRIGGER TR_WikiPages_UpdatedAt ON WikiPages AFTER UPDATE AS BEGIN SET NOCOUNT ON; UPDATE WikiPages SET updated_at = SYSUTCDATETIME() WHERE id IN (SELECT id FROM inserted); END;
GO

-- ============================================================
-- KEY STORED PROCEDURES
-- ============================================================

CREATE OR ALTER PROCEDURE sp_GetUserPermissions
    @user_id    BIGINT,
    @team_id    BIGINT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @path NVARCHAR(MAX) = (SELECT ancestor_path FROM Teams WHERE id = @team_id);

    SELECT DISTINCT p.slug AS permission_slug, p.category
    FROM Teams t
    INNER JOIN UserTeamRoles utr ON utr.team_id = t.id AND utr.user_id = @user_id
        AND (utr.expires_at IS NULL OR utr.expires_at > SYSUTCDATETIME())
    INNER JOIN RolePermissions rp ON rp.role_id = utr.role_id
    INNER JOIN Permissions p ON p.id = rp.permission_id
    WHERE @path LIKE t.ancestor_path + '%'  -- this team or a descendant

    UNION

    SELECT p.slug, p.category
    FROM UserDirectPermissions udp
    INNER JOIN Permissions p ON p.id = udp.permission_id
    WHERE udp.user_id = @user_id AND udp.is_grant = 1
      AND (udp.scope_type IS NULL OR (udp.scope_type = 'team' AND udp.scope_id = @team_id))
      AND (udp.expires_at IS NULL OR udp.expires_at > SYSUTCDATETIME())

    EXCEPT

    SELECT p.slug, p.category
    FROM UserDirectPermissions udp
    INNER JOIN Permissions p ON p.id = udp.permission_id
    WHERE udp.user_id = @user_id AND udp.is_grant = 0
      AND (udp.scope_type IS NULL OR (udp.scope_type = 'team' AND udp.scope_id = @team_id));
END;
GO

CREATE OR ALTER PROCEDURE sp_MoveTask
    @task_id       BIGINT,
    @new_column_id BIGINT,
    @new_position  INT,
    @moved_by      BIGINT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    BEGIN TRY
        DECLARE @old_column_id BIGINT;
        SELECT @old_column_id = column_id FROM Tasks WHERE id = @task_id;

        UPDATE Tasks SET position = position + 1
        WHERE column_id = @new_column_id AND position >= @new_position AND deleted_at IS NULL;

        UPDATE Tasks SET column_id = @new_column_id, position = @new_position WHERE id = @task_id;

        UPDATE Tasks SET position = ROW_NUMBER() OVER (ORDER BY position) - 1
        WHERE column_id = @old_column_id AND deleted_at IS NULL;

        INSERT INTO ActivityLog (user_id, action_type, entity_type, entity_id, metadata)
        VALUES (@moved_by, 'task.moved', 'task', @task_id,
            N'{"from_column":' + CAST(@old_column_id AS NVARCHAR) + ',"to_column":' + CAST(@new_column_id AS NVARCHAR) + '}');

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION; THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE sp_SnapshotWikiPage
    @page_id        BIGINT,
    @change_summary NVARCHAR(512) = NULL,
    @edited_by      BIGINT
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO WikiPageVersions (page_id, version, title, content, content_html, change_summary, created_by)
    SELECT id, version, title, content, content_html, @change_summary, @edited_by
    FROM WikiPages WHERE id = @page_id;
END;
GO

CREATE OR ALTER PROCEDURE sp_GlobalSearch
    @query      NVARCHAR(512),
    @user_id    BIGINT,
    @page_size  INT = 20,
    @page_num   INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @offset INT = (@page_num - 1) * @page_size;

    SELECT 'task' AS result_type, t.id, t.task_key, t.title,
           LEFT(t.description, 200) AS excerpt,
           t.board_id AS parent_id, t.created_at, ft.RANK
    FROM Tasks t
    INNER JOIN CONTAINSTABLE(Tasks, (title, description), @query) ft ON t.id = ft.[KEY]
    INNER JOIN Boards b ON b.id = t.board_id
    WHERE t.deleted_at IS NULL
      AND b.team_id IN (SELECT team_id FROM TeamMembers WHERE user_id = @user_id)

    UNION ALL

    SELECT 'wiki_page', wp.id, NULL, wp.title,
           LEFT(wp.content_html, 200),
           wp.space_id, wp.created_at, ft.RANK
    FROM WikiPages wp
    INNER JOIN CONTAINSTABLE(WikiPages, (title, content_html), @query) ft ON wp.id = ft.[KEY]
    INNER JOIN WikiSpaces ws ON ws.id = wp.space_id
    WHERE wp.deleted_at IS NULL AND wp.is_published = 1
      AND ws.team_id IN (SELECT team_id FROM TeamMembers WHERE user_id = @user_id)

    ORDER BY RANK DESC
    OFFSET @offset ROWS FETCH NEXT @page_size ROWS ONLY;
END;
GO

-- ============================================================
-- SEED: System user
-- ============================================================

INSERT INTO Users (username, email, password_hash, display_name, is_active, is_system)
VALUES ('system', 'system@localhost', 'DISABLED', 'System', 1, 1);
GO

-- Verify
SELECT name AS table_name FROM sys.tables WHERE is_ms_shipped = 0 ORDER BY name;
GO
