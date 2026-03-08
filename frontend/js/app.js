/* ============================================================
   ARAMCOFLOW — APPLICATION JAVASCRIPT
   Vanilla JS SPA — Navigation, Kanban DnD, Modals, Palette
   ============================================================ */

'use strict';

// ─── State ───────────────────────────────────────────────────
const state = {
  currentView: 'dashboard',
  theme: 'dark',
  notifOpen: false,
  paletteOpen: false,
  taskModalOpen: false,
  dragSrc: null,
  paletteIdx: -1,
};

// ─── DOM refs ─────────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  bindLogin();
  bindNavigation();
  bindSidebarToggle();
  bindThemeToggle();
  bindCommandPalette();
  bindNotifications();
  bindTaskModal();
  bindKanban();
  bindFilterChips();
  bindSpotlightCards();
  bindChecklistInteractions();
  bindUserMenu();
});

// ─── LOGIN ────────────────────────────────────────────────────
function bindLogin() {
  const form = $('#login-form');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const btn = form.querySelector('.login-submit');
    btn.textContent = 'Signing in...';
    btn.disabled = true;

    setTimeout(() => {
      $('#screen-login').classList.remove('active');
      $('#screen-login').classList.add('hidden');
      $('#app-shell').classList.remove('hidden');
      showView('dashboard');
      showToast('Welcome back, Feras', 'success');
    }, 900);
  });
}

// ─── NAVIGATION ───────────────────────────────────────────────
function showView(viewId) {
  state.currentView = viewId;

  // Hide all views
  $$('.view').forEach(v => v.classList.remove('active'));

  // Show target
  const target = $(`#view-${viewId}`);
  if (target) {
    target.classList.add('active');
    // Animate in
    target.style.opacity = '0';
    target.style.transform = 'translateY(8px)';
    requestAnimationFrame(() => {
      target.style.transition = 'opacity 200ms ease, transform 200ms ease';
      target.style.opacity = '';
      target.style.transform = '';
    });
  }

  // Update nav items
  $$('.nav-item[data-view]').forEach(item => {
    item.classList.toggle('active', item.dataset.view === viewId);
  });

  // Update breadcrumb
  const labels = {
    dashboard: 'Dashboard',
    kanban: 'Upstream Operations / Operations Board',
    backlog: 'Upstream Operations / Work Queue',
    sprints: 'Upstream Operations / Campaigns',
    roadmap: 'Upstream Operations / Roadmap',
    reports: 'Upstream Operations / Reports',
    calendar: 'Upstream Operations / Calendar',
    wiki: 'SOPs / Emergency Response Protocol',
    admin: 'Admin Panel / Users',
    profile: 'Account / My Profile',
  };
  const bc = $('#breadcrumb');
  if (bc) {
    const parts = (labels[viewId] || viewId).split(' / ');
    bc.innerHTML = parts.map((p, i) =>
      i < parts.length - 1
        ? `<span class="bc-item bc-link">${p}</span><span class="bc-sep">›</span>`
        : `<span class="bc-item">${p}</span>`
    ).join('');
  }
}

function bindNavigation() {
  // Sidebar nav items
  document.addEventListener('click', e => {
    const navItem = e.target.closest('.nav-item[data-view]');
    if (navItem) {
      showView(navItem.dataset.view);
      return;
    }

    // Dashboard task rows → open modal
    const taskRow = e.target.closest('.task-row[data-task-id]');
    if (taskRow) {
      openTaskModal();
      return;
    }

    // Kanban cards → open modal
    const kanbanCard = e.target.closest('.task-card');
    if (kanbanCard && !state.dragSrc) {
      openTaskModal(kanbanCard.dataset.taskId);
      return;
    }

    // new-task-btn / kanban-new-task
    if (e.target.id === 'new-task-btn' || e.target.id === 'kanban-new-task') {
      openTaskModal(null, true);
      return;
    }
  });
}

// ─── SIDEBAR TOGGLE ───────────────────────────────────────────
function bindSidebarToggle() {
  const toggle = $('#sidebar-toggle');
  const shell = $('#app-shell');
  if (!toggle || !shell) return;

  toggle.addEventListener('click', () => {
    shell.classList.toggle('collapsed');
  });
}

// ─── THEME ────────────────────────────────────────────────────
function bindThemeToggle() {
  const btn = $('#theme-toggle');
  if (!btn) return;

  btn.addEventListener('click', () => {
    const html = document.documentElement;
    const isDark = html.dataset.theme === 'dark';
    html.dataset.theme = isDark ? 'light' : 'dark';
    state.theme = isDark ? 'light' : 'dark';

    // Swap icon
    btn.innerHTML = isDark
      ? `<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4" stroke="currentColor" stroke-width="1.3"/><path d="M8 2V1M8 15v-1M2 8H1M15 8h-1M4.22 4.22l-.7-.7M12.48 12.48l-.7-.7M4.22 11.78l-.7.7M12.48 3.52l-.7.7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" class="icon-moon"><path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6.5 6.5 0 1 0 7 7z" stroke="currentColor" stroke-width="1.3"/></svg>`;

    showToast(`Switched to ${isDark ? 'light' : 'dark'} mode`, 'info');
  });
}

