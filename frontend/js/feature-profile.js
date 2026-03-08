/**
 * AramcoFlow — User Profile Module
 * Self-contained feature module. Injects CSS, binds all profile view interactions.
 * No external dependencies. Works with app.js showView() and AramcoFlow.showToast().
 */

(function () {
  'use strict';

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  const toast = (msg, type) =>
    (window.AramcoFlow?.showToast || (() => {}))(msg, type || 'success');

  const qs  = (sel, ctx) => (ctx || document).querySelector(sel);
  const qsa = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  // -------------------------------------------------------------------------
  // 1. CSS INJECTION — idempotent
  // -------------------------------------------------------------------------

  function injectStyles() {
    if (document.getElementById('profile-module-styles')) return;

    const style = document.createElement('style');
    style.id = 'profile-module-styles';
    style.textContent = `
      /* ── View shell ─────────────────────────────────────────────────────── */
      #view-profile { overflow-y: auto; padding: 32px; }

      /* ── Layout ─────────────────────────────────────────────────────────── */
      .profile-layout {
        display: grid;
        grid-template-columns: 280px 1fr;
        gap: 24px;
        max-width: 1100px;
      }

      /* ── Cards ──────────────────────────────────────────────────────────── */
      .profile-card {
        background: var(--bg-secondary);
        border: 1px solid var(--border);
        border-radius: 16px;
        padding: 28px;
      }

      /* ── Avatar ─────────────────────────────────────────────────────────── */
      .profile-avatar-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        margin-bottom: 24px;
      }
      .profile-avatar-lg {
        width: 88px;
        height: 88px;
        border-radius: 50%;
        background: oklch(55% 0.18 195);
        display: flex;
        align-items: center;
        justify-content: center;
        font: 700 28px/1 var(--font-body);
        color: white;
        position: relative;
        cursor: pointer;
        transition: transform var(--dur-fast) cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      .profile-avatar-lg:hover {
        transform: scale(1.05);
      }
      .profile-avatar-overlay {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: oklch(0% 0 0 / 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0;
        transition: opacity 0.15s;
      }
      .profile-avatar-lg:hover .profile-avatar-overlay { opacity: 1; }

      /* ── Sidebar info ───────────────────────────────────────────────────── */
      .profile-name {
        font: 700 18px/1.2 var(--font-display);
        color: var(--text-primary);
        text-align: center;
      }
      .profile-role-badge {
        padding: 3px 10px;
        border-radius: 100px;
        font-size: 11px;
        font-weight: 600;
        background: oklch(55% 0.18 195 / 0.15);
        color: var(--accent);
        border: 1px solid oklch(55% 0.18 195 / 0.3);
      }
      .profile-info-list {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .profile-info-item {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .profile-info-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-tertiary);
      }
      .profile-info-value {
        font-size: 13px;
        color: var(--text-primary);
        font-family: var(--font-body);
      }
      .profile-edit-btn { width: 100%; margin-top: 20px; }

      /* ── Edit mode input inside info items ──────────────────────────────── */
      .profile-info-item .profile-inline-input {
        padding: 5px 8px;
        background: var(--bg-primary);
        border: 1px solid var(--accent);
        border-radius: 6px;
        font: 400 13px/1 var(--font-body);
        color: var(--text-primary);
        outline: none;
        width: 100%;
        box-sizing: border-box;
        transition: border-color var(--dur-fast);
      }
      .profile-info-item .profile-inline-input:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 2px oklch(55% 0.18 195 / 0.15);
      }

      /* Save/Cancel row that appears in edit mode */
      .profile-edit-actions {
        display: flex;
        gap: 8px;
        margin-top: 16px;
      }
      .profile-edit-actions .btn { flex: 1; }

      /* ── Tabs ───────────────────────────────────────────────────────────── */
      .profile-tabs {
        display: flex;
        gap: 2px;
        border-bottom: 1px solid var(--border);
        margin-bottom: 24px;
      }
      .profile-tab {
        padding: 8px 16px;
        font: 500 13px/1 var(--font-body);
        color: var(--text-secondary);
        border: none;
        background: none;
        cursor: pointer;
        border-bottom: 2px solid transparent;
        margin-bottom: -1px;
        transition: color 0.15s, border-color 0.15s;
      }
      .profile-tab:hover { color: var(--text-primary); }
      .profile-tab.active {
        color: var(--accent);
        border-bottom-color: var(--accent);
        font-weight: 600;
      }
      .profile-panel { display: none; }
      .profile-panel.active { display: block; }

      /* ── Stats row ──────────────────────────────────────────────────────── */
      .profile-stats-row {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 12px;
        margin-bottom: 24px;
      }
      .profile-stat {
        background: var(--bg-primary);
        border: 1px solid var(--border);
        border-radius: 10px;
        padding: 16px;
        text-align: center;
        transition: border-color var(--dur-fast), transform var(--dur-fast);
      }
      .profile-stat:hover {
        border-color: oklch(55% 0.18 195 / 0.5);
        transform: translateY(-1px);
      }
      .profile-stat-val {
        font: 700 26px/1 var(--font-display);
        color: var(--text-primary);
        display: block;
      }
      .profile-stat-label {
        font-size: 11px;
        color: var(--text-tertiary);
        margin-top: 4px;
        display: block;
      }

      /* ── Section titles ─────────────────────────────────────────────────── */
      .profile-section-title {
        font: 600 13px/1 var(--font-body);
        color: var(--text-primary);
        margin-bottom: 14px;
        padding-bottom: 8px;
        border-bottom: 1px solid var(--border);
      }

      /* ── Preferences ────────────────────────────────────────────────────── */
      .profile-pref-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 0;
        border-bottom: 1px solid var(--border);
      }
      .profile-pref-row:last-child { border-bottom: none; }
      .profile-pref-label {
        font: 500 13px/1 var(--font-body);
        color: var(--text-primary);
      }
      .profile-pref-desc {
        font-size: 12px;
        color: var(--text-tertiary);
        margin-top: 3px;
      }

      /* Toggle switch -------------------------------------------------------- */
      .profile-toggle {
        position: relative;
        width: 36px;
        height: 20px;
        flex-shrink: 0;
      }
      .profile-toggle input {
        opacity: 0;
        width: 0;
        height: 0;
        position: absolute;
      }
      .profile-toggle-track {
        position: absolute;
        inset: 0;
        border-radius: 100px;
        background: var(--bg-primary);
        border: 1px solid var(--border);
        cursor: pointer;
        transition: background 0.2s, border-color 0.2s;
      }
      .profile-toggle-track::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--text-tertiary);
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s;
      }
      .profile-toggle input:checked + .profile-toggle-track {
        background: oklch(55% 0.18 195 / 0.2);
        border-color: var(--accent);
      }
      .profile-toggle input:checked + .profile-toggle-track::after {
        transform: translateX(16px);
        background: var(--accent);
      }
      .profile-toggle input:focus-visible + .profile-toggle-track {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }

      /* ── Form fields ────────────────────────────────────────────────────── */
      .profile-input {
        width: 100%;
        padding: 7px 10px;
        background: var(--bg-primary);
        border: 1px solid var(--border);
        border-radius: 8px;
        font: 400 13px/1 var(--font-body);
        color: var(--text-primary);
        outline: none;
        box-sizing: border-box;
        transition: border-color var(--dur-fast), box-shadow var(--dur-fast);
      }
      .profile-input:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 2px oklch(55% 0.18 195 / 0.12);
      }
      .profile-input.input-error {
        border-color: var(--status-critical);
        box-shadow: 0 0 0 2px oklch(60% 0.22 25 / 0.12);
      }
      .profile-field-row {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 14px;
      }
      .profile-field-label {
        font: 600 11px/1 var(--font-body);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-tertiary);
      }
      .profile-field-error {
        font-size: 11px;
        color: var(--status-critical);
        margin-top: -2px;
        min-height: 14px;
      }

      /* ── Sessions ───────────────────────────────────────────────────────── */
      .profile-session-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px;
        background: var(--bg-primary);
        border: 1px solid var(--border);
        border-radius: 10px;
        margin-bottom: 8px;
        transition: border-color var(--dur-fast);
      }
      .profile-session-item:hover { border-color: var(--border-subtle, var(--border)); }
      .profile-session-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .profile-session-device {
        font: 500 13px/1 var(--font-body);
        color: var(--text-primary);
      }
      .profile-session-meta {
        font-size: 11px;
        color: var(--text-tertiary);
      }
      .profile-session-current {
        font-size: 10px;
        font-weight: 600;
        color: var(--status-done);
        background: oklch(65% 0.18 145 / 0.1);
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid oklch(65% 0.18 145 / 0.3);
      }

      /* ── Activity items ─────────────────────────────────────────────────── */
      .profile-activity-item {
        display: flex;
        gap: 12px;
        padding: 10px 0;
        border-bottom: 1px solid var(--border);
        align-items: flex-start;
      }
      .profile-activity-item:last-child { border-bottom: none; }
      .profile-activity-icon {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        font-size: 13px;
      }
      .profile-activity-icon.done    { background: oklch(65% 0.18 145 / 0.12); }
      .profile-activity-icon.medium  { background: oklch(72% 0.16 60 / 0.12); }
      .profile-activity-icon.high    { background: oklch(65% 0.22 30 / 0.12); }
      .profile-activity-icon.info    { background: oklch(55% 0.18 195 / 0.12); }
      .profile-activity-body { flex: 1; min-width: 0; }
      .profile-activity-title {
        font: 500 13px/1.3 var(--font-body);
        color: var(--text-primary);
      }
      .profile-activity-time {
        font-size: 11px;
        color: var(--text-tertiary);
        margin-top: 2px;
      }

      /* ── Password strength meter ─────────────────────────────────────────  */
      .profile-strength-bar {
        height: 3px;
        border-radius: 2px;
        background: var(--bg-primary);
        border: 1px solid var(--border);
        overflow: hidden;
        margin-top: -8px;
        margin-bottom: 14px;
      }
      .profile-strength-fill {
        height: 100%;
        border-radius: 2px;
        transition: width 0.3s, background 0.3s;
        width: 0%;
      }

      /* ── Revoke btn shake animation ─────────────────────────────────────── */
      @keyframes profile-revoke-out {
        0%   { opacity: 1; transform: translateX(0); }
        30%  { transform: translateX(-6px); }
        70%  { transform: translateX(4px); }
        100% { opacity: 0; transform: translateX(20px); }
      }
      .profile-session-item.revoking {
        animation: profile-revoke-out 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards;
        pointer-events: none;
      }

      /* ── Stat counter animation ─────────────────────────────────────────── */
      .profile-stat-val[data-target] { transition: color 0.3s; }

      /* ── Responsive ─────────────────────────────────────────────────────── */
      @media (max-width: 860px) {
        .profile-layout { grid-template-columns: 1fr; }
        .profile-stats-row { grid-template-columns: repeat(2, 1fr); }
      }
      @media (max-width: 480px) {
        #view-profile { padding: 16px; }
        .profile-stats-row { grid-template-columns: 1fr 1fr; gap: 8px; }
        .profile-card { padding: 18px; }
      }
    `;
    document.head.appendChild(style);
  }

  // -------------------------------------------------------------------------
  // 2. TAB SWITCHING
  // -------------------------------------------------------------------------

  function bindTabs(view) {
    qsa('.profile-tab', view).forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.profileTab;

        // Deactivate all tabs + panels
        qsa('.profile-tab', view).forEach(t => t.classList.remove('active'));
        qsa('.profile-panel', view).forEach(p => p.classList.remove('active'));

        // Activate clicked
        tab.classList.add('active');
        const panel = qs(`#profile-panel-${target}`, view);
        if (panel) panel.classList.add('active');
      });
    });
  }

  // -------------------------------------------------------------------------
  // 3. EDIT PROFILE
  // -------------------------------------------------------------------------

  function bindEditProfile(view) {
    const editBtn = qs('.profile-edit-btn', view);
    if (!editBtn) return;

    // Map editable field names to their `.profile-info-item` label text
    const EDITABLE_FIELDS = [
      { label: 'Email',  key: 'email',  type: 'email' },
      { label: 'Phone',  key: 'phone',  type: 'tel'   },
    ];
    // Name is in .profile-name element
    const nameEl = qs('.profile-name', view);

    let editMode = false;
    // Store original values so cancel restores them
    const originals = {};

    function enterEditMode() {
      editMode = true;
      editBtn.textContent = 'Cancel';
      editBtn.classList.add('btn-ghost');

      // Make name editable
      if (nameEl) {
        originals['name'] = nameEl.textContent.trim();
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.value = originals['name'];
        inp.className = 'profile-inline-input';
        inp.dataset.editKey = 'name';
        nameEl.style.display = 'none';
        nameEl.insertAdjacentElement('afterend', inp);
      }

      // Make email/phone editable
      qsa('.profile-info-item', view).forEach(item => {
        const labelEl = qs('.profile-info-label', item);
        const valueEl = qs('.profile-info-value', item);
        if (!labelEl || !valueEl) return;

        const labelText = labelEl.textContent.trim();
        const field = EDITABLE_FIELDS.find(f => f.label === labelText);
        if (!field) return;

        originals[field.key] = valueEl.textContent.trim();
        const inp = document.createElement('input');
        inp.type = field.type;
        inp.value = originals[field.key];
        inp.className = 'profile-inline-input';
        inp.dataset.editKey = field.key;
        valueEl.style.display = 'none';
        valueEl.insertAdjacentElement('afterend', inp);
      });

      // Inject save / cancel action row
      const infoList = qs('.profile-info-list', view);
      if (infoList && !qs('.profile-edit-actions', view)) {
        const actions = document.createElement('div');
        actions.className = 'profile-edit-actions';
        actions.innerHTML = `
          <button class="btn btn-primary btn-sm profile-save-btn" type="button">Save Changes</button>
        `;
        infoList.insertAdjacentElement('afterend', actions);

        qs('.profile-save-btn', view).addEventListener('click', saveProfile);
      }
    }

    function exitEditMode(save) {
      editMode = false;
      editBtn.textContent = 'Edit Profile';

      // Collect new values if saving
      const newVals = {};
      qsa('.profile-inline-input', view).forEach(inp => {
        newVals[inp.dataset.editKey] = inp.value.trim();
      });

      // Restore name
      if (nameEl) {
        nameEl.textContent = save ? (newVals['name'] || originals['name']) : originals['name'];
        nameEl.style.display = '';
        const nameInp = view.querySelector('input[data-edit-key="name"]');
        if (nameInp) nameInp.remove();
      }

      // Restore / update info values
      qsa('.profile-info-item', view).forEach(item => {
        const labelEl = qs('.profile-info-label', item);
        const valueEl = qs('.profile-info-value', item);
        if (!labelEl || !valueEl) return;
        const labelText = labelEl.textContent.trim();
        const field = EDITABLE_FIELDS.find(f => f.label === labelText);
        if (!field) return;

        const inp = item.querySelector('input.profile-inline-input');
        if (inp) inp.remove();
        valueEl.textContent = save
          ? (newVals[field.key] || originals[field.key])
          : originals[field.key];
        valueEl.style.display = '';
      });

      // Remove action row
      const actions = qs('.profile-edit-actions', view);
      if (actions) actions.remove();

      if (save) toast('Profile updated successfully', 'success');
    }

    function saveProfile() {
      exitEditMode(true);
    }

    editBtn.addEventListener('click', () => {
      if (!editMode) {
        enterEditMode();
      } else {
        exitEditMode(false);
      }
    });
  }

  // -------------------------------------------------------------------------
  // 4. AVATAR UPLOAD
  // -------------------------------------------------------------------------

  function bindAvatarUpload(view) {
    const avatarEl = qs('.profile-avatar-upload', view);
    if (!avatarEl) return;

    // Hidden file input
    let fileInput = qs('#profile-avatar-file-input');
    if (!fileInput) {
      fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.id = 'profile-avatar-file-input';
      fileInput.accept = 'image/*';
      fileInput.style.display = 'none';
      document.body.appendChild(fileInput);
    }

    avatarEl.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) {
        toast('Profile photo updated', 'success');
        fileInput.value = '';
      }
    });
  }

  // -------------------------------------------------------------------------
  // 5. PREFERENCES — toggles
  // -------------------------------------------------------------------------

  function bindPreferences(view) {
    const panel = qs('#profile-panel-preferences', view);
    if (!panel) return;

    // Generic toggle listener
    qsa('.profile-toggle input', panel).forEach(toggle => {
      toggle.addEventListener('change', () => {
        const pref = toggle.dataset.pref;

        if (pref === 'theme') {
          const isDark = toggle.checked;
          document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
          toast(`Theme switched to ${isDark ? 'dark' : 'light'}`, 'success');
          return;
        }

        if (pref === 'notifications') {
          toast(
            toggle.checked ? 'Notifications enabled' : 'Notifications disabled',
            'success'
          );
          return;
        }

        if (pref === 'digest') {
          toast(
            toggle.checked ? 'Daily digest enabled' : 'Daily digest disabled',
            'success'
          );
          return;
        }

        // Generic fallback — silent success
      });
    });

    // Sync theme toggle with current document theme on panel activate
    syncThemeToggle(view);
  }

  function syncThemeToggle(view) {
    const themeToggle = qs('.profile-toggle input[data-pref="theme"]', view);
    if (!themeToggle) return;
    themeToggle.checked = document.documentElement.dataset.theme !== 'light';
  }

  // -------------------------------------------------------------------------
  // 6. SECURITY — change password form
  // -------------------------------------------------------------------------

  function bindSecurity(view) {
    const panel = qs('#profile-panel-security', view);
    if (!panel) return;

    const form        = qs('.profile-password-form', panel);
    if (!form) return;

    const currentInp  = qs('[data-field="current-password"]', form);
    const newInp      = qs('[data-field="new-password"]', form);
    const confirmInp  = qs('[data-field="confirm-password"]', form);
    const submitBtn   = qs('.profile-pw-submit-btn', form);
    const strengthFill = qs('.profile-strength-fill', panel);

    // Real-time strength meter
    if (newInp && strengthFill) {
      newInp.addEventListener('input', () => {
        const strength = calcPasswordStrength(newInp.value);
        const colors = [
          'var(--status-critical)',
          'var(--status-high)',
          'var(--status-medium)',
          'var(--status-done)',
          'var(--accent)',
        ];
        strengthFill.style.width   = `${strength.pct}%`;
        strengthFill.style.background = colors[strength.level] || colors[0];
      });
    }

    // Field error helper
    function setFieldError(inp, msg) {
      if (!inp) return;
      const row = inp.closest('.profile-field-row');
      if (!row) return;
      let errEl = row.querySelector('.profile-field-error');
      if (errEl) errEl.textContent = msg;
      inp.classList.toggle('input-error', !!msg);
    }

    function clearErrors() {
      qsa('.profile-field-error', form).forEach(e => (e.textContent = ''));
      qsa('.profile-input', form).forEach(i => i.classList.remove('input-error'));
    }

    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        clearErrors();
        let valid = true;

        if (!currentInp?.value.trim()) {
          setFieldError(currentInp, 'Enter your current password');
          valid = false;
        }

        const newPw = newInp?.value || '';
        if (newPw.length < 8) {
          setFieldError(newInp, 'Password must be at least 8 characters');
          valid = false;
        }

        const confirmPw = confirmInp?.value || '';
        if (newPw && confirmPw !== newPw) {
          setFieldError(confirmInp, 'Passwords do not match');
          valid = false;
        }

        if (!valid) return;

        // Success
        if (currentInp)  currentInp.value  = '';
        if (newInp)      newInp.value      = '';
        if (confirmInp)  confirmInp.value  = '';
        if (strengthFill) {
          strengthFill.style.width = '0%';
        }
        toast('Password updated successfully', 'success');
      });
    }

    // Session revoke
    bindSessionRevoke(panel);
  }

  function calcPasswordStrength(pw) {
    if (!pw) return { pct: 0, level: 0 };
    let score = 0;
    if (pw.length >= 8)  score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const level = Math.min(score, 4);
    return { pct: (level / 4) * 100, level };
  }

  // -------------------------------------------------------------------------
  // 7. SESSION REVOKE
  // -------------------------------------------------------------------------

  function bindSessionRevoke(panel) {
    qsa('.profile-session-revoke-btn', panel).forEach(btn => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.profile-session-item');
        if (!item) return;

        item.classList.add('revoking');
        item.addEventListener('animationend', () => {
          item.remove();
          toast('Session revoked', 'success');
        }, { once: true });
      });
    });
  }

  // -------------------------------------------------------------------------
  // 8. WORK STATS COUNTER ANIMATION
  // -------------------------------------------------------------------------

  function animateCounters(view) {
    const stats = qsa('.profile-stat-val[data-target]', view);
    if (!stats.length) return;

    const DURATION = 600;

    stats.forEach(el => {
      const target = parseFloat(el.dataset.target);
      if (isNaN(target)) return;

      const isFloat = String(target).includes('.');
      const start   = performance.now();

      function step(now) {
        const elapsed  = now - start;
        const progress = Math.min(elapsed / DURATION, 1);
        // Ease out cubic
        const eased    = 1 - Math.pow(1 - progress, 3);
        const current  = target * eased;

        el.textContent = isFloat
          ? current.toFixed(1)
          : Math.round(current).toString();

        if (progress < 1) requestAnimationFrame(step);
        else el.textContent = isFloat ? target.toFixed(1) : String(Math.round(target));
      }

      requestAnimationFrame(step);
    });
  }

  // -------------------------------------------------------------------------
  // 9. VIEW ENTER HOOK — runs counters when profile view becomes active
  // -------------------------------------------------------------------------

  function observeViewActivation(view) {
    // Run once whenever the view gains the .active class
    let lastActive = view.classList.contains('active');
    let countersRun = false;

    const observer = new MutationObserver(() => {
      const isActive = view.classList.contains('active');
      if (isActive && !lastActive) {
        // View just became visible
        countersRun = false;
      }
      if (isActive && !countersRun) {
        countersRun = true;
        animateCounters(view);
        // Re-sync the theme toggle each time the user opens the profile
        syncThemeToggle(view);
        // Re-bind any dynamically-added session revoke buttons in security panel
        const secPanel = qs('#profile-panel-security', view);
        if (secPanel) bindSessionRevoke(secPanel);
      }
      lastActive = isActive;
    });

    observer.observe(view, { attributes: true, attributeFilter: ['class'] });

    // Also run immediately if already active at init time
    if (view.classList.contains('active')) {
      countersRun = true;
      animateCounters(view);
    }
  }

  // -------------------------------------------------------------------------
  // INIT
  // -------------------------------------------------------------------------

  function init() {
    injectStyles();

    const view = document.getElementById('view-profile');
    if (!view) return; // View not in DOM — nothing to do

    bindTabs(view);
    bindEditProfile(view);
    bindAvatarUpload(view);
    bindPreferences(view);
    bindSecurity(view);
    observeViewActivation(view);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
