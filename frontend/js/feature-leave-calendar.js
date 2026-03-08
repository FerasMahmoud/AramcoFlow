/* ============================================================
   ARAMCOFLOW — TEAM LEAVE CALENDAR
   feature-leave-calendar.js  v1.0.0
   ============================================================
   • New "Leave" view injected into sidebar + DOM
   • Gantt-style team availability grid (members × days)
   • Color-coded leave types: Vacation, Sick, Training, Field
   • Add Leave modal with date picker
   • Coverage warnings when critical roles are low
   • Month navigation + today marker
   • Fully self-contained IIFE
   ============================================================ */

(function () {
  'use strict';

  /* ── CSS ─────────────────────────────────────────────────── */
  const STYLE = `
  /* ── LEAVE NAV ITEM ── */
  .lc-nav-dot {
    width: 6px; height: 6px; border-radius: 50%;
    background: oklch(65% 0.18 195);
    display: inline-block; margin-left: auto; flex-shrink: 0;
  }

  /* ── VIEW SHELL ── */
  #view-leave {
    display: none;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
  }
  #view-leave.active { display: flex; }

  /* ── LEAVE HEADER ── */
  .lc-header {
    flex-shrink: 0;
    padding: var(--s6) var(--s8) var(--s4);
    border-bottom: 1px solid var(--border-subtle);
  }
  .lc-header-top {
    display: flex; align-items: flex-start;
    justify-content: space-between; gap: var(--s4);
    margin-bottom: var(--s4);
  }
  .lc-eyebrow {
    font: 500 11px/1 var(--font-mono);
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.12em;
    margin-bottom: var(--s2);
  }
  .lc-title { font: 600 22px/1.2 var(--font-display); color: var(--text-primary); }
  .lc-header-actions { display: flex; align-items: center; gap: var(--s2); }

  /* ── CONTROLS ROW ── */
  .lc-controls {
    display: flex; align-items: center; gap: var(--s3);
    flex-wrap: wrap;
  }
  .lc-month-nav { display: flex; align-items: center; gap: var(--s2); }
  .lc-month-btn {
    width: 28px; height: 28px;
    background: var(--bg-elevated); border: 1px solid var(--border-subtle);
    border-radius: var(--r-sm); color: var(--text-secondary);
    cursor: pointer; display: flex; align-items: center; justify-content: center;
    font-size: 14px; transition: background var(--dur-fast), color var(--dur-fast);
  }
  .lc-month-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
  .lc-month-label {
    font: 600 13px/1 var(--font-display); color: var(--text-primary);
    min-width: 110px; text-align: center;
  }
  .lc-today-btn {
    padding: 4px 10px;
    background: var(--bg-elevated); border: 1px solid var(--border-subtle);
    border-radius: var(--r-sm); color: var(--text-secondary);
    font: 500 11px/1.4 var(--font-mono); cursor: pointer;
    text-transform: uppercase; letter-spacing: 0.06em;
    transition: background var(--dur-fast), color var(--dur-fast);
  }
  .lc-today-btn:hover { background: var(--bg-hover); color: var(--text-primary); }

  /* ── TEAM FILTER ── */
  .lc-team-filter { display: flex; gap: var(--s1); }
  .lc-filter-btn {
    padding: 3px 10px;
    border-radius: 100px;
    border: 1px solid var(--border-subtle);
    background: transparent; color: var(--text-secondary);
    font: 500 11px/1.4 var(--font-mono); cursor: pointer;
    transition: all var(--dur-fast);
  }
  .lc-filter-btn.active {
    background: oklch(65% 0.18 195 / 0.15);
    border-color: oklch(65% 0.18 195 / 0.5);
    color: var(--accent);
  }
  .lc-filter-btn:hover:not(.active) { background: var(--bg-hover); color: var(--text-primary); }

  /* ── LEGEND ── */
  .lc-legend { display: flex; align-items: center; gap: var(--s4); margin-left: auto; }
  .lc-legend-item { display: flex; align-items: center; gap: 5px; }
  .lc-legend-dot {
    width: 10px; height: 10px; border-radius: 2px;
  }
  .lc-legend-label {
    font: 400 11px/1 var(--font-mono); color: var(--text-tertiary);
  }

  /* ── COVERAGE WARNINGS ── */
  .lc-warnings {
    margin: 0 var(--s8) var(--s3);
    display: flex; gap: var(--s3); flex-wrap: wrap;
  }
  .lc-warning-chip {
    display: flex; align-items: center; gap: var(--s2);
    padding: 4px 10px; border-radius: var(--r-sm);
    background: oklch(68% 0.18 45 / 0.1);
    border: 1px solid oklch(68% 0.18 45 / 0.3);
    font: 500 11px/1.4 var(--font-mono); color: oklch(68% 0.18 45);
  }
  .lc-warning-chip svg { flex-shrink: 0; }

  /* ── GRID WRAPPER ── */
  .lc-grid-wrap {
    flex: 1;
    overflow: auto;
    padding: 0 var(--s8) var(--s8);
  }

  /* ── GRID TABLE ── */
  .lc-grid {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    min-width: 900px;
  }
  .lc-grid thead th {
    position: sticky; top: 0; z-index: 10;
    background: var(--bg-base);
    border-bottom: 1px solid var(--border-subtle);
  }
  .lc-th-member {
    width: 180px; min-width: 180px;
    padding: var(--s2) var(--s3);
    text-align: left;
    font: 500 10px/1 var(--font-mono);
    color: var(--text-tertiary);
    text-transform: uppercase; letter-spacing: 0.08em;
  }
  .lc-th-day {
    width: 32px; min-width: 32px; max-width: 40px;
    padding: var(--s1) 2px;
    text-align: center;
    font: 400 10px/1.2 var(--font-mono);
    color: var(--text-tertiary);
    cursor: default;
  }
  .lc-th-day .lc-day-num {
    display: block; font-size: 11px;
    color: var(--text-tertiary);
  }
  .lc-th-day .lc-day-name {
    display: block; font-size: 9px;
    color: var(--text-tertiary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .lc-th-day.today .lc-day-num {
    color: var(--accent);
    font-weight: 600;
  }
  .lc-th-day.weekend { opacity: 0.45; }

  /* ── MEMBER ROW ── */
  .lc-tr { border-bottom: 1px solid var(--border-subtle); }
  .lc-tr:last-child { border-bottom: none; }
  .lc-tr:hover .lc-td-member { background: var(--bg-hover); }
  .lc-tr:hover .lc-td-day { background: oklch(65% 0.18 195 / 0.02); }

  .lc-td-member {
    padding: var(--s2) var(--s3);
    background: var(--bg-base);
    position: sticky; left: 0; z-index: 5;
    border-right: 1px solid var(--border-subtle);
    transition: background var(--dur-fast);
  }
  .lc-member-info { display: flex; align-items: center; gap: var(--s2); }
  .lc-member-avatar {
    width: 26px; height: 26px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font: 600 10px/1 var(--font-mono); flex-shrink: 0;
    color: var(--bg-base);
  }
  .lc-member-name {
    font: 500 12px/1.3 var(--font-display); color: var(--text-primary);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    max-width: 110px;
  }
  .lc-member-role {
    font: 400 10px/1 var(--font-mono); color: var(--text-tertiary);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    max-width: 110px;
  }

  .lc-td-day {
    padding: 3px 2px;
    text-align: center;
    vertical-align: middle;
    position: relative;
    transition: background var(--dur-fast);
  }
  .lc-td-day.weekend { background: var(--bg-hover); }
  .lc-td-day.today-col { background: oklch(65% 0.18 195 / 0.05); }

  /* ── LEAVE BLOCKS ── */
  .lc-block {
    height: 22px; border-radius: 3px;
    width: 100%; display: flex; align-items: center; justify-content: center;
    font: 500 9px/1 var(--font-mono); letter-spacing: 0.04em;
    cursor: pointer; position: relative;
    transition: opacity var(--dur-fast), transform var(--dur-fast);
    overflow: hidden;
  }
  .lc-block:hover { opacity: 0.85; transform: scaleY(1.05); z-index: 2; }
  .lc-block.type-vacation  { background: oklch(65% 0.18 195 / 0.25); color: var(--accent); border: 1px solid oklch(65% 0.18 195 / 0.4); }
  .lc-block.type-sick      { background: oklch(55% 0.22 25 / 0.2);  color: oklch(60% 0.22 25);  border: 1px solid oklch(55% 0.22 25 / 0.35); }
  .lc-block.type-training  { background: oklch(75% 0.18 75 / 0.2);  color: oklch(72% 0.18 75);  border: 1px solid oklch(75% 0.18 75 / 0.35); }
  .lc-block.type-field     { background: oklch(70% 0.18 145 / 0.2); color: oklch(65% 0.18 145); border: 1px solid oklch(70% 0.18 145 / 0.35); }
  .lc-block.type-holiday   { background: oklch(70% 0.15 300 / 0.2); color: oklch(65% 0.15 300); border: 1px solid oklch(70% 0.15 300 / 0.35); }

  /* Block label — only show on start cell */
  .lc-block-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 28px; }

  /* ── AVAILABILITY SUMMARY ROW ── */
  .lc-summary-row td { background: var(--bg-elevated); border-top: 2px solid var(--border-subtle); }
  .lc-summary-label {
    font: 500 10px/1 var(--font-mono); color: var(--text-tertiary);
    text-transform: uppercase; letter-spacing: 0.08em;
    padding: var(--s2) var(--s3);
    position: sticky; left: 0; background: var(--bg-elevated);
    border-right: 1px solid var(--border-subtle);
  }
  .lc-avail-num {
    font: 600 10px/1 var(--font-mono);
    text-align: center; padding: 4px 2px;
  }
  .lc-avail-num.full  { color: oklch(65% 0.18 145); }
  .lc-avail-num.warn  { color: oklch(75% 0.18 75); }
  .lc-avail-num.crit  { color: oklch(60% 0.22 25); }

  /* ── ADD LEAVE MODAL ── */
  .lc-modal-overlay {
    position: fixed; inset: 0; z-index: 1000;
    background: oklch(0% 0 0 / 0.55);
    display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(4px);
    animation: lc-fade-in 200ms var(--ease-out) both;
  }
  @keyframes lc-fade-in { from { opacity: 0; } to { opacity: 1; } }

  .lc-modal {
    background: var(--bg-elevated);
    border: 1px solid var(--border-default);
    border-radius: var(--r-lg);
    width: 440px; max-width: calc(100vw - 32px);
    box-shadow: 0 24px 60px oklch(0% 0 0 / 0.4);
    animation: lc-modal-in 220ms var(--ease-out) both;
  }
  @keyframes lc-modal-in {
    from { opacity: 0; transform: scale(0.95) translateY(8px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  .lc-modal-header {
    padding: var(--s5) var(--s6) var(--s4);
    border-bottom: 1px solid var(--border-subtle);
    display: flex; align-items: center; justify-content: space-between;
  }
  .lc-modal-title { font: 600 16px/1.3 var(--font-display); color: var(--text-primary); }
  .lc-modal-close {
    width: 28px; height: 28px; border-radius: var(--r-sm);
    background: none; border: none; color: var(--text-tertiary);
    cursor: pointer; display: flex; align-items: center; justify-content: center;
    font-size: 18px; transition: background var(--dur-fast), color var(--dur-fast);
  }
  .lc-modal-close:hover { background: var(--bg-hover); color: var(--text-primary); }

  .lc-modal-body { padding: var(--s5) var(--s6); display: flex; flex-direction: column; gap: var(--s4); }

  .lc-field label {
    display: block; font: 500 11px/1 var(--font-mono); color: var(--text-secondary);
    text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: var(--s2);
  }
  .lc-field input,
  .lc-field select {
    width: 100%; padding: 8px 10px;
    background: var(--bg-surface); border: 1px solid var(--border-default);
    border-radius: var(--r-sm); color: var(--text-primary);
    font: 400 13px/1.4 var(--font-body);
    transition: border-color var(--dur-fast);
    appearance: none;
  }
  .lc-field input:focus,
  .lc-field select:focus { outline: none; border-color: var(--accent); }
  .lc-field-row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s3); }

  .lc-type-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s2); }
  .lc-type-btn {
    padding: var(--s2) var(--s2);
    border-radius: var(--r-sm); border: 1px solid var(--border-default);
    background: var(--bg-surface); cursor: pointer; text-align: center;
    transition: all var(--dur-fast);
  }
  .lc-type-btn .lc-type-icon { font-size: 18px; display: block; margin-bottom: 4px; }
  .lc-type-btn .lc-type-name { font: 500 10px/1.2 var(--font-mono); color: var(--text-secondary); text-transform: uppercase; }
  .lc-type-btn.selected { border-color: var(--accent); background: oklch(65% 0.18 195 / 0.1); }
  .lc-type-btn.selected .lc-type-name { color: var(--accent); }

  .lc-modal-footer {
    padding: var(--s4) var(--s6) var(--s5);
    border-top: 1px solid var(--border-subtle);
    display: flex; justify-content: flex-end; gap: var(--s2);
  }

  /* ── TOOLTIP ── */
  .lc-tooltip {
    position: fixed; z-index: 2000; pointer-events: none;
    background: var(--bg-elevated); border: 1px solid var(--border-default);
    border-radius: var(--r-sm); padding: 6px 10px;
    font: 400 12px/1.4 var(--font-body); color: var(--text-primary);
    box-shadow: 0 4px 16px oklch(0% 0 0 / 0.3);
    white-space: nowrap; opacity: 0; transition: opacity 150ms;
    max-width: 200px; white-space: normal;
  }
  .lc-tooltip.visible { opacity: 1; }
  .lc-tooltip-name { font-weight: 600; margin-bottom: 2px; }
  .lc-tooltip-dates { font: 400 11px/1.4 var(--font-mono); color: var(--text-tertiary); }
  .lc-tooltip-type { display: inline-flex; align-items: center; gap: 4px; margin-top: 3px; }
  `;

  /* ── DATA ─────────────────────────────────────────────────── */
  const TEAMS = ['All', 'Upstream Ops', 'IT Infra', 'HSE', 'Procurement'];

  const MEMBERS = [
    { id: 1, name: 'Feras Al-Amoudi',   initials: 'FA', role: 'Super Admin',       team: 'IT Infra',      color: '#0ea5e9' },
    { id: 2, name: 'Khalid Mansour',    initials: 'KM', role: 'Team Admin',        team: 'IT Infra',      color: '#8b5cf6' },
    { id: 3, name: 'Nora Al-Zahrani',   initials: 'NA', role: 'Project Manager',   team: 'Upstream Ops',  color: '#f97316' },
    { id: 4, name: 'Sami Al-Mukhtar',   initials: 'SM', role: 'HSE Lead',          team: 'HSE',           color: '#22c55e' },
    { id: 5, name: 'Ahmad Rashidi',     initials: 'AR', role: 'Viewer',            team: 'Procurement',   color: '#ec4899' },
    { id: 6, name: 'Mohammed Al-Ghamdi',initials: 'MG', role: 'Field Engineer',    team: 'Upstream Ops',  color: '#14b8a6' },
    { id: 7, name: 'Sara Al-Hamdan',    initials: 'SH', role: 'QA Lead',           team: 'HSE',           color: '#a855f7' },
    { id: 8, name: 'Ali Hassan',        initials: 'AH', role: 'NCR Specialist',    team: 'Upstream Ops',  color: '#f59e0b' },
    { id: 9, name: 'Layla Al-Farsi',    initials: 'LF', role: 'Procurement Lead',  team: 'Procurement',   color: '#06b6d4' },
    { id: 10,name: 'Omar Al-Sheikh',    initials: 'OS', role: 'IT Engineer',       team: 'IT Infra',      color: '#84cc16' },
  ];

  const TYPE_META = {
    vacation: { label: 'VAC', icon: '🌴', name: 'Vacation',   cls: 'type-vacation' },
    sick:     { label: 'SLV', icon: '🏥', name: 'Sick Leave', cls: 'type-sick'     },
    training: { label: 'TRN', icon: '📚', name: 'Training',   cls: 'type-training' },
    field:    { label: 'FLD', icon: '🛢', name: 'Field',      cls: 'type-field'    },
    holiday:  { label: 'HOL', icon: '🎉', name: 'Holiday',    cls: 'type-holiday'  },
  };

  // State
  let currentYear  = new Date().getFullYear();
  let currentMonth = new Date().getMonth(); // 0-indexed
  let activeTeam   = 'All';
  let leaveData    = [];
  let selectedType = 'vacation';

  // Seed some leave data relative to today
  function seedLeaveData() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    leaveData = [
      { memberId: 1, type: 'vacation', start: new Date(y, m, 5),  end: new Date(y, m, 9),  note: 'Annual leave' },
      { memberId: 2, type: 'training', start: new Date(y, m, 12), end: new Date(y, m, 14), note: 'Safety cert renewal' },
      { memberId: 3, type: 'field',    start: new Date(y, m, 3),  end: new Date(y, m, 7),  note: 'Ghawar site visit' },
      { memberId: 4, type: 'sick',     start: new Date(y, m, 10), end: new Date(y, m, 11), note: '' },
      { memberId: 5, type: 'vacation', start: new Date(y, m, 18), end: new Date(y, m, 25), note: 'Annual leave' },
      { memberId: 6, type: 'field',    start: new Date(y, m, 1),  end: new Date(y, m, 4),  note: 'Ras Tanura assignment' },
      { memberId: 7, type: 'training', start: new Date(y, m, 20), end: new Date(y, m, 22), note: 'ISO audit training' },
      { memberId: 8, type: 'vacation', start: new Date(y, m, 8),  end: new Date(y, m, 10), note: '' },
      { memberId: 9, type: 'sick',     start: new Date(y, m, 15), end: new Date(y, m, 15), note: '' },
      { memberId: 10,type: 'vacation', start: new Date(y, m, 22), end: new Date(y, m, 28), note: 'Annual leave' },
      // National Day holiday
      { memberId: null, type: 'holiday', start: new Date(y, m, 23), end: new Date(y, m, 23), note: 'National Holiday' },
    ];
  }

  /* ── HELPERS ──────────────────────────────────────────────── */
  function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth()    === b.getMonth()    &&
           a.getDate()     === b.getDate();
  }

  function dateInRange(date, start, end) {
    const d = date.getTime();
    return d >= start.getTime() && d <= end.getTime();
  }

  function isWeekend(year, month, day) {
    const dow = new Date(year, month, day).getDay();
    return dow === 0 || dow === 6;
  }

  function formatDate(d) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function monthName(year, month) {
    return new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  function getLeaveForCell(memberId, year, month, day) {
    const date = new Date(year, month, day);
    return leaveData.filter(l => {
      if (l.type === 'holiday') return false;
      return l.memberId === memberId && dateInRange(date, l.start, l.end);
    });
  }

  function getHolidayForDay(year, month, day) {
    const date = new Date(year, month, day);
    return leaveData.find(l => l.type === 'holiday' && isSameDay(date, l.start));
  }

  function countAvailableOnDay(year, month, day, members) {
    return members.filter(m => getLeaveForCell(m.id, year, month, day).length === 0).length;
  }

  function getCoverageWarnings(year, month, members) {
    const days = daysInMonth(year, month);
    const warnings = [];
    for (let d = 1; d <= days; d++) {
      if (isWeekend(year, month, d)) continue;
      const onLeave = members.filter(m => getLeaveForCell(m.id, year, month, d).length > 0).length;
      const ratio = onLeave / members.length;
      if (ratio >= 0.5 && members.length > 0) {
        const date = new Date(year, month, d);
        warnings.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      }
    }
    return warnings.slice(0, 3); // max 3 warnings shown
  }

  /* ── RENDER ───────────────────────────────────────────────── */
  function getFilteredMembers() {
    if (activeTeam === 'All') return MEMBERS;
    return MEMBERS.filter(m => m.team === activeTeam);
  }

  function renderGrid() {
    const members = getFilteredMembers();
    const days    = daysInMonth(currentYear, currentMonth);
    const today   = new Date();
    const isCurrentMonth =
      today.getFullYear() === currentYear && today.getMonth() === currentMonth;

    // Warnings
    const warnings = getCoverageWarnings(currentYear, currentMonth, members);
    const warningsEl = document.getElementById('lc-warnings');
    if (warningsEl) {
      warningsEl.innerHTML = warnings.length
        ? warnings.map(w => `
          <div class="lc-warning-chip">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 1L15 14H1L8 1zm0 2.5L2.5 13h11L8 3.5z"/>
              <rect x="7.25" y="6" width="1.5" height="4" rx="0.5"/>
              <circle cx="8" cy="11.5" r="0.75"/>
            </svg>
            ${w} — low coverage
          </div>`).join('')
        : '';
    }

    // Month label
    const monthLabelEl = document.getElementById('lc-month-label');
    if (monthLabelEl) monthLabelEl.textContent = monthName(currentYear, currentMonth);

    // Build table
    const table = document.getElementById('lc-grid-table');
    if (!table) return;

    // Build thead
    const DAY_NAMES = ['Su','Mo','Tu','We','Th','Fr','Sa'];
    let thead = '<thead><tr>';
    thead += `<th class="lc-th-member">MEMBER</th>`;
    for (let d = 1; d <= days; d++) {
      const dow     = new Date(currentYear, currentMonth, d).getDay();
      const isToday = isCurrentMonth && today.getDate() === d;
      const cls     = [
        'lc-th-day',
        isToday  ? 'today'   : '',
        isWeekend(currentYear, currentMonth, d) ? 'weekend' : '',
      ].filter(Boolean).join(' ');
      thead += `<th class="${cls}">
        <span class="lc-day-num">${d}</span>
        <span class="lc-day-name">${DAY_NAMES[dow]}</span>
      </th>`;
    }
    thead += '</tr></thead>';

    // Build tbody
    let tbody = '<tbody>';
    members.forEach(member => {
      tbody += `<tr class="lc-tr">
        <td class="lc-td-member">
          <div class="lc-member-info">
            <div class="lc-member-avatar" style="background:${member.color}">${member.initials}</div>
            <div>
              <div class="lc-member-name">${member.name}</div>
              <div class="lc-member-role">${member.role}</div>
            </div>
          </div>
        </td>`;

      for (let d = 1; d <= days; d++) {
        const isToday    = isCurrentMonth && today.getDate() === d;
        const weekend    = isWeekend(currentYear, currentMonth, d);
        const holiday    = getHolidayForDay(currentYear, currentMonth, d);
        const leaves     = getLeaveForCell(member.id, currentYear, currentMonth, d);
        const leave      = leaves[0]; // first leave wins if overlap

        let cls = ['lc-td-day'];
        if (weekend)  cls.push('weekend');
        if (isToday)  cls.push('today-col');

        let cell = '';
        if (holiday) {
          cell = `<div class="lc-block type-holiday" title="${holiday.note}"></div>`;
        } else if (leave) {
          const meta = TYPE_META[leave.type] || TYPE_META.vacation;
          // Show label only on start day
          const isStart = isSameDay(new Date(currentYear, currentMonth, d), leave.start);
          cell = `<div class="lc-block ${meta.cls}"
            data-leave-id="${leaveData.indexOf(leave)}"
            data-member="${member.name}"
            data-type="${meta.name}"
            data-start="${formatDate(leave.start)}"
            data-end="${formatDate(leave.end)}"
            data-note="${leave.note || ''}"
          >
            ${isStart ? `<span class="lc-block-label">${meta.label}</span>` : ''}
          </div>`;
        }

        tbody += `<td class="${cls.join(' ')}">${cell}</td>`;
      }
      tbody += '</tr>';
    });

    // Summary row — available count
    tbody += `<tr class="lc-tr lc-summary-row">
      <td class="lc-summary-label">AVAILABLE</td>`;
    for (let d = 1; d <= days; d++) {
      if (isWeekend(currentYear, currentMonth, d)) {
        tbody += `<td class="lc-td-day weekend"></td>`;
        continue;
      }
      const avail = countAvailableOnDay(currentYear, currentMonth, d, members);
      const total = members.length;
      const ratio = total > 0 ? avail / total : 1;
      const cls   = ratio >= 0.7 ? 'full' : ratio >= 0.5 ? 'warn' : 'crit';
      tbody += `<td class="lc-td-day">
        <span class="lc-avail-num ${cls}">${avail}</span>
      </td>`;
    }
    tbody += '</tr></tbody>';

    table.innerHTML = thead + tbody;

    // Bind block hover tooltips
    table.querySelectorAll('.lc-block[data-member]').forEach(block => {
      block.addEventListener('mouseenter', showTooltip);
      block.addEventListener('mouseleave', hideTooltip);
      block.addEventListener('mousemove',  moveTooltip);
    });
  }

  /* ── TOOLTIP ──────────────────────────────────────────────── */
  let tooltip = null;

  function ensureTooltip() {
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.className = 'lc-tooltip';
      document.body.appendChild(tooltip);
    }
    return tooltip;
  }

  function showTooltip(e) {
    const b = e.currentTarget;
    const t = ensureTooltip();
    t.innerHTML = `
      <div class="lc-tooltip-name">${b.dataset.member}</div>
      <div class="lc-tooltip-dates">${b.dataset.start} – ${b.dataset.end}</div>
      <div class="lc-tooltip-type">${b.dataset.type}${b.dataset.note ? ' · ' + b.dataset.note : ''}</div>
    `;
    t.classList.add('visible');
    moveTooltip(e);
  }

  function hideTooltip() {
    if (tooltip) tooltip.classList.remove('visible');
  }

  function moveTooltip(e) {
    if (!tooltip) return;
    const x = e.clientX + 14;
    const y = e.clientY - 10;
    tooltip.style.left = Math.min(x, window.innerWidth - 220) + 'px';
    tooltip.style.top  = y + 'px';
  }

  /* ── ADD LEAVE MODAL ──────────────────────────────────────── */
  function openAddLeaveModal(prefillMemberId) {
    if (document.getElementById('lc-modal-overlay')) return;

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    const memberOptions = MEMBERS.map(m =>
      `<option value="${m.id}" ${m.id === (prefillMemberId || 1) ? 'selected' : ''}>${m.name}</option>`
    ).join('');

    const overlay = document.createElement('div');
    overlay.id = 'lc-modal-overlay';
    overlay.className = 'lc-modal-overlay';
    overlay.innerHTML = `
      <div class="lc-modal" role="dialog" aria-modal="true">
        <div class="lc-modal-header">
          <span class="lc-modal-title">Request Leave</span>
          <button class="lc-modal-close" id="lc-modal-close-btn" aria-label="Close">&#x2715;</button>
        </div>
        <div class="lc-modal-body">
          <div class="lc-field">
            <label>Team Member</label>
            <select id="lc-sel-member">${memberOptions}</select>
          </div>
          <div class="lc-field">
            <label>Leave Type</label>
            <div class="lc-type-grid">
              ${Object.entries(TYPE_META).map(([key, meta]) => `
                <button class="lc-type-btn ${key === selectedType ? 'selected' : ''}" data-type="${key}">
                  <span class="lc-type-icon">${meta.icon}</span>
                  <span class="lc-type-name">${meta.name}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="lc-field">
            <div class="lc-field-row">
              <div>
                <label>Start Date</label>
                <input type="date" id="lc-start-date" value="${todayStr}">
              </div>
              <div>
                <label>End Date</label>
                <input type="date" id="lc-end-date" value="${todayStr}">
              </div>
            </div>
          </div>
          <div class="lc-field">
            <label>Note (optional)</label>
            <input type="text" id="lc-note" placeholder="e.g. Annual leave, Ras Tanura visit...">
          </div>
        </div>
        <div class="lc-modal-footer">
          <button class="btn btn-ghost btn-sm" id="lc-modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary btn-sm" id="lc-modal-save-btn">Add Leave</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Type selection
    overlay.querySelectorAll('.lc-type-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        overlay.querySelectorAll('.lc-type-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedType = btn.dataset.type;
      });
    });

    // Close handlers
    const close = () => overlay.remove();
    document.getElementById('lc-modal-close-btn').addEventListener('click', close);
    document.getElementById('lc-modal-cancel-btn').addEventListener('click', close);
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

    // Save
    document.getElementById('lc-modal-save-btn').addEventListener('click', () => {
      const memberId  = parseInt(document.getElementById('lc-sel-member').value);
      const startStr  = document.getElementById('lc-start-date').value;
      const endStr    = document.getElementById('lc-end-date').value;
      const note      = document.getElementById('lc-note').value.trim();
      const type      = selectedType;

      if (!startStr || !endStr) return;
      const start = new Date(startStr + 'T00:00:00');
      const end   = new Date(endStr   + 'T00:00:00');
      if (end < start) {
        document.getElementById('lc-end-date').style.borderColor = 'var(--status-critical)';
        return;
      }

      leaveData.push({ memberId, type, start, end, note });
      close();

      // Jump to month of start date
      currentYear  = start.getFullYear();
      currentMonth = start.getMonth();
      renderGrid();

      // Toast
      if (typeof window.__showToast === 'function') {
        const member = MEMBERS.find(m => m.id === memberId);
        window.__showToast(`Leave added for ${member ? member.name : 'member'}`, 'success');
      }
    });
  }

  /* ── VIEW HTML ────────────────────────────────────────────── */
  function buildView() {
    const view = document.createElement('section');
    view.id = 'view-leave';
    view.className = 'view';
    view.innerHTML = `
      <div class="lc-header">
        <div class="lc-header-top">
          <div>
            <div class="lc-eyebrow">Operations</div>
            <div class="lc-title">Team Leave Calendar</div>
          </div>
          <div class="lc-header-actions">
            <button class="btn btn-primary btn-sm" id="lc-add-btn">+ Request Leave</button>
          </div>
        </div>
        <div class="lc-controls">
          <div class="lc-month-nav">
            <button class="lc-month-btn" id="lc-prev-btn">&#8249;</button>
            <span class="lc-month-label" id="lc-month-label"></span>
            <button class="lc-month-btn" id="lc-next-btn">&#8250;</button>
          </div>
          <button class="lc-today-btn" id="lc-today-btn">Today</button>
          <div class="lc-team-filter" id="lc-team-filter">
            ${TEAMS.map(t => `
              <button class="lc-filter-btn ${t === activeTeam ? 'active' : ''}" data-team="${t}">${t}</button>
            `).join('')}
          </div>
          <div class="lc-legend">
            ${Object.entries(TYPE_META).map(([key, meta]) => `
              <div class="lc-legend-item">
                <span class="lc-legend-dot lc-block ${meta.cls}" style="width:10px;height:10px;display:inline-block;flex-shrink:0"></span>
                <span class="lc-legend-label">${meta.name}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
      <div class="lc-warnings" id="lc-warnings"></div>
      <div class="lc-grid-wrap">
        <table class="lc-grid" id="lc-grid-table"></table>
      </div>
    `;
    return view;
  }

  /* ── SIDEBAR NAV ITEM ─────────────────────────────────────── */
  function injectNavItem() {
    // Find the Calendar nav item and insert Leave after it
    const navItems = document.querySelectorAll('[data-view]');
    let calendarItem = null;
    navItems.forEach(item => {
      if (item.dataset.view === 'calendar') calendarItem = item;
    });
    if (!calendarItem) return;

    const li = document.createElement('li');
    li.innerHTML = `
      <a class="nav-item" data-view="leave" href="#" role="button">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="1" y="3" width="14" height="11" rx="1.5" stroke-linejoin="round"/>
          <path d="M5 1v4M11 1v4M1 7h14" stroke-linecap="round"/>
          <circle cx="5" cy="10.5" r="1" fill="currentColor" stroke="none"/>
          <circle cx="8" cy="10.5" r="1" fill="currentColor" stroke="none"/>
          <circle cx="11" cy="10.5" r="1" fill="currentColor" stroke="none"/>
        </svg>
        <span>Leave</span>
      </a>
    `;

    // Insert after calendar item's parent li
    const parentLi = calendarItem.closest('li') || calendarItem.parentElement;
    if (parentLi && parentLi.parentElement) {
      parentLi.parentElement.insertBefore(li, parentLi.nextSibling);
    }
  }

  /* ── INIT ─────────────────────────────────────────────────── */
  function init() {
    // Inject CSS
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    // Seed data
    seedLeaveData();

    // Build & inject view
    const app = document.getElementById('app') || document.querySelector('.app-shell') ||
                document.querySelector('main') || document.body;
    const mainContent = document.querySelector('.main-content') ||
                        document.querySelector('[class*="content"]') ||
                        app;

    const view = buildView();
    mainContent.appendChild(view);

    // Inject nav item
    injectNavItem();

    // Wire up showView if it exists
    const origShowView = window.showView;
    window.showView = function(viewId) {
      const leaveView = document.getElementById('view-leave');
      if (leaveView) {
        leaveView.classList.remove('active');
        leaveView.style.display = '';
      }
      if (viewId === 'leave') {
        // Hide all other views
        document.querySelectorAll('.view').forEach(v => {
          v.classList.remove('active');
          v.style.display = 'none';
        });
        // Show leave view
        if (leaveView) {
          leaveView.style.display = 'flex';
          leaveView.classList.add('active');
        }
        // Update nav active state
        document.querySelectorAll('[data-view]').forEach(n => n.classList.remove('active'));
        const leaveNav = document.querySelector('[data-view="leave"]');
        if (leaveNav) leaveNav.classList.add('active');
        // Update breadcrumb / topbar if exists
        const breadcrumb = document.querySelector('.breadcrumb-current, .topbar-title, [class*="breadcrumb"] span:last-child');
        if (breadcrumb) breadcrumb.textContent = 'Leave Calendar';
        renderGrid();
        return;
      }
      if (origShowView) origShowView(viewId);
    };

    // Nav click
    document.addEventListener('click', e => {
      const navItem = e.target.closest('[data-view="leave"]');
      if (navItem) {
        e.preventDefault();
        window.showView('leave');
      }
    });

    // Controls
    document.getElementById('lc-prev-btn').addEventListener('click', () => {
      currentMonth--;
      if (currentMonth < 0) { currentMonth = 11; currentYear--; }
      renderGrid();
    });
    document.getElementById('lc-next-btn').addEventListener('click', () => {
      currentMonth++;
      if (currentMonth > 11) { currentMonth = 0; currentYear++; }
      renderGrid();
    });
    document.getElementById('lc-today-btn').addEventListener('click', () => {
      currentYear  = new Date().getFullYear();
      currentMonth = new Date().getMonth();
      renderGrid();
    });
    document.getElementById('lc-add-btn').addEventListener('click', () => openAddLeaveModal());

    document.getElementById('lc-team-filter').addEventListener('click', e => {
      const btn = e.target.closest('.lc-filter-btn');
      if (!btn) return;
      activeTeam = btn.dataset.team;
      document.querySelectorAll('.lc-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderGrid();
    });

    // Initial render (in case view is shown)
    renderGrid();

    window.__afLeaveCalendar = { openAddLeave: openAddLeaveModal, renderGrid, leaveData };
  }

  // Wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