// ─── COMMAND PALETTE ──────────────────────────────────────────
function bindCommandPalette() {
  const trigger = $('#search-trigger');
  const overlay = $('#command-palette');
  const input = $('#palette-input');

  if (!overlay) return;

  // Open
  function openPalette() {
    overlay.classList.remove('hidden');
    overlay.classList.add('active');
    state.paletteOpen = true;
    state.paletteIdx = 0;
    input.value = '';
    input.focus();
    highlightPaletteItem(0);
  }

  // Close
  function closePalette() {
    overlay.classList.remove('active');
    setTimeout(() => overlay.classList.add('hidden'), 150);
    state.paletteOpen = false;
    state.paletteIdx = -1;
  }

  if (trigger) trigger.addEventListener('click', openPalette);

  // Keyboard shortcut
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      state.paletteOpen ? closePalette() : openPalette();
      return;
    }
    if (e.key === 'Escape' && state.paletteOpen) {
      closePalette();
      return;
    }
    // Arrow navigation
    if (state.paletteOpen) {
      const items = $$('.palette-item', overlay);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.paletteIdx = Math.min(state.paletteIdx + 1, items.length - 1);
        highlightPaletteItem(state.paletteIdx);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.paletteIdx = Math.max(state.paletteIdx - 1, 0);
        highlightPaletteItem(state.paletteIdx);
      } else if (e.key === 'Enter') {
        const active = $$('.palette-item.active', overlay)[0];
        if (active) { executePaletteAction(active); closePalette(); }
      }
    }
  });

  // Click outside
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closePalette();
  });

  // Click item
  overlay.addEventListener('click', e => {
    const item = e.target.closest('.palette-item');
    if (item) { executePaletteAction(item); closePalette(); }
  });

  // Live filter
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase().trim();
    filterPaletteItems(q);
  });
}

function highlightPaletteItem(idx) {
  const items = $$('.palette-item');
  items.forEach((item, i) => item.classList.toggle('active', i === idx));
  const active = items[idx];
  if (active) active.scrollIntoView({ block: 'nearest' });
}

function filterPaletteItems(q) {
  if (!q) {
    $$('.palette-item').forEach(item => item.style.display = '');
    $$('.palette-group').forEach(g => g.style.display = '');
    return;
  }
  $$('.palette-item').forEach(item => {
    const text = item.textContent.toLowerCase();
    item.style.display = text.includes(q) ? '' : 'none';
  });
  $$('.palette-group').forEach(g => {
    const visible = $$('.palette-item', g).some(i => i.style.display !== 'none');
    g.style.display = visible ? '' : 'none';
  });
  // Reset idx
  const first = $$('.palette-item').find(i => i.style.display !== 'none');
  if (first) {
    $$('.palette-item').forEach(i => i.classList.remove('active'));
    first.classList.add('active');
  }
}

function executePaletteAction(item) {
  const action = item.dataset.action;
  switch (action) {
    case 'goto-dashboard': showView('dashboard'); break;
    case 'goto-kanban': showView('kanban'); break;
    case 'goto-backlog': showView('backlog'); break;
    case 'goto-sprints': showView('sprints'); break;
    case 'goto-roadmap': showView('roadmap'); break;
    case 'goto-reports': showView('reports'); break;
    case 'goto-calendar': showView('calendar'); break;
    case 'goto-wiki': showView('wiki'); break;
    case 'goto-admin': showView('admin'); break;
    case 'open-task': openTaskModal(); break;
    case 'new-task': openTaskModal(null, true); break;
    case 'new-wiki': showView('wiki'); showToast('New page created', 'success'); break;
    case 'toggle-theme': $('#theme-toggle').click(); break;
    default: break;
  }
}

// ─── NOTIFICATIONS ────────────────────────────────────────────
function bindNotifications() {
  const toggle = $('#notif-toggle');
  const panel = $('#notif-panel');
  const markAll = $('#mark-all-read');
  const badge = $('.notif-badge');

  if (!toggle || !panel) return;

  toggle.addEventListener('click', e => {
    e.stopPropagation();
    state.notifOpen = !state.notifOpen;
    panel.classList.toggle('open', state.notifOpen);
    panel.classList.toggle('hidden', !state.notifOpen);
  });

  document.addEventListener('click', e => {
    if (state.notifOpen && !panel.contains(e.target) && e.target !== toggle) {
      state.notifOpen = false;
      panel.classList.remove('open');
      panel.classList.add('hidden');
    }
  });

  if (markAll) {
    markAll.addEventListener('click', () => {
      $$('.notif-item.unread').forEach(item => item.classList.remove('unread'));
      $$('.unread-dot').forEach(dot => dot.remove());
      if (badge) badge.textContent = '0';
      badge.style.display = 'none';
      showToast('All notifications marked as read', 'success');
    });
  }

  // Individual notif click
  panel.addEventListener('click', e => {
    const item = e.target.closest('.notif-item');
    if (item && item.classList.contains('unread')) {
      item.classList.remove('unread');
      const dot = item.querySelector('.unread-dot');
      if (dot) dot.remove();
      const unreadCount = $$('.notif-item.unread').length;
      if (badge) {
        badge.textContent = unreadCount;
        if (unreadCount === 0) badge.style.display = 'none';
      }
    }
  });
}

