/**
 * AramcoFlow — Operational Activity Feed
 * Self-contained feature module. Injects nav item, view HTML, CSS, and wires
 * all interactions. No external dependencies. Works with app.js showView().
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // 1. CSS INJECTION
  // ---------------------------------------------------------------------------

  function injectStyles() {
    if (document.getElementById('af-styles')) return;

    const style = document.createElement('style');
    style.id = 'af-styles';
    style.textContent = `
      /* ── Design tokens (scoped to activity view) ─────────────────────────── */
      #view-activity {
        --af-accent:    oklch(65% 0.18 195);
        --af-purple:    oklch(65% 0.18 285);
        --af-red:       oklch(62% 0.22 25);
        --af-amber:     oklch(68% 0.18 45);
        --af-blue:      oklch(65% 0.15 240);
        --af-bg-base:   oklch(10% 0.005 240);
        --af-bg-surf:   oklch(13% 0.006 240);
        --af-bg-elev:   oklch(16% 0.007 240);
        --af-bg-hov:    oklch(19% 0.008 240);
        --af-bdr-sub:   oklch(22% 0.008 240 / 0.7);
        --af-bdr-def:   oklch(28% 0.010 240);
        --af-txt-pri:   oklch(92% 0.003 240);
        --af-txt-sec:   oklch(60% 0.008 240);
        --af-txt-ter:   oklch(42% 0.006 240);
        --af-font-disp: 'Plus Jakarta Sans', system-ui, sans-serif;
        --af-font-mono: 'DM Mono', monospace;
      }

      /* ── View shell ───────────────────────────────────────────────────────── */
      #view-activity {
        display: none;
        flex-direction: column;
        height: calc(100vh - 52px);
        overflow: hidden;
        background: var(--af-bg-base);
        font-family: var(--af-font-disp);
      }
      #view-activity.active {
        display: flex;
      }

      /* ── Header ───────────────────────────────────────────────────────────── */
      .af-header {
        flex-shrink: 0;
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        padding: 28px 28px 0;
        gap: 16px;
      }
      .af-header-left {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .af-eyebrow {
        font-family: var(--af-font-mono);
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: var(--af-accent);
      }
      .af-title {
        font-size: 22px;
        font-weight: 700;
        color: var(--af-txt-pri);
        margin: 0;
        line-height: 1.2;
        letter-spacing: -0.02em;
      }
      .af-subtitle {
        font-size: 12px;
        color: var(--af-txt-ter);
        margin: 2px 0 0;
        line-height: 1.5;
      }
      .af-header-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
        padding-bottom: 4px;
      }
      .af-live-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-family: var(--af-font-mono);
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.08em;
        color: oklch(68% 0.20 145);
        background: oklch(68% 0.20 145 / 0.10);
        border: 1px solid oklch(68% 0.20 145 / 0.25);
        border-radius: 9999px;
        padding: 4px 10px 4px 8px;
      }
      .af-live-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: oklch(68% 0.20 145);
        animation: af-pulse 2s ease-in-out infinite;
        flex-shrink: 0;
      }
      @keyframes af-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50%       { opacity: 0.5; transform: scale(0.85); }
      }

      /* ── Filter tabs ──────────────────────────────────────────────────────── */
      .af-filters {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 18px 28px 0;
        border-bottom: 1px solid var(--af-bdr-sub);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .af-filters::-webkit-scrollbar { display: none; }
      .af-tab {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-family: var(--af-font-disp);
        font-size: 12px;
        font-weight: 500;
        color: var(--af-txt-sec);
        background: transparent;
        border: none;
        border-bottom: 2px solid transparent;
        padding: 6px 10px 10px;
        cursor: pointer;
        transition: color 140ms, border-color 140ms;
        white-space: nowrap;
      }
      .af-tab:hover {
        color: var(--af-txt-pri);
      }
      .af-tab.active {
        color: var(--af-txt-pri);
        border-bottom-color: var(--af-accent);
      }
      .af-tab-count {
        font-family: var(--af-font-mono);
        font-size: 10px;
        font-weight: 500;
        background: var(--af-bg-elev);
        color: var(--af-txt-ter);
        border-radius: 9999px;
        padding: 1px 6px;
        min-width: 18px;
        text-align: center;
        transition: background 140ms, color 140ms;
      }
      .af-tab.active .af-tab-count {
        background: color-mix(in oklch, var(--af-accent) 15%, transparent);
        color: var(--af-accent);
      }

      /* ── Feed scroll area ─────────────────────────────────────────────────── */
      .af-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 0 0 24px;
        scrollbar-width: thin;
        scrollbar-color: var(--af-bdr-def) transparent;
      }
      .af-scroll::-webkit-scrollbar { width: 4px; }
      .af-scroll::-webkit-scrollbar-track { background: transparent; }
      .af-scroll::-webkit-scrollbar-thumb {
        background: var(--af-bdr-def);
        border-radius: 9999px;
      }

      /* ── Section dividers ─────────────────────────────────────────────────── */
      .af-divider {
        font-family: var(--af-font-mono);
        font-size: 10px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--af-txt-ter);
        padding: 20px 28px 8px;
        display: flex;
        align-items: center;
        gap: 12px;
        position: sticky;
        top: 0;
        background: var(--af-bg-base);
        z-index: 2;
      }
      .af-divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--af-bdr-sub);
      }

      /* ── Activity entry ───────────────────────────────────────────────────── */
      .af-entry {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px 28px 12px 25px;
        border-left: 3px solid transparent;
        transition: background 120ms, border-color 120ms;
        position: relative;
        cursor: default;
      }
      .af-entry:hover {
        background: var(--af-bg-hov);
      }
      .af-entry[data-type="WO"]       { border-left-color: var(--af-accent); }
      .af-entry[data-type="CAMPAIGN"] { border-left-color: var(--af-purple); }
      .af-entry[data-type="NCR"]      { border-left-color: var(--af-red); }
      .af-entry[data-type="SAFETY"]   { border-left-color: var(--af-amber); }
      .af-entry[data-type="FACILITY"] { border-left-color: var(--af-blue); }

      /* New entry highlight flash */
      .af-entry-new {
        animation: af-entry-flash 2.5s ease-out forwards;
      }
      @keyframes af-entry-flash {
        0%   { background: color-mix(in oklch, var(--af-accent) 12%, transparent); }
        40%  { background: color-mix(in oklch, var(--af-accent) 6%, transparent); }
        100% { background: transparent; }
      }

      /* Hidden by filter */
      .af-entry.af-hidden {
        display: none;
      }

      /* ── Avatar ───────────────────────────────────────────────────────────── */
      .af-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: var(--af-font-disp);
        font-size: 11px;
        font-weight: 700;
        color: oklch(95% 0.005 240);
        flex-shrink: 0;
        margin-top: 1px;
        letter-spacing: 0.02em;
      }

      /* ── Type badge ───────────────────────────────────────────────────────── */
      .af-type-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-family: var(--af-font-mono);
        font-size: 9px;
        font-weight: 600;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        border-radius: 3px;
        padding: 2px 5px;
        flex-shrink: 0;
        margin-top: 2px;
      }
      .af-type-badge[data-type="WO"]       { color: var(--af-accent); background: color-mix(in oklch, var(--af-accent) 12%, transparent); }
      .af-type-badge[data-type="CAMPAIGN"] { color: var(--af-purple); background: color-mix(in oklch, var(--af-purple) 12%, transparent); }
      .af-type-badge[data-type="NCR"]      { color: var(--af-red);    background: color-mix(in oklch, var(--af-red)    12%, transparent); }
      .af-type-badge[data-type="SAFETY"]   { color: var(--af-amber);  background: color-mix(in oklch, var(--af-amber)  12%, transparent); }
      .af-type-badge[data-type="FACILITY"] { color: var(--af-blue);   background: color-mix(in oklch, var(--af-blue)   12%, transparent); }

      /* ── Entry body ───────────────────────────────────────────────────────── */
      .af-body {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .af-text {
        font-size: 13px;
        line-height: 1.55;
        color: var(--af-txt-sec);
      }
      .af-text strong {
        color: var(--af-txt-pri);
        font-weight: 600;
      }
      .af-ref {
        color: var(--af-accent);
        text-decoration: none;
        font-weight: 500;
        font-family: var(--af-font-mono);
        font-size: 12px;
      }
      .af-ref:hover { text-decoration: underline; }
      .af-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .af-time {
        font-family: var(--af-font-mono);
        font-size: 11px;
        color: var(--af-txt-ter);
        flex-shrink: 0;
      }
      .af-link-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-family: var(--af-font-mono);
        font-size: 10px;
        color: var(--af-txt-ter);
        background: var(--af-bg-elev);
        border: 1px solid var(--af-bdr-sub);
        border-radius: 4px;
        padding: 2px 7px;
        text-decoration: none;
        transition: background 120ms, color 120ms;
      }
      .af-link-chip:hover {
        background: var(--af-bg-hov);
        color: var(--af-txt-sec);
      }

      /* ── Type icon column ─────────────────────────────────────────────────── */
      .af-icon {
        width: 28px;
        height: 28px;
        border-radius: 5px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .af-icon svg { width: 13px; height: 13px; }
      .af-icon[data-type="WO"]       { background: color-mix(in oklch, var(--af-accent) 10%, transparent); color: var(--af-accent); }
      .af-icon[data-type="CAMPAIGN"] { background: color-mix(in oklch, var(--af-purple) 10%, transparent); color: var(--af-purple); }
      .af-icon[data-type="NCR"]      { background: color-mix(in oklch, var(--af-red)    10%, transparent); color: var(--af-red); }
      .af-icon[data-type="SAFETY"]   { background: color-mix(in oklch, var(--af-amber)  10%, transparent); color: var(--af-amber); }
      .af-icon[data-type="FACILITY"] { background: color-mix(in oklch, var(--af-blue)   10%, transparent); color: var(--af-blue); }

      /* ── Empty state ──────────────────────────────────────────────────────── */
      .af-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 48px 28px;
        gap: 10px;
        color: var(--af-txt-ter);
        font-size: 13px;
      }
      .af-empty svg {
        width: 32px;
        height: 32px;
        opacity: 0.35;
      }

      /* ── Status bar ───────────────────────────────────────────────────────── */
      .af-statusbar {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 28px;
        background: var(--af-bg-surf);
        border-top: 1px solid var(--af-bdr-sub);
        font-family: var(--af-font-mono);
        font-size: 11px;
        color: var(--af-txt-ter);
      }
      .af-status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: oklch(68% 0.20 145);
        animation: af-pulse 2s ease-in-out infinite;
        flex-shrink: 0;
      }
      .af-status-count {
        margin-left: auto;
        color: var(--af-txt-ter);
      }

      /* ── Nav badge ────────────────────────────────────────────────────────── */
      .af-nav-live {
        font-family: var(--af-font-mono);
        font-size: 9px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: oklch(68% 0.20 145);
        background: oklch(68% 0.20 145 / 0.12);
        border: 1px solid oklch(68% 0.20 145 / 0.25);
        border-radius: 9999px;
        padding: 1px 5px;
        margin-left: auto;
        flex-shrink: 0;
        animation: af-pulse 2.8s ease-in-out infinite;
      }

      /* ── Toast notification ───────────────────────────────────────────────── */
      .af-toast {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        font-family: var(--af-font-mono);
        font-size: 11px;
        font-weight: 500;
        color: var(--af-accent);
        background: color-mix(in oklch, var(--af-accent) 8%, var(--af-bg-surf));
        border-bottom: 1px solid color-mix(in oklch, var(--af-accent) 20%, transparent);
        padding: 7px 16px;
        animation: af-toast-in 200ms ease both;
      }
      .af-toast-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: var(--af-accent);
        animation: af-pulse 1.5s ease-in-out infinite;
      }
      @keyframes af-toast-in {
        from { opacity: 0; transform: translateY(-8px); }
        to   { opacity: 1; transform: translateY(0); }
      }
      @keyframes af-toast-out {
        from { opacity: 1; transform: translateY(0); }
        to   { opacity: 0; transform: translateY(-8px); }
      }
    `;
    document.head.appendChild(style);
  }

  // ---------------------------------------------------------------------------
  // 2. DATA — 30 canonical entries (newest first per spec)
  // ---------------------------------------------------------------------------

  /* Category → filter tab key mapping */
  const TYPE_TAB = {
    WO:       'work-orders',
    CAMPAIGN: 'campaigns',
    SAFETY:   'safety',
    NCR:      'ncrs',
    FACILITY: 'facility',
  };

  /* Color token per type */
  const TYPE_COLOR = {
    WO:       'var(--af-accent)',
    CAMPAIGN: 'var(--af-purple)',
    NCR:      'var(--af-red)',
    SAFETY:   'var(--af-amber)',
    FACILITY: 'var(--af-blue)',
  };

  const ENTRIES = [
    {
      id: 1,
      type: 'WO',
      actor: 'Mohammed Al-Rashid',
      text: '<strong>Mohammed Al-Rashid</strong> closed Work Order <a class="af-ref" href="#">WO-1041</a> — Compressor Maintenance Unit-7',
      time: '2m ago',
      link: null,
    },
    {
      id: 2,
      type: 'CAMPAIGN',
      actor: 'Sara Al-Hamdan',
      text: '<strong>Sara Al-Hamdan</strong> launched Campaign 5 "Q2 Integrity Drive"',
      time: '8m ago',
      link: null,
    },
    {
      id: 3,
      type: 'NCR',
      actor: 'Ali Hassan',
      text: '<strong>Ali Hassan</strong> raised <a class="af-ref" href="#">NCR-0089</a> on WO-1042 — Weld seam non-conformity detected',
      time: '15m ago',
      link: null,
    },
    {
      id: 4,
      type: 'SAFETY',
      actor: 'Inspection Officer',
      text: 'Inspection Officer logged Safety Observation <a class="af-ref" href="#">SO-441</a> at Facility B-3',
      time: '22m ago',
      link: null,
    },
    {
      id: 5,
      type: 'WO',
      actor: 'Khalid Ibrahim',
      text: '<strong>Khalid Ibrahim</strong> updated Work Order <a class="af-ref" href="#">WO-1044</a> due date to March 20',
      time: '35m ago',
      link: null,
    },
    {
      id: 6,
      type: 'FACILITY',
      actor: 'Asset Manager',
      text: '<strong>Asset Manager</strong> updated Facility Status: Gas Compression Train 2 &#8594; <strong>Maintenance Hold</strong>',
      time: '1h ago',
      link: null,
    },
    {
      id: 7,
      type: 'WO',
      actor: 'Feras Al-Ghamdi',
      text: '<strong>Feras Al-Ghamdi</strong> assigned <a class="af-ref" href="#">WO-1052</a> to Drilling Team',
      time: '1h ago',
      link: null,
    },
    {
      id: 8,
      type: 'NCR',
      actor: 'QA Lead',
      text: 'QA Lead closed <a class="af-ref" href="#">NCR-0086</a> — Resolved: Pipe coating defect corrected',
      time: '1h ago',
      link: null,
    },
    {
      id: 9,
      type: 'CAMPAIGN',
      actor: 'System',
      text: 'Campaign 4 progress updated to <strong>67%</strong> — automated',
      time: '2h ago',
      link: null,
    },
    {
      id: 10,
      type: 'WO',
      actor: 'Nora Al-Zahrani',
      text: '<strong>Nora Al-Zahrani</strong> commented on <a class="af-ref" href="#">WO-1031</a> — Vendor contacted for emergency part',
      time: '2h ago',
      link: null,
    },
    {
      id: 11,
      type: 'SAFETY',
      actor: 'HSE Officer',
      text: 'HSE Officer completed Safety Walkthrough at <strong>Wellhead Cluster 12</strong>',
      time: '3h ago',
      link: null,
    },
    {
      id: 12,
      type: 'WO',
      actor: 'Mohammed Al-Rashid',
      text: '<strong>Mohammed Al-Rashid</strong> opened Work Order <a class="af-ref" href="#">WO-1055</a> — Pressure Relief Valve Calibration',
      time: '3h ago',
      link: null,
    },
    {
      id: 13,
      type: 'CAMPAIGN',
      actor: 'System',
      text: 'Campaign 3 archived — all 24 Work Orders closed',
      time: '4h ago',
      link: null,
    },
    {
      id: 14,
      type: 'NCR',
      actor: 'Ali Hassan',
      text: '<strong>Ali Hassan</strong> updated <a class="af-ref" href="#">NCR-0089</a> priority to <strong>Critical</strong>',
      time: '4h ago',
      link: null,
    },
    {
      id: 15,
      type: 'FACILITY',
      actor: 'System',
      text: 'Maintenance complete: Gas Separator Unit-4 returned to <strong>service</strong>',
      time: '5h ago',
      link: null,
    },
    {
      id: 16,
      type: 'WO',
      actor: 'Sara Al-Hamdan',
      text: '<strong>Sara Al-Hamdan</strong> closed <a class="af-ref" href="#">WO-1039</a> — Pipeline Cathodic Protection Survey',
      time: '5h ago',
      link: null,
    },
    {
      id: 17,
      type: 'CAMPAIGN',
      actor: 'System',
      text: 'Sprint Review scheduled for Campaign 4 — March 14, 10:00 AM',
      time: '6h ago',
      link: null,
    },
    {
      id: 18,
      type: 'SAFETY',
      actor: 'System',
      text: 'Near-miss report filed: Forklift incident at <strong>Storage Yard C</strong>',
      time: '7h ago',
      link: null,
    },
    {
      id: 19,
      type: 'WO',
      actor: 'Khalid Ibrahim',
      text: '<strong>Khalid Ibrahim</strong> created <a class="af-ref" href="#">WO-1056</a> — Turbine Bearing Replacement — Man-hrs: 24',
      time: '8h ago',
      link: null,
    },
    {
      id: 20,
      type: 'NCR',
      actor: 'QA Lead',
      text: 'QA Lead raised <a class="af-ref" href="#">NCR-0090</a> — Flange bolt torque out of spec on WO-1047',
      time: 'Yesterday',
      link: null,
    },
    {
      id: 21,
      type: 'FACILITY',
      actor: 'Asset Manager',
      text: 'Asset: Crude Oil Pump Station 7 status changed to <strong>Operational</strong>',
      time: 'Yesterday',
      link: null,
    },
    {
      id: 22,
      type: 'WO',
      actor: 'Feras Al-Ghamdi',
      text: '<strong>Feras Al-Ghamdi</strong> closed 5 Work Orders in Campaign 4 (bulk close)',
      time: 'Yesterday',
      link: null,
    },
    {
      id: 23,
      type: 'CAMPAIGN',
      actor: 'Engineering Lead',
      text: 'Campaign 5 Work Package breakdown approved by <strong>Engineering Lead</strong>',
      time: 'Yesterday',
      link: null,
    },
    {
      id: 24,
      type: 'SAFETY',
      actor: 'HSE Officer',
      text: 'Fire extinguisher inspections completed across all <strong>12 zones</strong>',
      time: '2d ago',
      link: null,
    },
    {
      id: 25,
      type: 'WO',
      actor: 'Nora Al-Zahrani',
      text: '<strong>Nora Al-Zahrani</strong> escalated <a class="af-ref" href="#">WO-1031</a> to Operations Manager',
      time: '2d ago',
      link: null,
    },
    {
      id: 26,
      type: 'NCR',
      actor: 'Engineering',
      text: '<a class="af-ref" href="#">NCR-0087</a> disposition approved — Accept with deviation, Engineering sign-off complete',
      time: '2d ago',
      link: null,
    },
    {
      id: 27,
      type: 'FACILITY',
      actor: 'Asset Manager',
      text: 'Shutdown Window confirmed: Facility A-1 offline <strong>March 22–25</strong>',
      time: '2d ago',
      link: null,
    },
    {
      id: 28,
      type: 'WO',
      actor: 'Mohammed Al-Rashid',
      text: '<strong>Mohammed Al-Rashid</strong> updated <a class="af-ref" href="#">WO-1044</a> status: In Progress &#8594; <strong>Blocked</strong>',
      time: '3d ago',
      link: null,
    },
    {
      id: 29,
      type: 'CAMPAIGN',
      actor: 'System',
      text: 'Campaign 4 milestone achieved: <strong>50% completion</strong> ahead of schedule',
      time: '3d ago',
      link: null,
    },
    {
      id: 30,
      type: 'SAFETY',
      actor: 'HSE Officer',
      text: 'HSE Training completed: 14 engineers — Permit to Work refresher',
      time: '3d ago',
      link: null,
    },
  ];

  /* Live simulation pool — new entries injected every 25s */
  const LIVE_POOL = [
    () => ({ type: 'WO',       actor: 'Mohammed Al-Rashid', text: '<strong>Mohammed Al-Rashid</strong> updated Work Order <a class="af-ref" href="#">WO-1057</a> to <strong>In Review</strong>', time: 'just now' }),
    () => ({ type: 'SAFETY',   actor: 'HSE Officer',        text: 'HSE Officer logged a new Safety Observation at <strong>Pump Station 4</strong>', time: 'just now' }),
    () => ({ type: 'CAMPAIGN', actor: 'Sara Al-Hamdan',     text: '<strong>Sara Al-Hamdan</strong> added 2 Work Orders to Campaign 5 scope', time: 'just now' }),
    () => ({ type: 'NCR',      actor: 'QA Lead',            text: '<strong>QA Lead</strong> raised <a class="af-ref" href="#">NCR-0091</a> — Coating thickness deviation on riser section', time: 'just now' }),
    () => ({ type: 'FACILITY', actor: 'Asset Manager',      text: 'Wellhead Cluster 7 transferred to <strong>Standby</strong> mode', time: 'just now' }),
    () => ({ type: 'WO',       actor: 'Khalid Ibrahim',     text: '<strong>Khalid Ibrahim</strong> closed <a class="af-ref" href="#">WO-1058</a> — Generator PM complete', time: 'just now' }),
    () => ({ type: 'CAMPAIGN', actor: 'System',             text: 'Campaign 5 progress updated to <strong>12%</strong> — automated', time: 'just now' }),
    () => ({ type: 'SAFETY',   actor: 'Inspection Officer', text: 'Permit-to-Work <strong>PTW-0812</strong> approved at Manifold Area B', time: 'just now' }),
  ];

  // ---------------------------------------------------------------------------
  // 3. HELPERS
  // ---------------------------------------------------------------------------

  /** Deterministic avatar color from actor name */
  function avatarBg(name) {
    if (name === 'System') return 'oklch(18% 0.005 240)';
    let h = 0;
    for (let i = 0; i < name.length; i++) {
      h = (name.charCodeAt(i) + ((h << 5) - h)) | 0;
    }
    const hues    = [195, 260, 310, 25, 55, 145, 220, 330, 170];
    const chromas = [0.14, 0.16, 0.18, 0.12];
    const hue     = hues[Math.abs(h) % hues.length];
    const chroma  = chromas[Math.abs(h >> 4) % chromas.length];
    return `oklch(42% ${chroma} ${hue})`;
  }

  /** 1–2 char initials */
  function initials(name) {
    if (name === 'System') return '\u2699';
    const parts = name.trim().split(/\s+/);
    return parts.length === 1
      ? parts[0][0].toUpperCase()
      : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /** SVG icon per type */
  function typeIcon(type) {
    const icons = {
      WO: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
             <rect x="2.5" y="3" width="11" height="11" rx="1.5"/>
             <path d="M5.5 3V2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1M5 8h6M5 10.5h4"/>
           </svg>`,
      CAMPAIGN: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                   <polyline points="1.5,12 5,8 8,10.5 11.5,5.5 14.5,8"/>
                   <polyline points="11.5,5.5 14.5,5.5 14.5,8.5"/>
                 </svg>`,
      NCR: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="8" cy="8" r="6"/>
              <path d="M8 5v3.5"/>
              <circle cx="8" cy="11" r="0.6" fill="currentColor" stroke="none"/>
            </svg>`,
      SAFETY: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                 <path d="M8 1.5 L13 4v3.5c0 3-2 5-5 6.5C5 12.5 3 10.5 3 7.5V4z"/>
                 <path d="M5.5 8l2 2 3-3"/>
               </svg>`,
      FACILITY: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                   <rect x="1.5" y="7" width="13" height="7.5" rx="1"/>
                   <path d="M4.5 7V4.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V7"/>
                   <path d="M6 11h4M8 9v4"/>
                 </svg>`,
    };
    return icons[type] || icons['WO'];
  }

  /** Build a single activity entry element */
  function buildEntry(data, isNew) {
    const el = document.createElement('div');
    el.className = 'af-entry' + (isNew ? ' af-entry-new' : '');
    el.dataset.type = data.type;
    el.dataset.tab  = TYPE_TAB[data.type];

    const bg = avatarBg(data.actor);
    const isSystem = (data.actor === 'System');
    const avatarStyle = isSystem
      ? `background:${bg}; color:var(--af-txt-ter); font-size:14px;`
      : `background:${bg};`;

    el.innerHTML = `
      <div class="af-avatar" style="${avatarStyle}">${initials(data.actor)}</div>
      <div class="af-body">
        <div class="af-text">${data.text}</div>
        <div class="af-meta">
          <span class="af-time">${data.time}</span>
          <span class="af-type-badge" data-type="${data.type}">${data.type}</span>
        </div>
      </div>
      <div class="af-icon" data-type="${data.type}">${typeIcon(data.type)}</div>
    `;

    return el;
  }

  // ---------------------------------------------------------------------------
  // 4. INJECT NAV ITEM
  // ---------------------------------------------------------------------------

  function injectNavItem() {
    if (document.querySelector('.nav-item[data-view="activity"]')) return;

    const btn = document.createElement('button');
    btn.className = 'nav-item';
    btn.dataset.view = 'activity';
    btn.innerHTML = `
      <svg class="nav-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
        <polyline points="1,9 4,5 7,8 10,3 13,6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="13" cy="6" r="1.5" fill="currentColor"/>
      </svg>
      <span class="nav-label">Activity</span>
      <span class="af-nav-live">Live</span>
    `;

    // The nav-item click is handled globally by app.js via data-view attribute.
    // We also wire a direct fallback for safety:
    btn.addEventListener('click', () => {
      if (typeof showView === 'function') showView('activity');
    });

    // Append after existing nav items in the first nav-section
    const navList = document.querySelector('.nav-list') || document.querySelector('.nav-section');
    if (navList) {
      navList.appendChild(btn);
    } else {
      const sidebarNav = document.querySelector('.sidebar-nav');
      if (sidebarNav) sidebarNav.appendChild(btn);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. INJECT VIEW HTML
  // ---------------------------------------------------------------------------

  function injectViewHTML() {
    if (document.getElementById('view-activity')) return;

    const section = document.createElement('section');
    section.className = 'view';
    section.id = 'view-activity';

    section.innerHTML = `
      <!-- Header -->
      <div class="af-header">
        <div class="af-header-left">
          <span class="af-eyebrow">Operations</span>
          <h1 class="af-title">Activity Feed</h1>
          <p class="af-subtitle">Real-time operational events across all campaigns and facilities</p>
        </div>
        <div class="af-header-right">
          <div class="af-live-badge">
            <span class="af-live-dot"></span>
            Live
          </div>
        </div>
      </div>

      <!-- Filter tabs -->
      <div class="af-filters" role="tablist" aria-label="Activity filter">
        <button class="af-tab active" data-tab="all" role="tab" aria-selected="true">
          All
          <span class="af-tab-count" id="af-cnt-all">30</span>
        </button>
        <button class="af-tab" data-tab="work-orders" role="tab" aria-selected="false">
          Work Orders
          <span class="af-tab-count" id="af-cnt-work-orders">0</span>
        </button>
        <button class="af-tab" data-tab="campaigns" role="tab" aria-selected="false">
          Campaigns
          <span class="af-tab-count" id="af-cnt-campaigns">0</span>
        </button>
        <button class="af-tab" data-tab="safety" role="tab" aria-selected="false">
          Safety
          <span class="af-tab-count" id="af-cnt-safety">0</span>
        </button>
        <button class="af-tab" data-tab="ncrs" role="tab" aria-selected="false">
          NCRs
          <span class="af-tab-count" id="af-cnt-ncrs">0</span>
        </button>
        <button class="af-tab" data-tab="facility" role="tab" aria-selected="false">
          Facility
          <span class="af-tab-count" id="af-cnt-facility">0</span>
        </button>
      </div>

      <!-- Scrollable feed -->
      <div class="af-scroll" id="af-scroll">
        <div id="af-feed">
          <div class="af-divider" id="af-divider-today">Today</div>
          <!-- entries injected by JS -->
        </div>
      </div>

      <!-- Status bar -->
      <div class="af-statusbar">
        <span class="af-status-dot"></span>
        <span>Live — updates every 25s</span>
        <span class="af-status-count" id="af-event-count">30 events</span>
      </div>
    `;

    /* Find the main content container that holds other views */
    const host =
      document.getElementById('main-content') ||
      document.getElementById('content-area') ||
      document.querySelector('main.main-content') ||
      document.querySelector('main') ||
      document.body;

    host.appendChild(section);
  }

  // ---------------------------------------------------------------------------
  // 6. POPULATE FEED
  // ---------------------------------------------------------------------------

  /* Track which entries are "today" vs older for divider placement */
  const TODAY_IDS  = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  /* IDs 20–23 are Yesterday, 24–30 are 2d–3d ago */

  function populateFeed() {
    const feed = document.getElementById('af-feed');
    if (!feed) return;

    const todayDivider = feed.querySelector('#af-divider-today');

    /* Split entries into buckets */
    const todayEntries     = ENTRIES.filter(e => TODAY_IDS.includes(e.id));
    const yesterdayEntries = ENTRIES.filter(e => e.time === 'Yesterday');
    const olderEntries     = ENTRIES.filter(e => e.time !== 'Yesterday' && !TODAY_IDS.includes(e.id));

    /* Inject today entries after the Today divider */
    todayEntries.forEach(data => {
      feed.appendChild(buildEntry(data, false));
    });

    /* Yesterday divider */
    if (yesterdayEntries.length) {
      const yd = document.createElement('div');
      yd.className = 'af-divider';
      yd.textContent = 'Yesterday';
      feed.appendChild(yd);
      yesterdayEntries.forEach(data => feed.appendChild(buildEntry(data, false)));
    }

    /* Earlier divider */
    if (olderEntries.length) {
      const ed = document.createElement('div');
      ed.className = 'af-divider';
      ed.textContent = 'Earlier';
      feed.appendChild(ed);
      olderEntries.forEach(data => feed.appendChild(buildEntry(data, false)));
    }

    refreshCounts();
  }

  // ---------------------------------------------------------------------------
  // 7. COUNTS
  // ---------------------------------------------------------------------------

  function refreshCounts() {
    const feed = document.getElementById('af-feed');
    if (!feed) return;

    const all = feed.querySelectorAll('.af-entry');
    const setCount = (id, n) => { const el = document.getElementById(id); if (el) el.textContent = n; };

    setCount('af-cnt-all',         all.length);
    setCount('af-cnt-work-orders', feed.querySelectorAll('.af-entry[data-tab="work-orders"]').length);
    setCount('af-cnt-campaigns',   feed.querySelectorAll('.af-entry[data-tab="campaigns"]').length);
    setCount('af-cnt-safety',      feed.querySelectorAll('.af-entry[data-tab="safety"]').length);
    setCount('af-cnt-ncrs',        feed.querySelectorAll('.af-entry[data-tab="ncrs"]').length);
    setCount('af-cnt-facility',    feed.querySelectorAll('.af-entry[data-tab="facility"]').length);

    const countEl = document.getElementById('af-event-count');
    if (countEl) countEl.textContent = all.length + ' events';
  }

  // ---------------------------------------------------------------------------
  // 8. FILTER LOGIC
  // ---------------------------------------------------------------------------

  let currentTab = 'all';

  function applyFilter(tab) {
    currentTab = tab;

    const feed = document.getElementById('af-feed');
    if (!feed) return;

    feed.querySelectorAll('.af-entry').forEach(entry => {
      const show = tab === 'all' || entry.dataset.tab === tab;
      entry.classList.toggle('af-hidden', !show);
    });

    /* Update tab active states */
    document.querySelectorAll('.af-tab').forEach(t => {
      const active = t.dataset.tab === tab;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    /* Empty state */
    const visible = feed.querySelectorAll('.af-entry:not(.af-hidden)');
    let emptyEl = feed.querySelector('.af-empty');
    if (visible.length === 0) {
      if (!emptyEl) {
        emptyEl = document.createElement('div');
        emptyEl.className = 'af-empty';
        emptyEl.innerHTML = `
          <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <circle cx="16" cy="16" r="12"/>
            <path d="M16 11v5M16 20v1"/>
          </svg>
          <span>No activity in this category yet</span>
        `;
        feed.appendChild(emptyEl);
      }
    } else if (emptyEl) {
      emptyEl.remove();
    }
  }

  function bindFilterTabs() {
    document.querySelectorAll('.af-tab').forEach(tab => {
      tab.addEventListener('click', () => applyFilter(tab.dataset.tab));
    });
  }

  // ---------------------------------------------------------------------------
  // 9. LIVE SIMULATION — every 25 seconds
  // ---------------------------------------------------------------------------

  let liveTimer    = null;
  let livePoolIdx  = 0;

  function injectLiveEntry() {
    const feed = document.getElementById('af-feed');
    const scroll = document.getElementById('af-scroll');
    if (!feed) return;

    const data = LIVE_POOL[livePoolIdx % LIVE_POOL.length]();
    livePoolIdx++;

    const entry = buildEntry(data, true);
    entry.dataset.tab = TYPE_TAB[data.type];

    /* Apply current filter visibility */
    if (currentTab !== 'all' && entry.dataset.tab !== currentTab) {
      entry.classList.add('af-hidden');
    }

    /* Insert at top of feed — before first real entry, after Today divider */
    const todayDivider = feed.querySelector('.af-divider');
    const firstEntry   = feed.querySelector('.af-entry');

    if (firstEntry) {
      feed.insertBefore(entry, firstEntry);
    } else if (todayDivider) {
      todayDivider.insertAdjacentElement('afterend', entry);
    } else {
      feed.prepend(entry);
    }

    /* Show a sticky toast notification */
    showToast();

    /* Remove the flash class after animation completes */
    entry.addEventListener('animationend', () => {
      entry.classList.remove('af-entry-new');
    }, { once: true });

    refreshCounts();
  }

  function showToast() {
    const scroll = document.getElementById('af-scroll');
    if (!scroll) return;

    /* Remove any existing toast */
    const prev = scroll.querySelector('.af-toast');
    if (prev) prev.remove();

    const toast = document.createElement('div');
    toast.className = 'af-toast';
    toast.innerHTML = `<span class="af-toast-dot"></span>New activity`;
    scroll.insertBefore(toast, scroll.firstChild);

    setTimeout(() => {
      toast.style.animation = 'af-toast-out 200ms ease forwards';
      toast.addEventListener('animationend', () => toast.remove(), { once: true });
    }, 3000);
  }

  function startLiveTimer() {
    if (liveTimer) return;
    liveTimer = setInterval(injectLiveEntry, 25000);
  }

  function stopLiveTimer() {
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
  }

  // ---------------------------------------------------------------------------
  // 10. VISIBILITY WATCHER
  // ---------------------------------------------------------------------------

  function watchViewVisibility() {
    const view = document.getElementById('view-activity');
    if (!view) return;

    const observer = new MutationObserver(() => {
      if (view.classList.contains('active')) {
        startLiveTimer();
      } else {
        stopLiveTimer();
      }
    });
    observer.observe(view, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------------------------------------------------------------------------
  // 11. BREADCRUMB PATCH — teach app.js about the activity view label
  // ---------------------------------------------------------------------------

  function patchBreadcrumb() {
    /* app.js reads from a `labels` object inside showView(). Since we can't
       modify app.js, we intercept the next showView call for 'activity' by
       hooking into the MutationObserver result — the breadcrumb is updated
       whenever the view becomes active. We update it ourselves as a fallback. */
    const view = document.getElementById('view-activity');
    if (!view) return;

    new MutationObserver(() => {
      if (view.classList.contains('active')) {
        const bc = document.getElementById('breadcrumb');
        if (bc) {
          bc.innerHTML = `
            <span class="bc-item bc-link">Upstream Operations</span>
            <span class="bc-sep">›</span>
            <span class="bc-item">Activity Feed</span>
          `;
        }
      }
    }).observe(view, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------------------------------------------------------------------------
  // 12. INIT
  // ---------------------------------------------------------------------------

  function init() {
    injectStyles();
    injectNavItem();
    injectViewHTML();
    populateFeed();
    bindFilterTabs();
    watchViewVisibility();
    patchBreadcrumb();

    /* If already on activity view on load, start timer */
    const view = document.getElementById('view-activity');
    if (view && view.classList.contains('active')) {
      startLiveTimer();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
