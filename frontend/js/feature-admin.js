/* ============================================================
   ARAMCOFLOW — ADMIN PANEL FEATURE MODULE
   Full functionality: Users, Teams, Roles, Audit Log, Settings
   ============================================================ */

'use strict';

(function () {

  // ─── Helpers ─────────────────────────────────────────────────
  const toast = (msg, type = 'info') =>
    (window.AramcoFlow?.showToast || (() => {}))(msg, type);

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

  // ─── Mock Data ───────────────────────────────────────────────
  const USERS = [
    { id: '1034521', name: 'Feras Al-Amoudi',    initials: 'FA', email: 'f.alamoudi@aramco.com',    dept: 'IT Operations',       role: 'Super Admin',     roleClass: 'role-superadmin', status: 'active',   lastActive: 'Just now',    color: 'oklch(55% 0.18 195)' },
    { id: '1028844', name: 'Khalid Mansour',      initials: 'KM', email: 'k.mansour@aramco.com',     dept: 'IT Infrastructure',   role: 'Team Admin',      roleClass: 'role-admin',      status: 'active',   lastActive: '18 min ago',  color: 'oklch(62% 0.18 280)' },
    { id: '1041102', name: 'Nora Al-Zahrani',     initials: 'NA', email: 'n.alzahrani@aramco.com',   dept: 'Upstream Operations', role: 'Project Manager', roleClass: 'role-pm',         status: 'active',   lastActive: '1 hr ago',    color: 'oklch(65% 0.18 50)'  },
    { id: '1019773', name: 'Sami Al-Mukhtar',     initials: 'SM', email: 's.almukhtar@aramco.com',   dept: 'HSE Compliance',      role: 'Member',          roleClass: 'role-member',     status: 'active',   lastActive: '3 hr ago',    color: 'oklch(58% 0.14 150)' },
    { id: '1055091', name: 'Ahmad Rashidi',        initials: 'AR', email: 'a.rashidi@aramco.com',     dept: 'Procurement',         role: 'Viewer',          roleClass: 'role-viewer',     status: 'inactive', lastActive: '3 days ago',  color: 'oklch(55% 0.12 220)' },
    { id: '1062134', name: 'Layla Hassan',         initials: 'LH', email: 'l.hassan@aramco.com',      dept: 'Upstream Operations', role: 'Member',          roleClass: 'role-member',     status: 'active',   lastActive: '5 hr ago',    color: 'oklch(60% 0.18 330)' },
    { id: '1073291', name: 'Omar Al-Ghamdi',       initials: 'OG', email: 'o.alghamdi@aramco.com',    dept: 'HSE Compliance',      role: 'Member',          roleClass: 'role-member',     status: 'active',   lastActive: '2 hr ago',    color: 'oklch(58% 0.16 140)' },
    { id: '1081472', name: 'Rania Al-Shammari',    initials: 'RS', email: 'r.alshammari@aramco.com',  dept: 'Procurement',         role: 'Team Admin',      roleClass: 'role-admin',      status: 'active',   lastActive: 'Yesterday',   color: 'oklch(62% 0.20 15)'  },
    { id: '1090345', name: 'Tariq Al-Dossari',     initials: 'TD', email: 't.aldossari@aramco.com',   dept: 'IT Infrastructure',   role: 'Member',          roleClass: 'role-member',     status: 'inactive', lastActive: '1 week ago',  color: 'oklch(55% 0.14 200)' },
    { id: '1098127', name: 'Mona Al-Qahtani',      initials: 'MQ', email: 'm.alqahtani@aramco.com',   dept: 'Upstream Operations', role: 'Viewer',          roleClass: 'role-viewer',     status: 'active',   lastActive: '30 min ago',  color: 'oklch(65% 0.16 70)'  },
  ];

  // Working copy — mutations happen here
  const usersState = USERS.map(u => ({ ...u }));

  // Pagination state
  let usersPage = 1;
  const PAGE_SIZE = 5;
  let usersFilter = '';

  // ─── Section HTML Generators ─────────────────────────────────

  function renderUsersSection() {
    const filtered = usersState.filter(u =>
      `${u.name} ${u.email} ${u.dept}`.toLowerCase().includes(usersFilter.toLowerCase())
    );
    const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
    const page = Math.min(usersPage, Math.max(1, totalPages));
    const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const rows = slice.map(u => `
      <tr class="table-row" data-user-id="${u.id}">
        <td>
          <div class="user-cell">
            <span class="avatar avatar-sm" style="background: ${u.color}">${u.initials}</span>
            <div>
              <div class="user-name">${u.name}</div>
              <div class="user-email">${u.email}</div>
            </div>
          </div>
        </td>
        <td><code class="mono-sm">${u.id}</code></td>
        <td>${u.dept}</td>
        <td><span class="role-badge ${u.roleClass}">${u.role}</span></td>
        <td>
          <span class="status-dot ${u.status}"></span>
          <span>${u.status === 'active' ? 'Active' : 'Inactive'}</span>
        </td>
        <td>${u.lastActive}</td>
        <td class="row-actions">
          <button class="row-action-btn admin-edit-user-btn" data-user-id="${u.id}">Edit</button>
          <button class="row-action-btn admin-toggle-status-btn" data-user-id="${u.id}">${u.status === 'active' ? 'Disable' : 'Enable'}</button>
        </td>
      </tr>
    `).join('');

    const paginationInfo = filtered.length === 0
      ? 'No users found'
      : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filtered.length)} of ${filtered.length} users`;

    return `
      <div class="admin-section-header">
        <div>
          <h2 class="admin-section-title">Users</h2>
          <p class="admin-section-sub">Manage users, roles, and access for all 300 workspace members.</p>
        </div>
        <div class="admin-header-actions">
          <input type="text" class="admin-search" placeholder="Search users..." value="${usersFilter}">
          <button class="btn btn-primary btn-sm" id="admin-invite-user-btn">+ Invite User</button>
        </div>
      </div>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Employee ID</th>
              <th>Department</th>
              <th>Role</th>
              <th>Status</th>
              <th>Last Active</th>
              <th class="col-actions"></th>
            </tr>
          </thead>
          <tbody id="admin-users-tbody">
            ${rows || '<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-tertiary)">No users match your search.</td></tr>'}
          </tbody>
        </table>
      </div>

      <div class="table-footer">
        <span class="table-footer-info">${paginationInfo}</span>
        <div class="pagination">
          <button class="btn btn-ghost btn-sm admin-page-btn" data-page="prev" ${page <= 1 ? 'disabled' : ''}>← Prev</button>
          ${Array.from({ length: totalPages }, (_, i) => `
            <button class="btn btn-ghost btn-sm admin-page-btn ${i + 1 === page ? 'active' : ''}" data-page="${i + 1}">${i + 1}</button>
          `).join('')}
          <button class="btn btn-ghost btn-sm admin-page-btn" data-page="next" ${page >= totalPages ? 'disabled' : ''}>Next →</button>
        </div>
      </div>
    `;
  }

  function renderTeamsSection() {
    const teams = [
      {
        initials: 'UP', color: 'oklch(55% 0.18 195)', name: 'Upstream Operations',
        desc: 'Field operations, production monitoring, and safety compliance for upstream assets.',
        members: 14, lead: 'Feras Al-Amoudi', leadInitials: 'FA', leadColor: 'oklch(55% 0.18 195)',
        health: 87, healthColor: 'var(--status-done)',
      },
      {
        initials: 'IT', color: 'oklch(62% 0.18 280)', name: 'IT Infrastructure',
        desc: 'Network security, server management, and enterprise system administration.',
        members: 9, lead: 'Khalid Mansour', leadInitials: 'KM', leadColor: 'oklch(62% 0.18 280)',
        health: 72, healthColor: 'var(--status-medium)',
      },
      {
        initials: 'HS', color: 'oklch(62% 0.22 25)', name: 'HSE Compliance',
        desc: 'Health, safety, and environmental oversight across all operational zones.',
        members: 7, lead: 'Sami Al-Mukhtar', leadInitials: 'SM', leadColor: 'oklch(58% 0.14 150)',
        health: 94, healthColor: 'var(--status-done)',
      },
      {
        initials: 'PR', color: 'oklch(62% 0.20 15)', name: 'Procurement',
        desc: 'Vendor management, contract negotiations, and supply chain optimization.',
        members: 6, lead: 'Rania Al-Shammari', leadInitials: 'RS', leadColor: 'oklch(62% 0.20 15)',
        health: 61, healthColor: 'var(--status-high)',
      },
    ];

    const cards = teams.map(t => `
      <div class="admin-team-card">
        <div class="admin-team-card-top">
          <span class="avatar" style="background:${t.color};width:40px;height:40px;font-size:15px;font-weight:600;border-radius:var(--r-lg)">${t.initials}</span>
          <div class="admin-team-info">
            <div class="admin-team-name">${t.name}</div>
            <div class="admin-team-desc">${t.desc}</div>
          </div>
        </div>
        <div class="admin-team-meta">
          <div class="admin-team-stat">
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><circle cx="6.5" cy="4" r="2.5" stroke="currentColor" stroke-width="1.2"/><path d="M1 11.5C1 9.015 3.515 7 6.5 7s5.5 2.015 5.5 4.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
            <span>${t.members} members</span>
          </div>
          <div class="admin-team-stat">
            <span class="avatar avatar-xs" style="background:${t.leadColor}">${t.leadInitials}</span>
            <span>${t.lead}</span>
          </div>
        </div>
        <div class="admin-team-health">
          <div class="admin-team-health-label">
            <span>Team Health</span>
            <span style="color:${t.healthColor};font-weight:600">${t.health}%</span>
          </div>
          <div class="admin-health-bar-bg">
            <div class="admin-health-bar-fill" style="width:${t.health}%;background:${t.healthColor}"></div>
          </div>
        </div>
        <div class="admin-team-actions">
          <button class="btn btn-ghost btn-sm" onclick="(window.AramcoFlow?.showToast||(() => {})('Edit team — coming soon','info'))">Edit</button>
          <button class="btn btn-primary btn-sm" onclick="(window.AramcoFlow?.showToast||(() => {}))('Managing ${t.name}','info')">Manage</button>
        </div>
      </div>
    `).join('');

    return `
      <div class="admin-section-header">
        <div>
          <h2 class="admin-section-title">Teams</h2>
          <p class="admin-section-sub">Organize members into functional teams and manage access scopes.</p>
        </div>
        <div class="admin-header-actions">
          <button class="btn btn-primary btn-sm" id="admin-create-team-btn">+ Create Team</button>
        </div>
      </div>
      <div class="admin-teams-grid">
        ${cards}
      </div>
    `;
  }

  function renderRolesSection() {
    const roles = [
      {
        name: 'Super Admin', roleClass: 'role-superadmin', members: 1,
        perms: ['All permissions', 'Billing', 'Delete org'],
        permColors: ['var(--status-critical)', 'var(--accent)', 'var(--status-critical)'],
      },
      {
        name: 'Team Admin', roleClass: 'role-admin', members: 2,
        perms: ['Manage team', 'Invite users', 'View reports'],
        permColors: ['var(--accent)', 'var(--accent)', 'var(--text-secondary)'],
      },
      {
        name: 'Project Manager', roleClass: 'role-pm', members: 1,
        perms: ['Create tasks', 'Manage sprints', 'View reports'],
        permColors: ['var(--status-medium)', 'var(--status-medium)', 'var(--text-secondary)'],
      },
      {
        name: 'Member', roleClass: 'role-member', members: 24,
        perms: ['Create tasks', 'Comment', 'View boards'],
        permColors: ['var(--status-low)', 'var(--status-low)', 'var(--text-secondary)'],
      },
      {
        name: 'Viewer', roleClass: 'role-viewer', members: 8,
        perms: ['View only'],
        permColors: ['var(--text-secondary)'],
      },
    ];

    const rows = roles.map(r => `
      <tr class="table-row">
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="role-badge ${r.roleClass}">${r.name}</span>
          </div>
        </td>
        <td>
          <span style="font-weight:600">${r.members}</span>
          <span style="color:var(--text-tertiary);margin-left:4px">${r.members === 1 ? 'member' : 'members'}</span>
        </td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${r.perms.map((p, i) => `
              <span style="
                display:inline-flex;align-items:center;padding:2px 8px;
                border-radius:var(--r-full);font-size:11px;font-weight:500;
                background:${r.permColors[i]}1a;color:${r.permColors[i]};
                border:1px solid ${r.permColors[i]}33
              ">${p}</span>
            `).join('')}
          </div>
        </td>
        <td class="row-actions">
          <button class="row-action-btn" onclick="toast('Edit role — coming soon','info')">Edit</button>
          <button class="row-action-btn" onclick="toast('Duplicate role — coming soon','info')">Duplicate</button>
        </td>
      </tr>
    `).join('');

    return `
      <div class="admin-section-header">
        <div>
          <h2 class="admin-section-title">Roles &amp; Permissions</h2>
          <p class="admin-section-sub">Define what each role can access and modify across the workspace.</p>
        </div>
        <div class="admin-header-actions">
          <button class="btn btn-primary btn-sm" id="admin-create-role-btn">+ Create Role</button>
        </div>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Role Name</th>
              <th>Members</th>
              <th>Permissions</th>
              <th class="col-actions"></th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function renderAuditSection() {
    const entries = [
      { initials: 'FA', color: 'oklch(55% 0.18 195)', actor: 'Feras Al-Amoudi', action: 'invited', target: 'Mona Al-Qahtani', detail: 'as Viewer to Upstream Operations', time: '5 min ago',  type: 'user',     icon: '👤' },
      { initials: 'FA', color: 'oklch(55% 0.18 195)', actor: 'Feras Al-Amoudi', action: 'changed role of', target: 'Khalid Mansour', detail: 'from Member → Team Admin', time: '1 hr ago',   type: 'access',   icon: '🔑' },
      { initials: 'FA', color: 'oklch(55% 0.18 195)', actor: 'Feras Al-Amoudi', action: 'enabled 2FA requirement', target: '', detail: 'for the entire workspace', time: '2 hr ago',   type: 'settings', icon: '⚙️' },
      { initials: 'KM', color: 'oklch(62% 0.18 280)', actor: 'Khalid Mansour',  action: 'disabled account of', target: 'Ahmad Rashidi', detail: 'due to inactivity (90+ days)', time: '1 day ago',  type: 'user',     icon: '👤' },
      { initials: 'FA', color: 'oklch(55% 0.18 195)', actor: 'Feras Al-Amoudi', action: 'updated session timeout', target: '', detail: 'from 4 hours → 8 hours', time: '2 days ago', type: 'settings', icon: '⚙️' },
      { initials: 'RS', color: 'oklch(62% 0.20 15)',  actor: 'Rania Al-Shammari', action: 'invited', target: 'Omar Al-Ghamdi', detail: 'as Member to Procurement team', time: '3 days ago', type: 'user',     icon: '👤' },
      { initials: 'FA', color: 'oklch(55% 0.18 195)', actor: 'Feras Al-Amoudi', action: 'created role', target: 'Project Manager', detail: 'with custom permission set', time: '4 days ago', type: 'access',   icon: '🔑' },
      { initials: 'KM', color: 'oklch(62% 0.18 280)', actor: 'Khalid Mansour',  action: 'exported', target: '', detail: 'full user audit log (CSV) — 300 entries', time: '5 days ago', type: 'settings', icon: '⚙️' },
    ];

    const typeColors = { user: 'var(--accent)', settings: 'var(--status-medium)', access: 'var(--status-high)' };

    const items = entries.map(e => `
      <div class="audit-entry" data-type="${e.type}">
        <div class="audit-timeline-dot" style="background:${typeColors[e.type]}"></div>
        <span class="avatar avatar-sm" style="background:${e.color};flex-shrink:0">${e.initials}</span>
        <div class="audit-body">
          <div class="audit-text">
            <strong>${e.actor}</strong>
            <span style="color:var(--text-secondary)"> ${e.action} </span>
            ${e.target ? `<strong>${e.target}</strong>` : ''}
            <span style="color:var(--text-tertiary)"> ${e.detail}</span>
          </div>
          <div class="audit-time">${e.time}</div>
        </div>
        <span class="audit-type-chip" style="background:${typeColors[e.type]}1a;color:${typeColors[e.type]};border:1px solid ${typeColors[e.type]}33">${e.type}</span>
      </div>
    `).join('');

    return `
      <div class="admin-section-header">
        <div>
          <h2 class="admin-section-title">Audit Log</h2>
          <p class="admin-section-sub">Full activity history for all admin-level actions.</p>
        </div>
        <div class="admin-header-actions">
          <button class="btn btn-ghost btn-sm" onclick="(window.AramcoFlow?.showToast||(() => {}))('Exporting audit log...','info')">Export CSV</button>
        </div>
      </div>
      <div class="audit-filters">
        <button class="audit-filter-btn active" data-filter="all">All</button>
        <button class="audit-filter-btn" data-filter="user">Users</button>
        <button class="audit-filter-btn" data-filter="settings">Settings</button>
        <button class="audit-filter-btn" data-filter="access">Access</button>
      </div>
      <div class="audit-timeline" id="audit-timeline">
        ${items}
      </div>
    `;
  }

  function renderSettingsSection() {
    return `
      <div class="admin-section-header">
        <div>
          <h2 class="admin-section-title">System Settings</h2>
          <p class="admin-section-sub">Configure workspace-wide preferences and security policies.</p>
        </div>
      </div>

      <div class="admin-settings-grid">

        <!-- General -->
        <div class="settings-card">
          <div class="settings-card-title">General</div>
          <div class="settings-field">
            <label class="settings-label">Company Name</label>
            <input type="text" class="settings-input" value="AramcoFlow" id="setting-company-name">
          </div>
          <div class="settings-field">
            <label class="settings-label">Default Timezone</label>
            <select class="settings-select" id="setting-timezone">
              <option selected>Arabia Standard Time (UTC+3)</option>
              <option>Gulf Standard Time (UTC+4)</option>
              <option>UTC</option>
              <option>Eastern Time (UTC-5)</option>
            </select>
          </div>
          <div class="settings-field">
            <label class="settings-label">Date Format</label>
            <select class="settings-select" id="setting-date-format">
              <option selected>DD/MM/YYYY</option>
              <option>MM/DD/YYYY</option>
              <option>YYYY-MM-DD</option>
            </select>
          </div>
          <div class="settings-field">
            <label class="settings-label">Language</label>
            <select class="settings-select" id="setting-language">
              <option selected>English</option>
              <option>العربية (Arabic)</option>
            </select>
          </div>
        </div>

        <!-- Security -->
        <div class="settings-card">
          <div class="settings-card-title">Security</div>
          <div class="settings-field">
            <label class="settings-label">Session Timeout</label>
            <select class="settings-select" id="setting-session-timeout">
              <option>1 hour</option>
              <option>4 hours</option>
              <option selected>8 hours</option>
              <option>24 hours</option>
              <option>Never</option>
            </select>
          </div>
          <div class="settings-field">
            <label class="settings-label">Password Policy</label>
            <select class="settings-select" id="setting-password-policy">
              <option>Standard (8+ chars)</option>
              <option selected>Strong (12+ chars, mixed case, numbers)</option>
              <option>Enterprise (16+ chars, symbols required)</option>
            </select>
          </div>
          <div class="settings-field settings-field-toggle">
            <div>
              <div class="settings-label">Require Two-Factor Authentication</div>
              <div class="settings-hint">All users must set up 2FA before accessing the workspace</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-2fa" checked>
              <span class="toggle-track"></span>
            </label>
          </div>
          <div class="settings-field settings-field-toggle">
            <div>
              <div class="settings-label">Single Sign-On (SSO)</div>
              <div class="settings-hint">Use Aramco LDAP for authentication</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-sso" checked>
              <span class="toggle-track"></span>
            </label>
          </div>
        </div>

        <!-- Notifications -->
        <div class="settings-card">
          <div class="settings-card-title">Notifications</div>
          <div class="settings-field settings-field-toggle">
            <div>
              <div class="settings-label">Email Notifications</div>
              <div class="settings-hint">Send task assignments and mentions via email</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-email-notif" checked>
              <span class="toggle-track"></span>
            </label>
          </div>
          <div class="settings-field settings-field-toggle">
            <div>
              <div class="settings-label">Weekly Digest</div>
              <div class="settings-hint">Send a weekly summary every Sunday at 8:00 AM</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-weekly-digest" checked>
              <span class="toggle-track"></span>
            </label>
          </div>
          <div class="settings-field settings-field-toggle">
            <div>
              <div class="settings-label">Critical Alerts</div>
              <div class="settings-hint">Immediate notifications for P0 and critical incidents</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-critical-alerts" checked>
              <span class="toggle-track"></span>
            </label>
          </div>
        </div>

      </div>

      <div class="settings-save-row">
        <button class="btn btn-primary" id="settings-save-btn">Save Changes</button>
        <button class="btn btn-ghost" onclick="(window.AramcoFlow?.showToast||(() => {}))('Changes discarded','info')">Discard</button>
      </div>
    `;
  }

  // ─── Inject Styles ────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById('admin-module-styles')) return;
    const style = document.createElement('style');
    style.id = 'admin-module-styles';
    style.textContent = `
      /* ── Teams Grid ── */
      .admin-teams-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 16px;
        padding: 4px 0;
      }
      .admin-team-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-default);
        border-radius: var(--r-xl);
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        transition: border-color 150ms ease, box-shadow 150ms ease;
      }
      .admin-team-card:hover {
        border-color: var(--border-strong);
        box-shadow: var(--shadow-md);
      }
      .admin-team-card-top {
        display: flex;
        gap: 14px;
        align-items: flex-start;
      }
      .admin-team-info { flex: 1; }
      .admin-team-name {
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary);
        margin-bottom: 4px;
      }
      .admin-team-desc {
        font-size: 12px;
        color: var(--text-tertiary);
        line-height: 1.5;
      }
      .admin-team-meta {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .admin-team-stat {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--text-secondary);
      }
      .admin-team-health {}
      .admin-team-health-label {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: var(--text-secondary);
        margin-bottom: 6px;
      }
      .admin-health-bar-bg {
        height: 4px;
        background: var(--bg-hover);
        border-radius: var(--r-full);
        overflow: hidden;
      }
      .admin-health-bar-fill {
        height: 100%;
        border-radius: var(--r-full);
        transition: width 600ms var(--ease-out);
      }
      .admin-team-actions {
        display: flex;
        gap: 8px;
        padding-top: 4px;
        border-top: 1px solid var(--border-subtle);
      }

      /* ── Audit Log ── */
      .audit-filters {
        display: flex;
        gap: 8px;
        margin-bottom: 20px;
        flex-wrap: wrap;
      }
      .audit-filter-btn {
        padding: 5px 14px;
        border-radius: var(--r-full);
        border: 1px solid var(--border-default);
        background: transparent;
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: all 120ms ease;
        font-family: var(--font-body);
      }
      .audit-filter-btn:hover {
        border-color: var(--border-strong);
        color: var(--text-primary);
      }
      .audit-filter-btn.active {
        background: var(--accent);
        border-color: var(--accent);
        color: var(--accent-fg);
      }
      .audit-timeline {
        display: flex;
        flex-direction: column;
        gap: 0;
        position: relative;
      }
      .audit-entry {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 14px 16px;
        position: relative;
        border-bottom: 1px solid var(--border-subtle);
        transition: background 120ms ease;
      }
      .audit-entry:last-child { border-bottom: none; }
      .audit-entry:hover { background: var(--bg-hover); border-radius: var(--r-md); }
      .audit-timeline-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
        margin-top: 8px;
        margin-right: 2px;
      }
      .audit-body {
        flex: 1;
        min-width: 0;
      }
      .audit-text {
        font-size: 13px;
        color: var(--text-primary);
        line-height: 1.5;
      }
      .audit-time {
        font-size: 11px;
        color: var(--text-tertiary);
        margin-top: 3px;
      }
      .audit-type-chip {
        font-size: 10px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: var(--r-full);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        flex-shrink: 0;
        margin-top: 2px;
      }

      /* ── Settings ── */
      .admin-settings-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 16px;
        margin-bottom: 24px;
      }
      .settings-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-default);
        border-radius: var(--r-xl);
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .settings-card-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary);
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border-subtle);
      }
      .settings-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .settings-field-toggle {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }
      .settings-label {
        font-size: 12px;
        font-weight: 500;
        color: var(--text-secondary);
      }
      .settings-hint {
        font-size: 11px;
        color: var(--text-tertiary);
        margin-top: 2px;
        line-height: 1.4;
      }
      .settings-input, .settings-select {
        background: var(--bg-elevated);
        border: 1px solid var(--border-default);
        border-radius: var(--r-md);
        color: var(--text-primary);
        padding: 7px 10px;
        font-size: 13px;
        width: 100%;
        transition: border-color 120ms ease;
        font-family: var(--font-body);
      }
      .settings-input:focus, .settings-select:focus {
        outline: none;
        border-color: var(--accent);
      }
      .settings-select {
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23666' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 10px center;
        padding-right: 28px;
        cursor: pointer;
      }
      /* Toggle switch */
      .toggle-switch {
        display: flex;
        align-items: center;
        cursor: pointer;
        flex-shrink: 0;
      }
      .toggle-switch input { display: none; }
      .toggle-track {
        width: 36px;
        height: 20px;
        background: var(--bg-hover);
        border-radius: var(--r-full);
        position: relative;
        transition: background 200ms ease;
        border: 1px solid var(--border-default);
      }
      .toggle-track::after {
        content: '';
        position: absolute;
        width: 14px;
        height: 14px;
        background: var(--text-tertiary);
        border-radius: 50%;
        top: 2px;
        left: 2px;
        transition: transform 200ms var(--ease-spring), background 200ms ease;
      }
      .toggle-switch input:checked + .toggle-track {
        background: var(--accent);
        border-color: var(--accent);
      }
      .toggle-switch input:checked + .toggle-track::after {
        transform: translateX(16px);
        background: var(--accent-fg);
      }
      .settings-save-row {
        display: flex;
        gap: 10px;
        align-items: center;
        padding-top: 4px;
      }

      /* ── Edit User Modal ── */
      .admin-modal-overlay {
        position: fixed;
        inset: 0;
        background: oklch(0% 0 0 / 0.6);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: var(--z-modal);
        opacity: 0;
        pointer-events: none;
        transition: opacity 200ms ease;
      }
      .admin-modal-overlay.open {
        opacity: 1;
        pointer-events: all;
      }
      .admin-modal {
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--r-xl);
        width: 480px;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 64px);
        overflow-y: auto;
        box-shadow: var(--shadow-xl);
        transform: scale(0.96) translateY(8px);
        transition: transform 200ms var(--ease-spring);
      }
      .admin-modal-overlay.open .admin-modal {
        transform: scale(1) translateY(0);
      }
      .admin-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20px 20px 0;
      }
      .admin-modal-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--text-primary);
      }
      .admin-modal-close {
        width: 28px;
        height: 28px;
        border-radius: var(--r-md);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-tertiary);
        cursor: pointer;
        border: none;
        background: transparent;
        transition: background 120ms ease, color 120ms ease;
        font-family: var(--font-body);
      }
      .admin-modal-close:hover { background: var(--bg-hover); color: var(--text-primary); }
      .admin-modal-body { padding: 20px; }
      .admin-modal-user-header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 20px;
        padding: 16px;
        background: var(--bg-elevated);
        border-radius: var(--r-lg);
      }
      .admin-modal-avatar {
        width: 48px;
        height: 48px;
        border-radius: var(--r-lg);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        font-weight: 700;
        flex-shrink: 0;
        color: var(--accent-fg);
      }
      .admin-modal-user-name {
        font-size: 15px;
        font-weight: 600;
        color: var(--text-primary);
      }
      .admin-modal-user-email {
        font-size: 12px;
        color: var(--text-tertiary);
        margin-top: 2px;
      }
      .admin-form-field {
        margin-bottom: 14px;
      }
      .admin-form-label {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--text-secondary);
        margin-bottom: 6px;
      }
      .admin-form-input, .admin-form-select {
        width: 100%;
        background: var(--bg-elevated);
        border: 1px solid var(--border-default);
        border-radius: var(--r-md);
        color: var(--text-primary);
        padding: 8px 10px;
        font-size: 13px;
        transition: border-color 120ms ease;
        font-family: var(--font-body);
      }
      .admin-form-input:focus, .admin-form-select:focus {
        outline: none;
        border-color: var(--accent);
      }
      .admin-form-select {
        appearance: none;
        background-image: url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23666' stroke-width='1.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat: no-repeat;
        background-position: right 10px center;
        padding-right: 28px;
        cursor: pointer;
      }
      .admin-status-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 0;
        border-top: 1px solid var(--border-subtle);
        margin-top: 8px;
      }
      .admin-status-label {
        font-size: 13px;
        font-weight: 500;
        color: var(--text-primary);
      }
      .admin-status-sub {
        font-size: 11px;
        color: var(--text-tertiary);
        margin-top: 2px;
      }
      .admin-modal-footer {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        padding: 16px 20px;
        border-top: 1px solid var(--border-subtle);
      }

      /* ── Pagination active state ── */
      .admin-page-btn.active {
        background: var(--accent);
        color: var(--accent-fg);
        border-color: var(--accent);
      }
      .admin-page-btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }
    `;
    document.head.appendChild(style);
  }

  // ─── Render Section to .admin-main ───────────────────────────
  function renderSection(section) {
    const adminMain = document.querySelector('#view-admin .admin-main');
    if (!adminMain) return;

    let html = '';
    switch (section) {
      case 'users':    html = renderUsersSection(); break;
      case 'teams':    html = renderTeamsSection(); break;
      case 'roles':    html = renderRolesSection(); break;
      case 'audit':    html = renderAuditSection(); break;
      case 'settings': html = renderSettingsSection(); break;
      default: return;
    }

    adminMain.innerHTML = html;
    bindSectionEvents(section, adminMain);
  }

  // ─── Bind Section-Specific Events ────────────────────────────
  function bindSectionEvents(section, container) {
    if (section === 'users') {
      bindUsersEvents(container);
    } else if (section === 'teams') {
      bindTeamsEvents(container);
    } else if (section === 'roles') {
      bindRolesEvents(container);
    } else if (section === 'audit') {
      bindAuditEvents(container);
    } else if (section === 'settings') {
      bindSettingsEvents(container);
    }
  }

  function bindUsersEvents(container) {
    // Search
    const searchInput = container.querySelector('.admin-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        usersFilter = searchInput.value;
        usersPage = 1;
        reloadUsersTable(container);
      });
      // Keep focus after re-render by deferring
      searchInput.addEventListener('keydown', () => {
        // Prevent re-render on every keystroke from losing caret position
      });
    }

    // Invite User
    const inviteBtn = container.querySelector('#admin-invite-user-btn');
    if (inviteBtn) {
      inviteBtn.addEventListener('click', openInviteModal);
    }

    bindUserTableEvents(container);
    bindPaginationEvents(container);
  }

  function bindUserTableEvents(container) {
    // Edit buttons
    container.querySelectorAll('.admin-edit-user-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation(); // prevent app.js row action handler from firing
        const userId = btn.dataset.userId;
        const user = usersState.find(u => u.id === userId);
        if (user) openEditUserModal(user, container);
      });
    });

    // Toggle status buttons
    container.querySelectorAll('.admin-toggle-status-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const userId = btn.dataset.userId;
        const user = usersState.find(u => u.id === userId);
        if (!user) return;

        const row = btn.closest('.table-row');
        if (user.status === 'active') {
          user.status = 'inactive';
          btn.textContent = 'Enable';
          const dot = row?.querySelector('.status-dot');
          const statusText = dot?.nextElementSibling;
          if (dot) { dot.className = 'status-dot inactive'; }
          if (statusText) statusText.textContent = 'Inactive';
          toast(`${user.name} has been disabled`, 'warning');
        } else {
          user.status = 'active';
          btn.textContent = 'Disable';
          const dot = row?.querySelector('.status-dot');
          const statusText = dot?.nextElementSibling;
          if (dot) { dot.className = 'status-dot active'; }
          if (statusText) statusText.textContent = 'Active';
          toast(`${user.name} has been re-enabled`, 'success');
        }
      });
    });
  }

  function bindPaginationEvents(container) {
    container.querySelectorAll('.admin-page-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pg = btn.dataset.page;
        const filtered = usersState.filter(u =>
          `${u.name} ${u.email} ${u.dept}`.toLowerCase().includes(usersFilter.toLowerCase())
        );
        const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

        if (pg === 'prev') {
          usersPage = Math.max(1, usersPage - 1);
        } else if (pg === 'next') {
          usersPage = Math.min(totalPages, usersPage + 1);
        } else {
          usersPage = parseInt(pg, 10);
        }
        reloadUsersTable(container);
      });
    });
  }

  function reloadUsersTable(container) {
    // Re-render just the table body + footer (keep search input value)
    const adminMain = document.querySelector('#view-admin .admin-main');
    if (!adminMain) return;

    const oldSearch = usersFilter;
    adminMain.innerHTML = renderUsersSection();

    // Restore search input focus & value
    const newSearch = adminMain.querySelector('.admin-search');
    if (newSearch) {
      newSearch.value = oldSearch;
    }

    bindUsersEvents(adminMain);
  }

  function bindTeamsEvents(container) {
    const createBtn = container.querySelector('#admin-create-team-btn');
    if (createBtn) {
      createBtn.addEventListener('click', () => toast('Create Team — coming soon', 'info'));
    }
  }

  function bindRolesEvents(container) {
    const createBtn = container.querySelector('#admin-create-role-btn');
    if (createBtn) {
      createBtn.addEventListener('click', () => toast('Create Role — coming soon', 'info'));
    }
  }

  function bindAuditEvents(container) {
    container.querySelectorAll('.audit-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.audit-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const filter = btn.dataset.filter;
        const timeline = container.querySelector('#audit-timeline');
        if (!timeline) return;

        timeline.querySelectorAll('.audit-entry').forEach(entry => {
          if (filter === 'all') {
            entry.style.display = '';
          } else {
            entry.style.display = entry.dataset.type === filter ? '' : 'none';
          }
        });
      });
    });
  }

  function bindSettingsEvents(container) {
    const saveBtn = container.querySelector('#settings-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        toast('Settings saved successfully', 'success');
      });
    }
  }

  // ─── Edit User Modal ──────────────────────────────────────────
  function getOrCreateEditModal() {
    let overlay = document.getElementById('admin-edit-user-modal');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'admin-edit-user-modal';
    overlay.className = 'admin-modal-overlay';
    overlay.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
        <div class="admin-modal-header">
          <span class="admin-modal-title" id="edit-modal-title">Edit User</span>
          <button class="admin-modal-close" id="edit-modal-close-btn" aria-label="Close">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="admin-modal-body" id="edit-modal-body"></div>
        <div class="admin-modal-footer">
          <button class="btn btn-ghost btn-sm" id="edit-modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary btn-sm" id="edit-modal-save-btn">Save Changes</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Close on overlay click
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeEditModal();
    });

    // Close button
    overlay.querySelector('#edit-modal-close-btn').addEventListener('click', closeEditModal);
    overlay.querySelector('#edit-modal-cancel-btn').addEventListener('click', closeEditModal);

    // ESC key
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) closeEditModal();
    });

    return overlay;
  }

  function openEditUserModal(user, adminContainer) {
    const overlay = getOrCreateEditModal();
    const body = overlay.querySelector('#edit-modal-body');

    body.innerHTML = `
      <div class="admin-modal-user-header">
        <div class="admin-modal-avatar" style="background:${user.color}">${user.initials}</div>
        <div>
          <div class="admin-modal-user-name">${user.name}</div>
          <div class="admin-modal-user-email">${user.email}</div>
        </div>
      </div>

      <div class="admin-form-field">
        <label class="admin-form-label" for="edit-full-name">Full Name</label>
        <input id="edit-full-name" class="admin-form-input" type="text" value="${user.name}">
      </div>
      <div class="admin-form-field">
        <label class="admin-form-label" for="edit-email">Email</label>
        <input id="edit-email" class="admin-form-input" type="email" value="${user.email}">
      </div>
      <div class="admin-form-field">
        <label class="admin-form-label" for="edit-dept">Department</label>
        <select id="edit-dept" class="admin-form-select">
          ${['IT Operations','IT Infrastructure','Upstream Operations','HSE Compliance','Procurement'].map(d =>
            `<option ${d === user.dept ? 'selected' : ''}>${d}</option>`
          ).join('')}
        </select>
      </div>
      <div class="admin-form-field">
        <label class="admin-form-label" for="edit-role">Role</label>
        <select id="edit-role" class="admin-form-select">
          ${[
            { label: 'Super Admin',     cls: 'role-superadmin' },
            { label: 'Team Admin',      cls: 'role-admin'      },
            { label: 'Project Manager', cls: 'role-pm'         },
            { label: 'Member',          cls: 'role-member'     },
            { label: 'Viewer',          cls: 'role-viewer'     },
          ].map(r =>
            `<option value="${r.cls}" ${r.label === user.role ? 'selected' : ''}>${r.label}</option>`
          ).join('')}
        </select>
      </div>

      <div class="admin-status-toggle-row">
        <div>
          <div class="admin-status-label">Account Status</div>
          <div class="admin-status-sub">Inactive users cannot log in to the workspace</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="edit-status-toggle" ${user.status === 'active' ? 'checked' : ''}>
          <span class="toggle-track"></span>
        </label>
      </div>
    `;

    // Save handler
    const saveBtn = overlay.querySelector('#edit-modal-save-btn');
    // Remove old listener if any
    const newSaveBtn = saveBtn.cloneNode(true);
    saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);

    newSaveBtn.addEventListener('click', () => {
      const newName   = overlay.querySelector('#edit-full-name').value.trim();
      const newEmail  = overlay.querySelector('#edit-email').value.trim();
      const newDept   = overlay.querySelector('#edit-dept').value;
      const newRoleCls = overlay.querySelector('#edit-role').value;
      const isActive  = overlay.querySelector('#edit-status-toggle').checked;

      if (!newName || !newEmail) {
        toast('Name and email are required', 'error');
        return;
      }

      const roleMap = {
        'role-superadmin': 'Super Admin',
        'role-admin':      'Team Admin',
        'role-pm':         'Project Manager',
        'role-member':     'Member',
        'role-viewer':     'Viewer',
      };

      // Update state
      user.name      = newName;
      user.email     = newEmail;
      user.dept      = newDept;
      user.role      = roleMap[newRoleCls] || user.role;
      user.roleClass = newRoleCls;
      user.status    = isActive ? 'active' : 'inactive';

      // Update the table row in DOM
      const row = adminContainer.querySelector(`[data-user-id="${user.id}"]`);
      if (row) {
        const nameEl = row.querySelector('.user-name');
        const emailEl = row.querySelector('.user-email');
        const deptEl = row.cells[2];
        const roleEl = row.querySelector('.role-badge');
        const dotEl  = row.querySelector('.status-dot');
        const statusTextEl = dotEl?.nextElementSibling;
        const toggleBtn = row.querySelector('.admin-toggle-status-btn');

        if (nameEl) nameEl.textContent = newName;
        if (emailEl) emailEl.textContent = newEmail;
        if (deptEl) deptEl.textContent = newDept;
        if (roleEl) {
          roleEl.textContent = user.role;
          roleEl.className = `role-badge ${newRoleCls}`;
        }
        if (dotEl) dotEl.className = `status-dot ${user.status}`;
        if (statusTextEl) statusTextEl.textContent = isActive ? 'Active' : 'Inactive';
        if (toggleBtn) toggleBtn.textContent = isActive ? 'Disable' : 'Enable';
      }

      closeEditModal();
      toast(`${newName} updated successfully`, 'success');
    });

    // Open
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeEditModal() {
    const overlay = document.getElementById('admin-edit-user-modal');
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  // ─── Invite User Modal ────────────────────────────────────────
  function getOrCreateInviteModal() {
    let overlay = document.getElementById('admin-invite-user-modal');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'admin-invite-user-modal';
    overlay.className = 'admin-modal-overlay';
    overlay.innerHTML = `
      <div class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="invite-modal-title">
        <div class="admin-modal-header">
          <span class="admin-modal-title" id="invite-modal-title">Invite User</span>
          <button class="admin-modal-close" id="invite-modal-close-btn" aria-label="Close">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="admin-modal-body">
          <p style="font-size:13px;color:var(--text-secondary);margin-bottom:20px;line-height:1.5">
            Invite a new member to the AramcoFlow workspace. They will receive an email with instructions to set up their account.
          </p>
          <div class="admin-form-field">
            <label class="admin-form-label" for="invite-email">Email Address</label>
            <input id="invite-email" class="admin-form-input" type="email" placeholder="name@aramco.com">
            <div style="font-size:11px;color:var(--text-tertiary);margin-top:4px">Must be an @aramco.com email address</div>
          </div>
          <div class="admin-form-field">
            <label class="admin-form-label" for="invite-role">Role</label>
            <select id="invite-role" class="admin-form-select">
              <option value="role-viewer">Viewer</option>
              <option value="role-member" selected>Member</option>
              <option value="role-pm">Project Manager</option>
              <option value="role-admin">Team Admin</option>
              <option value="role-superadmin">Super Admin</option>
            </select>
          </div>
          <div class="admin-form-field">
            <label class="admin-form-label" for="invite-dept">Department</label>
            <select id="invite-dept" class="admin-form-select">
              <option>IT Operations</option>
              <option>IT Infrastructure</option>
              <option>Upstream Operations</option>
              <option>HSE Compliance</option>
              <option>Procurement</option>
            </select>
          </div>
        </div>
        <div class="admin-modal-footer">
          <button class="btn btn-ghost btn-sm" id="invite-modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary btn-sm" id="invite-modal-send-btn">Send Invitation</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('click', e => { if (e.target === overlay) closeInviteModal(); });
    overlay.querySelector('#invite-modal-close-btn').addEventListener('click', closeInviteModal);
    overlay.querySelector('#invite-modal-cancel-btn').addEventListener('click', closeInviteModal);
    overlay.querySelector('#invite-modal-send-btn').addEventListener('click', () => {
      const email = overlay.querySelector('#invite-email').value.trim();
      if (!email) { toast('Please enter an email address', 'error'); return; }
      if (!email.endsWith('@aramco.com')) { toast('Email must end with @aramco.com', 'error'); return; }
      closeInviteModal();
      toast(`Invitation sent to ${email}`, 'success');
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && overlay.classList.contains('open')) closeInviteModal();
    });

    return overlay;
  }

  function openInviteModal() {
    const overlay = getOrCreateInviteModal();
    // Reset form
    const emailInput = overlay.querySelector('#invite-email');
    if (emailInput) emailInput.value = '';
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (emailInput) setTimeout(() => emailInput.focus(), 50);
  }

  function closeInviteModal() {
    const overlay = document.getElementById('admin-invite-user-modal');
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  // ─── Admin Nav Interception ────────────────────────────────────
  // app.js has a listener that fires on .admin-nav-item clicks and shows
  // a "coming soon" toast. We add a second listener that also fires and
  // handles the actual section switching. Both will run — that's fine.
  function bindAdminNav() {
    document.addEventListener('click', e => {
      const navItem = e.target.closest('.admin-nav-item[data-admin]');
      if (!navItem) return;

      // Only act when admin view is visible
      const adminView = document.getElementById('view-admin');
      if (!adminView || !adminView.classList.contains('active')) return;

      const section = navItem.dataset.admin;
      renderSection(section);
    });
  }

  // ─── Initialize ───────────────────────────────────────────────
  function init() {
    injectStyles();
    bindAdminNav();

    // When the admin view becomes active, render the Users section
    // (which is the default active tab in the HTML)
    const adminView = document.getElementById('view-admin');
    if (!adminView) return;

    const observer = new MutationObserver(mutations => {
      mutations.forEach(m => {
        if (m.target === adminView && adminView.classList.contains('active')) {
          // Find the active admin nav item
          const activeNav = adminView.querySelector('.admin-nav-item.active');
          const section = activeNav?.dataset.admin || 'users';
          // Only render if admin-main is still showing default static HTML
          // (i.e., hasn't been dynamically populated yet, or we switched back)
          renderSection(section);
        }
      });
    });

    observer.observe(adminView, { attributes: true, attributeFilter: ['class'] });

    // Also handle nav-item nav.active switching from app.js side:
    // When showView('admin') is called, it adds .active to #view-admin.
    // Our MutationObserver above will catch that and render the right section.

    // If admin view is already active on load, render immediately
    if (adminView.classList.contains('active')) {
      const activeNav = adminView.querySelector('.admin-nav-item.active');
      renderSection(activeNav?.dataset.admin || 'users');
    }
  }

  // Run when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ─── Public API ───────────────────────────────────────────────
  window.AramcoAdmin = {
    renderSection,
    openEditUserModal,
    openInviteModal,
    usersState,
  };

})();