// ─── TASK MODAL ───────────────────────────────────────────────
function openTaskModal(taskId = null, isNew = false) {
  const modal = $('#task-modal');
  if (!modal) return;

  state.taskModalOpen = true;
  modal.classList.remove('hidden');
  modal.classList.add('active');

  // Animate in
  const inner = modal.querySelector('.modal');
  if (inner) {
    inner.style.opacity = '0';
    inner.style.transform = 'scale(0.96) translateY(8px)';
    requestAnimationFrame(() => {
      inner.style.transition = 'opacity 200ms ease, transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)';
      inner.style.opacity = '';
      inner.style.transform = '';
    });
  }

  document.body.style.overflow = 'hidden';
}

function closeTaskModal() {
  const modal = $('#task-modal');
  if (!modal) return;

  const inner = modal.querySelector('.modal');
  if (inner) {
    inner.style.transition = 'opacity 150ms ease, transform 150ms ease';
    inner.style.opacity = '0';
    inner.style.transform = 'scale(0.97)';
  }
  setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('active');
    state.taskModalOpen = false;
    document.body.style.overflow = '';
    if (inner) { inner.style.opacity = ''; inner.style.transform = ''; }
  }, 150);
}

function bindTaskModal() {
  const closeBtn = $('#task-modal-close');
  const overlay = $('#task-modal');

  if (closeBtn) closeBtn.addEventListener('click', closeTaskModal);
  if (overlay) {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeTaskModal();
    });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.taskModalOpen) closeTaskModal();
  });
}

// ─── CHECKLIST INTERACTIONS ───────────────────────────────────
function bindChecklistInteractions() {
  document.addEventListener('change', e => {
    const checkbox = e.target.closest('.checklist-item input[type="checkbox"]');
    if (!checkbox) return;

    // Update progress bar
    const container = e.target.closest('.task-checklist');
    if (!container) return;

    const items = $$('.checklist-item input[type="checkbox"]', container);
    const checked = items.filter(i => i.checked).length;
    const pct = Math.round((checked / items.length) * 100);

    const bar = container.querySelector('.checklist-progress-fill');
    const text = container.querySelector('.checklist-progress-text');
    if (bar) bar.style.width = `${pct}%`;
    if (text) text.textContent = `${checked} / ${items.length}`;

    // Strikethrough toggle
    const label = e.target.nextElementSibling;
    if (label) {
      label.classList.toggle('checked-text', checkbox.checked);
    }
  });

  // Add checklist item
  document.addEventListener('click', e => {
    if (e.target.classList.contains('checklist-add-btn')) {
      const container = e.target.closest('.task-checklist');
      const itemsEl = container.querySelector('.checklist-items');
      const newItem = document.createElement('label');
      newItem.className = 'checklist-item';
      newItem.innerHTML = `<input type="checkbox"> <span contenteditable="true" class="checklist-editable" placeholder="New item...">New item</span>`;
      itemsEl.appendChild(newItem);
      const span = newItem.querySelector('span');
      span.focus();
      const range = document.createRange();
      range.selectNodeContents(span);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
    }
  });
}

// ─── KANBAN DnD ───────────────────────────────────────────────
function bindKanban() {
  const board = $('#kanban-board');
  if (!board) return;

  setupDragAndDrop();
  bindFilterChips();
}

function setupDragAndDrop() {
  document.addEventListener('dragstart', e => {
    const card = e.target.closest('.task-card');
    if (!card) return;

    state.dragSrc = card;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.taskId);

    // Create ghost
    setTimeout(() => {
      if (state.dragSrc) state.dragSrc.style.opacity = '0.4';
    }, 0);
  });

  document.addEventListener('dragend', e => {
    const card = e.target.closest('.task-card');
    if (!card) return;
    card.classList.remove('dragging');
    card.style.opacity = '';
    state.dragSrc = null;

    // Clean all drag-over states
    $$('.col-cards').forEach(col => col.classList.remove('drag-over'));
    $$('.drop-placeholder').forEach(p => p.remove());
  });

  document.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const col = e.target.closest('.col-cards');
    if (!col || !state.dragSrc) return;

    // Remove old drag-over states
    $$('.col-cards').forEach(c => c.classList.remove('drag-over'));
    col.classList.add('drag-over');

    // Show placeholder
    $$('.drop-placeholder').forEach(p => p.remove());
    const afterEl = getDragAfterElement(col, e.clientY);
    const placeholder = createPlaceholder();
    if (afterEl == null) {
      col.appendChild(placeholder);
    } else {
      col.insertBefore(placeholder, afterEl);
    }
  });

  document.addEventListener('dragleave', e => {
    const col = e.target.closest('.col-cards');
    if (!col) return;
    // Only remove if leaving the column entirely
    if (!col.contains(e.relatedTarget)) {
      col.classList.remove('drag-over');
      $$('.drop-placeholder').forEach(p => p.remove());
    }
  });

  document.addEventListener('drop', e => {
    e.preventDefault();
    const col = e.target.closest('.col-cards');
    if (!col || !state.dragSrc) return;

    col.classList.remove('drag-over');
    $$('.drop-placeholder').forEach(p => p.remove());

    const afterEl = getDragAfterElement(col, e.clientY);
    if (afterEl == null) {
      col.appendChild(state.dragSrc);
    } else {
      col.insertBefore(state.dragSrc, afterEl);
    }

    // Update col data attribute
    const colId = col.id.replace('col-', '');
    state.dragSrc.dataset.col = colId;

    // Done column styling
    if (colId === 'done') {
      state.dragSrc.classList.add('done');
    } else {
      state.dragSrc.classList.remove('done');
    }

    // Update column counts
    updateColCounts();

    const colName = col.closest('.kanban-col')?.querySelector('.col-title')?.textContent || colId;
    showToast(`Task moved to ${colName}`, 'success');
  });
}

function getDragAfterElement(container, y) {
  const cards = $$('.task-card:not(.dragging)', container);
  return cards.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) {
      return { offset, element: child };
    }
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function createPlaceholder() {
  const p = document.createElement('div');
  p.className = 'drop-placeholder';
  return p;
}

function updateColCounts() {
  $$('.kanban-col').forEach(col => {
    const cards = $$('.task-card', col).length;
    const countEl = col.querySelector('.col-count');
    if (countEl) countEl.textContent = cards;
  });
}

// ─── FILTER CHIPS ─────────────────────────────────────────────
function bindFilterChips() {
  document.addEventListener('click', e => {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;

    const group = chip.closest('.filter-row');
    if (group) {
      $$('.filter-chip', group).forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
    }

    const filter = chip.textContent.trim();
    filterKanbanCards(filter);
  });
}

function filterKanbanCards(filter) {
  const cards = $$('.task-card');
  cards.forEach(card => {
    if (filter === 'All') {
      card.style.display = '';
      return;
    }
    if (filter === 'My Tasks') {
      const hasFA = card.querySelector('.avatar-xs') && card.querySelector('.avatar-xs').textContent === 'FA';
      card.style.display = hasFA ? '' : 'none';
    } else if (filter === 'Critical') {
      const rail = card.querySelector('.card-priority-rail');
      const isCritical = rail && rail.style.background === 'var(--status-critical)';
      card.style.display = isCritical ? '' : 'none';
    } else if (filter === 'Unassigned') {
      const hasAvatar = card.querySelector('.avatar-xs');
      card.style.display = !hasAvatar ? '' : 'none';
    } else {
      card.style.display = '';
    }
  });
  updateColCounts();
}

// ─── SPOTLIGHT EFFECT ─────────────────────────────────────────
function bindSpotlightCards() {
  $$('.stat-card, .widget, .team-card').forEach(card => {
    card.classList.add('spotlight-card');

    card.addEventListener('mousemove', e => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    });
  });
}

// ─── TOAST SYSTEM ─────────────────────────────────────────────
function showToast(message, type = 'info') {
  const container = $('#toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <div class="toast-icon">${getToastIcon(type)}</div>
    <div class="toast-message">${message}</div>
    <button class="toast-close" aria-label="Dismiss">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
    </button>
  `;

  container.appendChild(toast);

  // Close button
  toast.querySelector('.toast-close').addEventListener('click', () => dismissToast(toast));

  // Auto-dismiss
  setTimeout(() => dismissToast(toast), 4000);
}

function dismissToast(toast) {
  toast.classList.add('removing');
  setTimeout(() => toast.remove(), 200);
}

function getToastIcon(type) {
  const icons = {
    success: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 7l2 2 3-3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    error:   `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.3"/><path d="M7 4v3M7 8.5v.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    info:    `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="currentColor" stroke-width="1.3"/><path d="M7 6v4M7 4.5v.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    warning: `<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 2L13 12H1L7 2z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M7 6v2.5M7 10v.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`,
  };
  return icons[type] || icons.info;
}

// ─── SPRINT TABS ──────────────────────────────────────────────
document.addEventListener('click', e => {
  const tab = e.target.closest('.sprint-tab');
  if (!tab) return;
  const id = tab.dataset.sprintTab;
  $$('.sprint-tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  $$('.sprint-panel').forEach(p => p.classList.add('hidden'));
  const panel = $(`#sprint-panel-${id}`);
  if (panel) panel.classList.remove('hidden');
});

// ─── REPORT TABS ──────────────────────────────────────────────
document.addEventListener('click', e => {
  const tab = e.target.closest('.report-tab');
  if (!tab) return;
  const id = tab.dataset.reportTab;
  $$('.report-tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  $$('.report-panel').forEach(p => p.classList.add('hidden'));
  const panel = $(`#report-panel-${id}`);
  if (panel) panel.classList.remove('hidden');
});

// ─── ISSUE TYPE BTN ───────────────────────────────────────────
document.addEventListener('click', e => {
  const btn = e.target.closest('.itype-btn');
  if (!btn || !btn.closest('.issue-type-row')) return;
  $$('.itype-btn', btn.closest('.issue-type-row')).forEach(b => b.classList.remove('itype-btn-active'));
  btn.classList.add('itype-btn-active');
});

// ─── BACKLOG — click issue row to open modal ───────────────────
document.addEventListener('click', e => {
  const issueTitle = e.target.closest('.issue-title-text[data-task-id], .sprint-mini-issue[data-task-id], .issue-row[data-task-id]');
  if (!issueTitle) return;
  if (state.taskModalOpen) return;
  openTaskModal(issueTitle.dataset.taskId);
});

// ─── SPRINT CHEVRON ───────────────────────────────────────────
document.addEventListener('click', e => {
  const btn = e.target.closest('.sprint-chevron-btn');
  if (!btn) return;
  const sprint = btn.closest('.backlog-sprint');
  const issues = sprint?.querySelector('.sprint-issues');
  if (!issues) return;
  const collapsed = issues.style.display === 'none';
  issues.style.display = collapsed ? '' : 'none';
  btn.style.transform = collapsed ? '' : 'rotate(-90deg)';
});

// ─── ADMIN NAV ────────────────────────────────────────────────
document.addEventListener('click', e => {
  const adminNav = e.target.closest('.admin-nav-item');
  if (!adminNav) return;
  $$('.admin-nav-item').forEach(n => n.classList.remove('active'));
  adminNav.classList.add('active');
});

// ─── WIKI TREE ────────────────────────────────────────────────
document.addEventListener('click', e => {
  const treeItem = e.target.closest('.tree-item');
  if (!treeItem || !e.target.closest('#view-wiki')) return;

  $$('.tree-item').forEach(i => i.classList.remove('active'));
  treeItem.classList.add('active');

  // Toggle expand/collapse if has chevron
  const chevron = treeItem.querySelector('.tree-chevron');
  if (chevron) {
    treeItem.classList.toggle('expanded');
    const nextSibling = treeItem.nextElementSibling;
    if (nextSibling && nextSibling.classList.contains('tree-children')) {
      nextSibling.style.display = treeItem.classList.contains('expanded') ? '' : 'none';
    }
  }
});

// ─── TABLE ROW HOVER ──────────────────────────────────────────
document.addEventListener('mouseover', e => {
  const row = e.target.closest('.table-row');
  if (row) {
    const actions = row.querySelector('.row-actions');
    if (actions) actions.style.opacity = '1';
  }
});

document.addEventListener('mouseout', e => {
  const row = e.target.closest('.table-row');
  if (row && !row.contains(e.relatedTarget)) {
    const actions = row.querySelector('.row-actions');
    if (actions) actions.style.opacity = '0';
  }
});

// ─── TABLE ROW ACTIONS ────────────────────────────────────────
document.addEventListener('click', e => {
  const btn = e.target.closest('.row-action-btn');
  if (!btn) return;
  const action = btn.textContent.trim();
  // Let feature-admin.js handle Edit — it will intercept first
  // For Disable/Enable just show toast here as fallback
  if (action === 'Edit') return; // handled by feature-admin.js
  const row = btn.closest('.table-row');
  const name = row?.querySelector('.user-name')?.textContent || 'User';
  showToast(`${action}: ${name}`, action === 'Disable' ? 'warning' : 'success');
});

// ─── STAGGER ENTRANCE ─────────────────────────────────────────
function staggerEntrance(selector, delay = 60) {
  $$(selector).forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(16px)';
    setTimeout(() => {
      el.style.transition = `opacity 300ms ease, transform 300ms cubic-bezier(0.16, 1, 0.3, 1)`;
      el.style.opacity = '';
      el.style.transform = '';
    }, i * delay);
  });
}

// Run stagger on view change
const viewObserver = new MutationObserver(mutations => {
  mutations.forEach(m => {
    if (m.target.classList.contains('active') && m.type === 'attributes') {
      const view = m.target.id;
      if (view === 'view-dashboard') {
        staggerEntrance('#view-dashboard .stat-card', 60);
        staggerEntrance('#view-dashboard .widget', 80);
      } else if (view === 'view-kanban') {
        staggerEntrance('#view-kanban .task-card', 40);
      } else if (view === 'view-admin') {
        staggerEntrance('#view-admin .table-row', 50);
      } else if (view === 'view-backlog') {
        staggerEntrance('#view-backlog .backlog-sprint', 70);
      } else if (view === 'view-sprints') {
        staggerEntrance('#view-sprints .sprint-kpi-card', 60);
      } else if (view === 'view-roadmap') {
        staggerEntrance('#view-roadmap .gantt-row', 50);
      } else if (view === 'view-reports') {
        staggerEntrance('#view-reports .insight-card', 60);
      } else if (view === 'view-calendar') {
        staggerEntrance('#view-calendar .cal-cell', 15);
      }
    }
  });
});

$$('.view').forEach(v => {
  viewObserver.observe(v, { attributes: true, attributeFilter: ['class'] });
});

// ─── PAGE VISIBILITY / GLOBAL SHORTCUTS ───────────────────────
document.addEventListener('keydown', e => {
  if (state.paletteOpen || state.taskModalOpen) return;

  // Shortcut: G + key
  if (e.key === 'g') {
    window._lastKey = 'g';
    window._keyTimeout = setTimeout(() => { window._lastKey = null; }, 800);
    return;
  }

  if (window._lastKey === 'g') {
    clearTimeout(window._keyTimeout);
    window._lastKey = null;
    switch (e.key) {
      case 'd': showView('dashboard'); break;
      case 'k': showView('kanban'); break;
      case 'b': showView('backlog'); break;
      case 's': showView('sprints'); break;
      case 'r': showView('roadmap'); break;
      case 'p': showView('reports'); break;
      case 'l': showView('calendar'); break;
      case 'w': showView('wiki'); break;
      case 'a': showView('admin'); break;
    }
  }

  // C = create new task
  if (e.key === 'c' && !e.metaKey && !e.ctrlKey && document.activeElement.tagName === 'BODY') {
    openTaskModal(null, true);
  }
});

// ─── INITIAL LOAD ANIMATION ───────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Nothing to do on load (app starts at login screen)
});

// ─── DASHBOARD BUTTONS ─────────────────────────────────────────
document.addEventListener('click', e => {
  // "View all" in My Work Orders widget
  if (e.target.closest('.widget') && e.target.textContent.trim() === 'View all') {
    const widget = e.target.closest('.widget');
    const title = widget.querySelector('.widget-title')?.textContent || '';
    if (title.includes('Work Orders')) showView('kanban');
    else if (title.includes('Activity')) showView('kanban');
    else showView('kanban');
    return;
  }

  // "Manage" button in Teams Overview
  if (e.target.textContent.trim() === 'Manage' && e.target.closest('.widget')) {
    showView('admin');
    return;
  }

  // Export button
  if (e.target.textContent.trim() === 'Export' && e.target.closest('.view-header')) {
    showToast('Generating report... Download will start shortly', 'info');
    return;
  }

  // Campaign Settings button
  if (e.target.textContent.trim() === 'Campaign Settings') {
    showToast('Campaign settings — configure sprint defaults', 'info');
    return;
  }

  // + New Campaign button (in header)
  if (e.target.textContent.trim() === '+ New Campaign' && e.target.closest('.view-header')) {
    openNewCampaignModal();
    return;
  }

  // + New Campaign in backlog unscheduled section
  if (e.target.textContent.trim() === '+ New Campaign' && e.target.closest('.backlog-sprint')) {
    openNewCampaignModal();
    return;
  }

  // Close Campaign
  if (e.target.textContent.trim() === 'Close Campaign') {
    const sprint = e.target.closest('.backlog-sprint');
    const name = sprint?.querySelector('.sprint-name')?.textContent || 'Campaign';
    if (confirm(`Close "${name}"? This will move all incomplete issues to backlog.`)) {
      const badge = sprint?.querySelector('.sprint-badge');
      if (badge) { badge.textContent = 'Closed'; badge.className = 'sprint-badge sprint-planned'; }
      showToast(`${name} closed`, 'success');
    }
    return;
  }

  // Launch Campaign
  if (e.target.textContent.trim() === 'Launch Campaign') {
    const sprint = e.target.closest('.backlog-sprint');
    const name = sprint?.querySelector('.sprint-name')?.textContent || 'Campaign';
    if (confirm(`Launch "${name}"?`)) {
      const badge = sprint?.querySelector('.sprint-badge');
      if (badge) { badge.textContent = 'Active'; badge.className = 'sprint-badge sprint-active'; }
      e.target.textContent = 'Close Campaign';
      showToast(`${name} launched!`, 'success');
    }
    return;
  }

  // Edit Campaign
  if (e.target.textContent.trim() === 'Edit Campaign') {
    const sprint = e.target.closest('.backlog-sprint');
    const name = sprint?.querySelector('.sprint-name')?.textContent || 'Campaign';
    showToast(`Editing: ${name}`, 'info');
    return;
  }

  // Forgot password link
  if (e.target.classList.contains('login-forgot')) {
    e.preventDefault();
    showToast('Password reset email sent to your registered address', 'success');
    return;
  }
});

// ─── KANBAN COLUMN ADD (+) ──────────────────────────────────────
document.addEventListener('click', e => {
  const colAdd = e.target.closest('.col-add');
  if (!colAdd) return;
  const col = colAdd.closest('.kanban-col');
  const colId = col?.dataset.col;
  const colName = col?.querySelector('.col-title')?.textContent || colId;
  openTaskModal(null, true);
  showToast(`Creating task in "${colName}" column`, 'info');
});

// ─── EPIC LABEL FILTERING (Backlog) ────────────────────────────
document.addEventListener('click', e => {
  const epic = e.target.closest('.epic-label');
  if (!epic) return;

  $$('.epic-label').forEach(el => el.classList.remove('epic-active'));
  epic.classList.add('epic-active');

  const label = epic.textContent.trim();
  const allRows = $$('.issue-row');

  allRows.forEach(row => {
    if (label === 'All Work Packages') {
      row.style.display = '';
      return;
    }
    const epicTag = row.querySelector('.issue-epic-tag');
    if (epicTag && epicTag.textContent.trim() === label) {
      row.style.display = '';
    } else if (epicTag) {
      row.style.display = 'none';
    } else {
      row.style.display = 'none';
    }
  });

  // Update sprint counts
  $$('.backlog-sprint').forEach(sprint => {
    const visible = $$('.issue-row', sprint).filter(r => r.style.display !== 'none').length;
    const countEl = sprint.querySelector('.sprint-count');
    if (countEl) {
      const original = countEl.dataset.original || countEl.textContent;
      countEl.dataset.original = original;
      if (label === 'All Work Packages') {
        countEl.textContent = original;
      } else {
        countEl.textContent = `${visible} issues`;
      }
    }
  });
});

// ─── BACKLOG FILTER CHIPS ───────────────────────────────────────
// (Augment existing filter chip handler for backlog type filtering)
document.addEventListener('click', e => {
  const chip = e.target.closest('.filter-chip');
  if (!chip || !chip.closest('#view-backlog')) return;

  const filter = chip.textContent.trim();
  if (filter === 'All') {
    $$('.issue-row').forEach(r => r.style.display = '');
    return;
  }

  const typeMap = {
    'Inspections': 'itype-story',
    'NCRs': 'itype-bug',
    'Work Orders': 'itype-task',
  };
  const targetClass = typeMap[filter];
  if (!targetClass) return;

  $$('.issue-row').forEach(row => {
    const itype = row.querySelector('.itype');
    row.style.display = (itype && itype.classList.contains(targetClass)) ? '' : 'none';
  });
});

// ─── WIKI ACTIONS ──────────────────────────────────────────────
document.addEventListener('click', e => {
  // Wiki edit button
  if (e.target.closest('.wiki-actions') || e.target.closest('.wiki-btn')) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const text = btn.textContent.trim();
    if (text.includes('Edit')) {
      const content = document.querySelector('.wiki-body');
      if (content) {
        content.contentEditable = content.contentEditable === 'true' ? 'false' : 'true';
        content.style.outline = content.contentEditable === 'true' ? '2px solid var(--accent)' : '';
        content.style.borderRadius = content.contentEditable === 'true' ? '6px' : '';
        content.style.padding = content.contentEditable === 'true' ? '8px' : '';
        showToast(content.contentEditable === 'true' ? 'Edit mode enabled' : 'Changes saved', content.contentEditable === 'true' ? 'info' : 'success');
      }
    } else if (text.includes('History')) {
      showToast('Version history — showing last 30 revisions', 'info');
    } else if (text.includes('Share')) {
      navigator.clipboard?.writeText(window.location.href).catch(() => {});
      showToast('Link copied to clipboard', 'success');
    }
    return;
  }

  // Wiki tree item content switching
  const treeItem = e.target.closest('.tree-item');
  if (treeItem && e.target.closest('#view-wiki')) {
    const label = treeItem.querySelector('.tree-label, span:not(.tree-chevron)')?.textContent?.trim();
    if (label) {
      const titleEl = document.querySelector('.wiki-article-title, .wiki-title');
      if (titleEl) titleEl.textContent = label;
    }
  }
});

// ─── STAT CARD CLICK ───────────────────────────────────────────
document.addEventListener('click', e => {
  const statCard = e.target.closest('.stat-card');
  if (!statCard || !statCard.closest('#view-dashboard')) return;
  const label = statCard.querySelector('.stat-label')?.textContent || '';
  if (label.includes('Overdue') || label.includes('Active')) showView('kanban');
  else if (label.includes('Completed')) showView('backlog');
  else if (label.includes('Progress')) showView('kanban');
  statCard.style.cursor = 'pointer';
});

// ─── NEW CAMPAIGN MODAL ────────────────────────────────────────
function openNewCampaignModal() {
  const existing = document.getElementById('new-campaign-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'new-campaign-modal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal" style="max-width:520px">
      <div class="modal-header">
        <h2 class="modal-title">New Campaign</h2>
        <button class="modal-close" id="campaign-modal-close">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:16px;padding:24px">
        <div class="field-group">
          <label style="display:block;margin-bottom:6px;font-size:13px;font-weight:500;color:var(--text-secondary)">Campaign Name</label>
          <input type="text" class="admin-search" style="width:100%;font-size:14px" placeholder="e.g. Campaign 6 — Apr 1–15" id="new-campaign-name">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="field-group">
            <label style="display:block;margin-bottom:6px;font-size:13px;font-weight:500;color:var(--text-secondary)">Start Date</label>
            <input type="date" class="admin-search" style="width:100%;font-size:14px" id="new-campaign-start">
          </div>
          <div class="field-group">
            <label style="display:block;margin-bottom:6px;font-size:13px;font-weight:500;color:var(--text-secondary)">End Date</label>
            <input type="date" class="admin-search" style="width:100%;font-size:14px" id="new-campaign-end">
          </div>
        </div>
        <div class="field-group">
          <label style="display:block;margin-bottom:6px;font-size:13px;font-weight:500;color:var(--text-secondary)">Goal</label>
          <textarea class="admin-search" style="width:100%;font-size:14px;height:80px;resize:vertical" placeholder="What are the objectives for this campaign?"></textarea>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;padding-top:4px">
          <button class="btn btn-ghost btn-sm" id="campaign-cancel-btn">Cancel</button>
          <button class="btn btn-primary btn-sm" id="campaign-save-btn">Create Campaign</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.addEventListener('click', e => {
    if (e.target === modal || e.target.id === 'campaign-modal-close' || e.target.id === 'campaign-cancel-btn') {
      modal.remove();
    }
    if (e.target.id === 'campaign-save-btn') {
      const name = document.getElementById('new-campaign-name')?.value || 'New Campaign';
      modal.remove();
      showToast(`Campaign "${name}" created`, 'success');
    }
  });

  requestAnimationFrame(() => {
    const inner = modal.querySelector('.modal');
    if (inner) {
      inner.style.opacity = '0';
      inner.style.transform = 'scale(0.96) translateY(8px)';
      requestAnimationFrame(() => {
        inner.style.transition = 'opacity 200ms ease, transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)';
        inner.style.opacity = '';
        inner.style.transform = '';
      });
    }
  });
}

// ─── USER PROFILE DROPDOWN ────────────────────────────────────
function bindUserMenu() {
  const dropdown = $('#user-menu-dropdown');
  if (!dropdown) return;

  function openMenu(anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    dropdown.classList.remove('hidden');

    // Position: above the anchor if near bottom, below if near top
    const menuH = 230;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top, left;
    left = rect.left;

    if (spaceBelow < menuH && spaceAbove > menuH) {
      // Open upward
      top = rect.top - menuH - 6;
      dropdown.style.transformOrigin = 'bottom left';
    } else {
      // Open downward
      top = rect.bottom + 6;
      dropdown.style.transformOrigin = 'top left';
    }

    // Keep within viewport horizontally
    const menuW = 232;
    if (left + menuW > window.innerWidth - 8) {
      left = rect.right - menuW;
    }

    dropdown.style.top = top + 'px';
    dropdown.style.left = left + 'px';

    // Animate in
    dropdown.classList.add('entering');
    requestAnimationFrame(() => {
      dropdown.style.opacity = '1';
      dropdown.style.transform = 'scale(1) translateY(0)';
      dropdown.classList.remove('entering');
    });
  }

  function closeMenu() {
    dropdown.classList.add('hidden');
    dropdown.style.opacity = '';
    dropdown.style.transform = '';
  }

  // Both FA buttons trigger the same menu
  const topBtn = $('#user-menu-btn');
  const sideBtn = $('#sidebar-user-btn');
  [topBtn, sideBtn].forEach(btn => {
    if (!btn) return;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (!dropdown.classList.contains('hidden')) {
        closeMenu();
      } else {
        openMenu(btn);
      }
    });
  });

  // Click outside closes
  document.addEventListener('click', e => {
    if (!dropdown.classList.contains('hidden') && !dropdown.contains(e.target)) {
      closeMenu();
    }
  });

  // Escape key closes
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMenu();
  });

  // Menu item actions
  dropdown.addEventListener('click', e => {
    const item = e.target.closest('[data-action]');
    if (!item) return;
    closeMenu();
    const action = item.dataset.action;
    if (action === 'admin') {
      showView('admin');
    } else if (action === 'signout') {
      const shell = $('#app-shell');
      const login = $('#screen-login');
      if (shell) { shell.style.display = 'none'; shell.classList.add('hidden'); }
      if (login) { login.style.display = ''; login.classList.add('active'); }
      showToast('Signed out successfully', 'info');
    } else if (action === 'profile') {
      showView('profile');
    }
  });
}

// Expose for debugging
window.AramcoFlow = { state, showView, showToast, openTaskModal };
