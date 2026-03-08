/**
 * AramcoFlow — Work Order Dependency Links
 * ─────────────────────────────────────────
 * Renders "Blocks / Blocked By" dependency indicators on:
 *   · Kanban cards   (.task-card)       — chip row + chain icon + red border
 *   · Backlog rows   (.issue-row)       — chip row after meta
 *   · Task Modal     (#task-modal)      — dependencies section in sidebar
 *   · Dashboard/Topbar                  — blocked WOs counter chip
 *
 * Also shows a hover tooltip chain panel when hovering the chain icon.
 *
 * No external dependencies. Self-contained IIFE. Exports window.Dependencies.
 *
 * @module feature-dependencies
 */

(function (global) {
  'use strict';

  // ─── CSS Namespace ────────────────────────────────────────────────────────────
  const NS = 'dep';

  // ─── Dependency Map ───────────────────────────────────────────────────────────
  /**
   * Static dependency map. Keys are WO IDs in "WO-XXXX" format.
   * In production this would be fetched from an API.
   */
  const DEPENDENCIES = {
    'WO-1031': { blocks: ['WO-1044', 'WO-1052'], blockedBy: [] },
    'WO-1041': { blocks: [], blockedBy: ['WO-1055'] },
    'WO-1042': { blocks: ['WO-1047'], blockedBy: ['WO-1031'] },
    'WO-1044': { blocks: ['WO-1055'], blockedBy: ['WO-1031'] },
    'WO-1047': { blocks: ['WO-1056'], blockedBy: ['WO-1042'] },
    'WO-1052': { blocks: [], blockedBy: ['WO-1031'] },
    'WO-1055': { blocks: [], blockedBy: ['WO-1041', 'WO-1044'] },
    'WO-1056': { blocks: [], blockedBy: ['WO-1047'] },
  };

  /**
   * Supplemental display metadata for WOs referenced in deps.
   * Provides a short title and status for the modal section.
   */
  const WO_META = {
    'WO-1031': { title: 'Pipeline Integrity Check',       status: 'In Progress', late: true  },
    'WO-1041': { title: 'Compressor Overhaul A-7',        status: 'In Progress', late: false },
    'WO-1042': { title: 'Valve Replacement Block C',      status: 'In Progress', late: false },
    'WO-1044': { title: 'Flare Stack Inspection',         status: 'Not Started', late: false },
    'WO-1047': { title: 'Heat Exchanger Cleaning',        status: 'In Progress', late: true  },
    'WO-1052': { title: 'Pressure Relief Testing',        status: 'Not Started', late: false },
    'WO-1055': { title: 'Turbine Filter Replacement',     status: 'Blocked',     late: false },
    'WO-1056': { title: 'Cooling Tower Inspection',       status: 'Not Started', late: false },
  };

  // ─── Tooltip State ────────────────────────────────────────────────────────────
  let tooltipEl   = null;
  let tooltipTimer = null;

  // ─── CSS Injection ────────────────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById(`${NS}-styles`)) return;

    const css = /* css */ `
      /* ── Design Tokens (scoped to feature) ─────────────────────────────── */
      :root {
        --dep-accent:          oklch(65% 0.18 195);
        --dep-bg-elevated:     oklch(16% 0.007 240);
        --dep-bg-hover:        oklch(19% 0.008 240);
        --dep-border-subtle:   oklch(22% 0.008 240 / 0.7);
        --dep-border-default:  oklch(28% 0.010 240);
        --dep-text-primary:    oklch(92% 0.003 240);
        --dep-text-secondary:  oklch(60% 0.008 240);
        --dep-text-tertiary:   oklch(42% 0.006 240);
        --dep-critical:        oklch(62% 0.22 25);
        --dep-high:            oklch(68% 0.18 45);
        --dep-font-mono:       'DM Mono', monospace;
      }

      /* ── Chip Row (appended to card/row) ─────────────────────────────── */
      .${NS}-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px solid var(--dep-border-subtle);
      }

      .${NS}-chip {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 6px;
        border-radius: 4px;
        border: 1px solid transparent;
        font-family: var(--dep-font-mono);
        font-size: 11px;
        font-weight: 500;
        letter-spacing: 0.03em;
        line-height: 1.4;
        white-space: nowrap;
        cursor: default;
        user-select: none;
        transition: opacity 0.15s ease;
      }

      .${NS}-chip-blocked {
        background: oklch(62% 0.22 25 / 0.13);
        border-color: oklch(62% 0.22 25 / 0.45);
        color: oklch(72% 0.18 25);
      }

      .${NS}-chip-blocks {
        background: oklch(65% 0.18 195 / 0.10);
        border-color: oklch(65% 0.18 195 / 0.38);
        color: oklch(75% 0.15 195);
      }

      /* ── Kanban card specific ─────────────────────────────────────────── */
      .task-card[data-has-deps="true"] {
        position: relative;
      }

      .task-card[data-blocked="true"] {
        border-left: 2px solid oklch(62% 0.22 25 / 0.55) !important;
      }

      /* BLOCKED overlay badge */
      .${NS}-blocked-badge {
        position: absolute;
        top: 8px;
        right: 30px;
        padding: 1px 5px;
        border-radius: 3px;
        background: oklch(62% 0.22 25 / 0.18);
        border: 1px solid oklch(62% 0.22 25 / 0.4);
        color: oklch(70% 0.20 25);
        font-family: var(--dep-font-mono);
        font-size: 9px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        pointer-events: none;
        z-index: 2;
      }

      /* Chain icon badge (top-right of card) */
      .${NS}-chain-icon {
        position: absolute;
        top: 7px;
        right: 8px;
        width: 18px;
        height: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
        background: oklch(65% 0.18 195 / 0.10);
        border: 1px solid oklch(65% 0.18 195 / 0.25);
        color: oklch(70% 0.15 195);
        font-size: 11px;
        line-height: 1;
        cursor: pointer;
        z-index: 3;
        transition: background 0.12s ease, border-color 0.12s ease, transform 0.12s ease;
      }

      .${NS}-chain-icon:hover {
        background: oklch(65% 0.18 195 / 0.20);
        border-color: oklch(65% 0.18 195 / 0.50);
        transform: scale(1.1);
      }

      /* ── Issue row chip row ───────────────────────────────────────────── */
      .issue-row .${NS}-chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 4px;
        padding-top: 0;
        border-top: none;
        padding-left: 24px; /* align with title indent */
      }

      /* ── Dependency Tooltip / Chain Panel ────────────────────────────── */
      .${NS}-tooltip {
        position: fixed;
        z-index: 9999;
        pointer-events: none;
        background: oklch(14% 0.008 240);
        border: 1px solid var(--dep-border-default);
        border-radius: 8px;
        padding: 10px 12px;
        box-shadow:
          0 8px 24px oklch(0% 0 0 / 0.5),
          0 2px 8px  oklch(0% 0 0 / 0.3);
        min-width: 220px;
        max-width: 360px;
        opacity: 0;
        transform: translateY(4px);
        transition:
          opacity  0.15s cubic-bezier(0.16,1,0.3,1),
          transform 0.15s cubic-bezier(0.16,1,0.3,1);
      }

      .${NS}-tooltip.${NS}-tooltip-visible {
        opacity: 1;
        transform: translateY(0);
      }

      .${NS}-tooltip-title {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--dep-text-tertiary);
        margin-bottom: 8px;
      }

      .${NS}-chain-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 4px;
      }

      .${NS}-chain-node {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 6px;
        border-radius: 4px;
        background: oklch(65% 0.18 195 / 0.12);
        border: 1px solid oklch(65% 0.18 195 / 0.30);
        font-family: var(--dep-font-mono);
        font-size: 11px;
        color: oklch(75% 0.14 195);
        font-weight: 500;
      }

      .${NS}-chain-node.${NS}-chain-node-self {
        background: oklch(65% 0.18 195 / 0.22);
        border-color: oklch(65% 0.18 195 / 0.55);
        color: oklch(80% 0.16 195);
        font-weight: 600;
      }

      .${NS}-chain-node.${NS}-chain-node-blocked {
        background: oklch(62% 0.22 25 / 0.12);
        border-color: oklch(62% 0.22 25 / 0.35);
        color: oklch(72% 0.18 25);
      }

      .${NS}-chain-arrow {
        font-size: 10px;
        color: var(--dep-text-tertiary);
        font-family: var(--dep-font-mono);
      }

      .${NS}-tooltip-empty {
        font-family: var(--dep-font-mono);
        font-size: 11px;
        color: var(--dep-text-tertiary);
        font-style: italic;
      }

      /* ── Modal Deps Section ──────────────────────────────────────────── */
      .${NS}-modal-section {
        padding-top: 14px;
        margin-top: 4px;
        animation: ${NS}-fadein 0.22s cubic-bezier(0.16,1,0.3,1) both;
      }

      @keyframes ${NS}-fadein {
        from { opacity: 0; transform: translateY(5px); }
        to   { opacity: 1; transform: translateY(0); }
      }

      .${NS}-modal-divider {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 10px;
      }

      .${NS}-modal-divider-line {
        flex: 1;
        height: 1px;
        background: var(--dep-border-subtle);
      }

      .${NS}-modal-section-title {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--dep-text-tertiary);
        white-space: nowrap;
      }

      .${NS}-modal-group {
        margin-bottom: 10px;
      }

      .${NS}-modal-group-label {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        color: var(--dep-text-tertiary);
        margin-bottom: 5px;
      }

      .${NS}-modal-wo-item {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 7px 8px;
        border-radius: 6px;
        border: 1px solid var(--dep-border-subtle);
        background: oklch(18% 0.006 240 / 0.5);
        margin-bottom: 5px;
        transition: background 0.12s ease, border-color 0.12s ease;
      }

      .${NS}-modal-wo-item:hover {
        background: var(--dep-bg-hover);
        border-color: var(--dep-border-default);
      }

      .${NS}-modal-wo-header {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .${NS}-modal-wo-id {
        font-family: var(--dep-font-mono);
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
      }

      .${NS}-modal-wo-id.${NS}-id-blocked {
        color: oklch(72% 0.18 25);
      }

      .${NS}-modal-wo-id.${NS}-id-blocks {
        color: oklch(75% 0.14 195);
      }

      .${NS}-modal-wo-title {
        font-size: 12px;
        color: var(--dep-text-primary);
        line-height: 1.3;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .${NS}-modal-wo-meta {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .${NS}-modal-wo-status {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        color: var(--dep-text-secondary);
      }

      .${NS}-modal-wo-status.${NS}-status-late {
        color: oklch(72% 0.18 45);
      }

      .${NS}-modal-wo-link {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        color: var(--dep-accent);
        cursor: pointer;
        background: none;
        border: none;
        padding: 0;
        margin-left: auto;
        opacity: 0.8;
        transition: opacity 0.12s;
        text-decoration: none;
      }

      .${NS}-modal-wo-link:hover {
        opacity: 1;
        text-decoration: underline;
      }

      .${NS}-modal-add-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 5px;
        border: 1px dashed var(--dep-border-default);
        background: transparent;
        color: var(--dep-text-tertiary);
        font-family: var(--dep-font-mono);
        font-size: 11px;
        cursor: pointer;
        margin-top: 4px;
        transition: border-color 0.12s ease, color 0.12s ease, background 0.12s ease;
        width: 100%;
        justify-content: center;
      }

      .${NS}-modal-add-btn:hover {
        border-color: var(--dep-accent);
        color: oklch(75% 0.14 195);
        background: oklch(65% 0.18 195 / 0.06);
      }

      .${NS}-modal-empty {
        font-family: var(--dep-font-mono);
        font-size: 11px;
        color: var(--dep-text-tertiary);
        font-style: italic;
        padding: 6px 0;
      }

      /* ── Topbar / Dashboard Blocked Counter Chip ─────────────────────── */
      .${NS}-blocked-counter {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 5px;
        background: oklch(62% 0.22 25 / 0.12);
        border: 1px solid oklch(62% 0.22 25 / 0.35);
        color: oklch(72% 0.18 25);
        font-family: var(--dep-font-mono);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        cursor: pointer;
        user-select: none;
        transition: background 0.12s ease, border-color 0.12s ease;
        white-space: nowrap;
      }

      .${NS}-blocked-counter:hover {
        background: oklch(62% 0.22 25 / 0.20);
        border-color: oklch(62% 0.22 25 / 0.55);
      }

      .${NS}-blocked-counter-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: oklch(62% 0.22 25);
        flex-shrink: 0;
        box-shadow: 0 0 0 2px oklch(62% 0.22 25 / 0.2);
        animation: ${NS}-pulse 2s ease-in-out infinite;
      }

      @keyframes ${NS}-pulse {
        0%, 100% { box-shadow: 0 0 0 2px oklch(62% 0.22 25 / 0.2); }
        50%       { box-shadow: 0 0 0 4px oklch(62% 0.22 25 / 0.0); }
      }

      /* ── Blocked Panel (slide-over drawer) ───────────────────────────── */
      .${NS}-panel-overlay {
        position: fixed;
        inset: 0;
        background: oklch(0% 0 0 / 0.35);
        z-index: 1200;
        opacity: 0;
        transition: opacity 0.2s ease;
        backdrop-filter: blur(2px);
      }
      .${NS}-panel-overlay.open { opacity: 1; }

      .${NS}-panel {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        width: 420px;
        max-width: 96vw;
        background: var(--bg-surface, #1a1a2e);
        border-left: 1px solid var(--border-default, rgba(255,255,255,0.08));
        z-index: 1201;
        display: flex;
        flex-direction: column;
        transform: translateX(100%);
        transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: -8px 0 32px oklch(0% 0 0 / 0.4);
      }
      .${NS}-panel.open { transform: translateX(0); }

      .${NS}-panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 16px;
        border-bottom: 1px solid var(--border-default, rgba(255,255,255,0.08));
        flex-shrink: 0;
      }
      .${NS}-panel-title {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary, #e8e8e8);
        letter-spacing: -0.01em;
      }
      .${NS}-panel-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        border-radius: 10px;
        background: oklch(62% 0.22 25);
        color: white;
        font-size: 11px;
        font-weight: 700;
        font-family: var(--dep-font-mono);
      }
      .${NS}-panel-close {
        width: 28px;
        height: 28px;
        border-radius: 6px;
        border: none;
        background: transparent;
        color: var(--text-tertiary, #666);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.1s ease, color 0.1s ease;
      }
      .${NS}-panel-close:hover {
        background: var(--bg-hover, rgba(255,255,255,0.06));
        color: var(--text-primary, #e8e8e8);
      }

      .${NS}-panel-filter {
        display: flex;
        gap: 6px;
        padding: 12px 20px;
        border-bottom: 1px solid var(--border-subtle, rgba(255,255,255,0.04));
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .${NS}-filter-btn {
        padding: 4px 10px;
        border-radius: 20px;
        border: 1px solid var(--border-default, rgba(255,255,255,0.08));
        background: transparent;
        color: var(--text-secondary, #aaa);
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.1s ease;
        font-family: var(--dep-font-mono);
      }
      .${NS}-filter-btn:hover {
        background: var(--bg-hover, rgba(255,255,255,0.06));
        color: var(--text-primary, #e8e8e8);
      }
      .${NS}-filter-btn.active {
        background: oklch(62% 0.22 25 / 0.15);
        border-color: oklch(62% 0.22 25 / 0.4);
        color: oklch(72% 0.18 25);
      }

      .${NS}-panel-body {
        flex: 1;
        overflow-y: auto;
        padding: 12px 0;
      }
      .${NS}-panel-body::-webkit-scrollbar { width: 4px; }
      .${NS}-panel-body::-webkit-scrollbar-thumb { background: var(--border-default, rgba(255,255,255,0.1)); border-radius: 2px; }

      .${NS}-panel-section-label {
        padding: 4px 20px 8px;
        font-size: 10px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--text-tertiary, #555);
        font-family: var(--dep-font-mono);
      }

      .${NS}-blocked-item {
        padding: 12px 20px;
        border-bottom: 1px solid var(--border-subtle, rgba(255,255,255,0.04));
        cursor: pointer;
        transition: background 0.1s ease;
        position: relative;
      }
      .${NS}-blocked-item:hover { background: var(--bg-hover, rgba(255,255,255,0.03)); }
      .${NS}-blocked-item:last-child { border-bottom: none; }

      .${NS}-bi-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .${NS}-bi-left { display: flex; align-items: flex-start; gap: 8px; flex: 1; min-width: 0; }
      .${NS}-bi-id {
        font-family: var(--dep-font-mono);
        font-size: 10px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 4px;
        background: oklch(62% 0.22 25 / 0.12);
        color: oklch(72% 0.18 25);
        border: 1px solid oklch(62% 0.22 25 / 0.25);
        white-space: nowrap;
        flex-shrink: 0;
        margin-top: 1px;
      }
      .${NS}-bi-title {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--text-primary, #e8e8e8);
        line-height: 1.4;
      }
      .${NS}-bi-status {
        font-size: 10px;
        font-weight: 500;
        padding: 2px 7px;
        border-radius: 4px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .${NS}-bi-status-inprogress {
        background: oklch(62% 0.18 280 / 0.12);
        color: oklch(72% 0.16 280);
        border: 1px solid oklch(62% 0.18 280 / 0.25);
      }
      .${NS}-bi-status-blocked {
        background: oklch(62% 0.22 25 / 0.12);
        color: oklch(72% 0.18 25);
        border: 1px solid oklch(62% 0.22 25 / 0.25);
      }
      .${NS}-bi-status-notstarted {
        background: var(--border-subtle, rgba(255,255,255,0.04));
        color: var(--text-tertiary, #666);
        border: 1px solid var(--border-default, rgba(255,255,255,0.08));
      }
      .${NS}-bi-blockers {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        margin-top: 4px;
      }
      .${NS}-bi-blocker-label {
        font-size: 10px;
        color: var(--text-tertiary, #666);
        font-family: var(--dep-font-mono);
      }
      .${NS}-bi-blocker-id {
        font-size: 10px;
        font-family: var(--dep-font-mono);
        font-weight: 600;
        padding: 1px 5px;
        border-radius: 3px;
        background: oklch(72% 0.16 88 / 0.1);
        color: var(--status-high, oklch(68% 0.18 45));
        border: 1px solid oklch(72% 0.16 88 / 0.2);
      }
      .${NS}-bi-late {
        font-size: 9px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: oklch(72% 0.18 25);
        background: oklch(62% 0.22 25 / 0.1);
        padding: 1px 5px;
        border-radius: 3px;
        border: 1px solid oklch(62% 0.22 25 / 0.2);
      }

      .${NS}-bi-actions {
        display: flex;
        gap: 6px;
        margin-top: 10px;
      }
      .${NS}-bi-btn {
        padding: 4px 10px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.1s ease;
        border: 1px solid var(--border-default, rgba(255,255,255,0.08));
        background: transparent;
        color: var(--text-secondary, #aaa);
      }
      .${NS}-bi-btn:hover {
        background: var(--bg-hover, rgba(255,255,255,0.06));
        color: var(--text-primary, #e8e8e8);
      }
      .${NS}-bi-btn-resolve {
        border-color: oklch(62% 0.22 160 / 0.3);
        color: oklch(68% 0.18 160);
        background: oklch(62% 0.22 160 / 0.07);
      }
      .${NS}-bi-btn-resolve:hover {
        background: oklch(62% 0.22 160 / 0.15);
        border-color: oklch(62% 0.22 160 / 0.5);
      }

      .${NS}-panel-footer {
        padding: 12px 20px;
        border-top: 1px solid var(--border-default, rgba(255,255,255,0.08));
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .${NS}-panel-footer-text {
        font-size: 11px;
        color: var(--text-tertiary, #555);
        font-family: var(--dep-font-mono);
      }
      .${NS}-panel-footer-action {
        padding: 5px 12px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        border: 1px solid var(--border-default, rgba(255,255,255,0.08));
        background: transparent;
        color: var(--text-secondary, #aaa);
        transition: all 0.1s ease;
      }
      .${NS}-panel-footer-action:hover {
        background: var(--bg-hover, rgba(255,255,255,0.06));
        color: var(--text-primary, #e8e8e8);
      }
    `;

    const style = document.createElement('style');
    style.id = `${NS}-styles`;
    style.textContent = css;
    document.head.appendChild(style);
  }

  // ─── Utilities ────────────────────────────────────────────────────────────────

  /**
   * Extract a WO-XXXX number from arbitrary text content.
   * Looks for the pattern WO-followed by digits.
   */
  function extractWoId(text) {
    const match = (text || '').match(/WO-(\d+)/);
    return match ? `WO-${match[1]}` : null;
  }

  /**
   * Get deps for a WO id, or null if none.
   */
  function getDeps(woId) {
    return DEPENDENCIES[woId] || null;
  }

  /**
   * Count total blocked WOs (those with non-empty blockedBy).
   */
  function countBlockedWos() {
    return Object.values(DEPENDENCIES).filter(d => d.blockedBy.length > 0).length;
  }

  /**
   * Build the full upstream "blocked by" chain for tooltip.
   * Returns an array of WO ids from root → this node.
   */
  function buildBlockedByChain(woId, visited) {
    visited = visited || new Set();
    if (visited.has(woId)) return [woId];
    visited.add(woId);

    const deps = getDeps(woId);
    if (!deps || deps.blockedBy.length === 0) return [woId];

    // Take the first upstream blocker only for simplicity
    const parent = deps.blockedBy[0];
    const chain = buildBlockedByChain(parent, visited);
    chain.push(woId);
    return chain;
  }

  /**
   * Build the downstream "blocks" chain from this node → leaves.
   */
  function buildBlocksChain(woId, visited) {
    visited = visited || new Set();
    if (visited.has(woId)) return [woId];
    visited.add(woId);

    const deps = getDeps(woId);
    if (!deps || deps.blocks.length === 0) return [woId];

    const child = deps.blocks[0];
    const rest = buildBlocksChain(child, visited);
    return [woId, ...rest];
  }

  // ─── Card / Row Processing ────────────────────────────────────────────────────

  /**
   * Process a single kanban card element.
   * Extracts WO id, injects chips + chain icon + blocked badge.
   */
  function processKanbanCard(card) {
    if (card.dataset.depsProcessed === 'true') return;
    card.dataset.depsProcessed = 'true';

    // Find the WO ID. Priority:
    //   1. data-wo-id attribute on the card element (set in HTML)
    //   2. WO-XXXX pattern anywhere in the card's text content
    let woId = card.dataset.woId || null;
    if (!woId) {
      const cardText = card.textContent || '';
      woId = extractWoId(cardText);
    }
    if (!woId) return;

    const deps = getDeps(woId);
    if (!deps) return;

    const hasBlocked  = deps.blockedBy.length > 0;
    const hasBlocks   = deps.blocks.length > 0;
    const hasAny      = hasBlocked || hasBlocks;

    if (!hasAny) return;

    card.dataset.hasDepS = 'true';
    if (hasBlocked) card.dataset.blocked = 'true';

    // Ensure relative position for absolute children
    card.style.position = 'relative';

    // ── Chain icon (top-right) ───────────────────────────────────────────────
    if (!card.querySelector(`.${NS}-chain-icon`)) {
      const chainIcon = document.createElement('span');
      chainIcon.className = `${NS}-chain-icon`;
      chainIcon.textContent = '⛓';
      chainIcon.title = 'View dependency chain';
      chainIcon.dataset.woId = woId;

      chainIcon.addEventListener('mouseenter', (e) => {
        tooltipTimer = setTimeout(() => {
          showChainTooltip(woId, chainIcon);
        }, 300);
      });
      chainIcon.addEventListener('mouseleave', () => {
        clearTimeout(tooltipTimer);
        hideTooltip();
      });

      card.appendChild(chainIcon);
    }

    // ── BLOCKED badge ────────────────────────────────────────────────────────
    if (hasBlocked && !card.querySelector(`.${NS}-blocked-badge`)) {
      const badge = document.createElement('span');
      badge.className = `${NS}-blocked-badge`;
      badge.textContent = 'BLOCKED';
      card.appendChild(badge);
    }

    // ── Chip row ─────────────────────────────────────────────────────────────
    const cardBody = card.querySelector('.card-body') || card;
    if (!cardBody.querySelector(`.${NS}-chip-row`)) {
      const chipRow = buildChipRow(deps, woId);
      cardBody.appendChild(chipRow);
    }
  }

  /**
   * Process a single backlog issue-row element.
   */
  function processIssueRow(row) {
    if (row.dataset.depsProcessed === 'true') return;
    row.dataset.depsProcessed = 'true';

    // Priority: data-wo-id attribute first, then WO-XXXX in text
    let woId = row.dataset.woId || null;
    if (!woId) {
      const rowText = row.textContent || '';
      woId = extractWoId(rowText);
    }
    if (!woId) return;

    const deps = getDeps(woId);
    if (!deps) return;

    const hasBlocked = deps.blockedBy.length > 0;
    const hasBlocks  = deps.blocks.length > 0;
    if (!hasBlocked && !hasBlocks) return;

    // Append chip row after the meta row
    const metaEl = row.querySelector('.issue-row-meta');
    if (metaEl && !row.querySelector(`.${NS}-chip-row`)) {
      const chipRow = buildChipRow(deps, woId);
      metaEl.after(chipRow);
    }
  }

  /**
   * Build a chip row element for the given dep data.
   */
  function buildChipRow(deps, woId) {
    const chipRow = document.createElement('div');
    chipRow.className = `${NS}-chip-row`;

    if (deps.blockedBy.length > 0) {
      const chip = document.createElement('span');
      chip.className = `${NS}-chip ${NS}-chip-blocked`;
      chip.textContent = `\uD83D\uDD12 Blocked by ${deps.blockedBy.join(', ')}`;
      chip.title = `This work order is blocked by: ${deps.blockedBy.join(', ')}`;
      chipRow.appendChild(chip);
    }

    if (deps.blocks.length > 0) {
      const chip = document.createElement('span');
      chip.className = `${NS}-chip ${NS}-chip-blocks`;
      chip.textContent = `\u26D3 Blocks ${deps.blocks.join(', ')}`;
      chip.title = `This work order blocks: ${deps.blocks.join(', ')}`;
      chipRow.appendChild(chip);
    }

    return chipRow;
  }

  /**
   * Process all kanban cards and issue rows currently in the DOM.
   */
  function processAll() {
    document.querySelectorAll('.task-card').forEach(processKanbanCard);
    document.querySelectorAll('.issue-row').forEach(processIssueRow);
  }

  // ─── Tooltip / Chain Panel ────────────────────────────────────────────────────

  function createTooltip() {
    if (tooltipEl) return;
    tooltipEl = document.createElement('div');
    tooltipEl.className = `${NS}-tooltip`;
    document.body.appendChild(tooltipEl);
  }

  function showChainTooltip(woId, anchor) {
    createTooltip();

    // Build chain visualization
    const blockedByChain = buildBlockedByChain(woId);
    const blocksChain    = buildBlocksChain(woId);

    let html = `<div class="${NS}-tooltip-title">Dependency Chain</div>`;

    // Upstream: what blocks this WO
    if (blockedByChain.length > 1) {
      html += `<div class="${NS}-chain-row">`;
      blockedByChain.forEach((id, idx) => {
        const isSelf = id === woId;
        const cls = isSelf
          ? `${NS}-chain-node ${NS}-chain-node-self`
          : `${NS}-chain-node ${NS}-chain-node-blocked`;
        html += `<span class="${cls}">${id}</span>`;
        if (idx < blockedByChain.length - 1) {
          html += `<span class="${NS}-chain-arrow">&rarr; blocks &rarr;</span>`;
        }
      });
      html += `</div>`;
    }

    // Downstream: what this WO blocks
    if (blocksChain.length > 1) {
      html += `<div class="${NS}-chain-row">`;
      blocksChain.forEach((id, idx) => {
        const isSelf = id === woId;
        const cls = isSelf
          ? `${NS}-chain-node ${NS}-chain-node-self`
          : `${NS}-chain-node`;
        html += `<span class="${cls}">${id}</span>`;
        if (idx < blocksChain.length - 1) {
          html += `<span class="${NS}-chain-arrow">&rarr; blocks &rarr;</span>`;
        }
      });
      html += `</div>`;
    }

    if (blockedByChain.length <= 1 && blocksChain.length <= 1) {
      html += `<div class="${NS}-tooltip-empty">No chained dependencies</div>`;
    }

    tooltipEl.innerHTML = html;

    // Position above the anchor element
    const rect = anchor.getBoundingClientRect();
    tooltipEl.style.visibility = 'hidden';
    tooltipEl.style.display = 'block';
    tooltipEl.classList.remove(`${NS}-tooltip-visible`);

    // Allow layout to settle
    requestAnimationFrame(() => {
      const tw = tooltipEl.offsetWidth;
      const th = tooltipEl.offsetHeight;
      const margin = 8;

      let left = rect.left + rect.width / 2 - tw / 2;
      let top  = rect.top - th - margin;

      // Keep within viewport
      left = Math.max(margin, Math.min(left, window.innerWidth - tw - margin));
      if (top < margin) top = rect.bottom + margin;

      tooltipEl.style.left = `${left}px`;
      tooltipEl.style.top  = `${top}px`;
      tooltipEl.style.visibility = '';

      requestAnimationFrame(() => {
        tooltipEl.classList.add(`${NS}-tooltip-visible`);
      });
    });
  }

  function hideTooltip() {
    if (!tooltipEl) return;
    tooltipEl.classList.remove(`${NS}-tooltip-visible`);
  }

  // ─── Modal Dependencies Section ───────────────────────────────────────────────

  /**
   * Detect the active WO in the task modal.
   * Priority order:
   *   1. data-wo-id attribute on .task-id-badge
   *   2. #modal-wo-ref hidden span text content
   *   3. WO-XXXX pattern anywhere in modal header text
   *   4. WO-XXXX pattern in modal title text
   */
  function getModalWoId() {
    const modal = document.getElementById('task-modal');
    if (!modal) return null;

    // Check if modal is visible
    if (modal.classList.contains('hidden') || !modal.classList.contains('active')) return null;

    // 1. data-wo-id on task-id-badge (most reliable, set in HTML)
    const badgeEl = modal.querySelector('.task-id-badge[data-wo-id]');
    if (badgeEl && badgeEl.dataset.woId) return badgeEl.dataset.woId;

    // 2. Hidden reference span
    const refEl = modal.querySelector('#modal-wo-ref');
    if (refEl) {
      const woId = extractWoId(refEl.textContent);
      if (woId) return woId;
    }

    // 3. WO-XXXX anywhere in modal header text
    const headerEl = modal.querySelector('.modal-header');
    if (headerEl) {
      const woId = extractWoId(headerEl.textContent);
      if (woId) return woId;
    }

    // 4. WO-XXXX in modal title
    const titleEl = modal.querySelector('.task-modal-title');
    if (titleEl) {
      const woId = extractWoId(titleEl.textContent);
      if (woId) return woId;
    }

    return null;
  }

  /**
   * Build and inject the dependencies section into the modal sidebar.
   */
  function injectModalDeps(woId) {
    const modal = document.getElementById('task-modal');
    if (!modal) return;

    const sidebar = modal.querySelector('.modal-sidebar');
    if (!sidebar) return;

    // Remove any existing dep section
    const existing = sidebar.querySelector(`.${NS}-modal-section`);
    if (existing) existing.remove();

    const deps = getDeps(woId);

    // Build section
    const section = document.createElement('div');
    section.className = `${NS}-modal-section`;

    // Divider header
    section.innerHTML = `
      <div class="${NS}-modal-divider">
        <div class="${NS}-modal-divider-line"></div>
        <div class="${NS}-modal-section-title">Dependencies</div>
        <div class="${NS}-modal-divider-line"></div>
      </div>
    `;

    if (!deps || (deps.blockedBy.length === 0 && deps.blocks.length === 0)) {
      const empty = document.createElement('div');
      empty.className = `${NS}-modal-empty`;
      empty.textContent = 'No dependencies';
      section.appendChild(empty);
    } else {
      // BLOCKED BY group
      if (deps.blockedBy.length > 0) {
        const group = document.createElement('div');
        group.className = `${NS}-modal-group`;
        group.innerHTML = `<div class="${NS}-modal-group-label">\uD83D\uDD12 Blocked By</div>`;

        deps.blockedBy.forEach(bid => {
          const meta = WO_META[bid] || { title: bid, status: 'Unknown', late: false };
          const item = document.createElement('div');
          item.className = `${NS}-modal-wo-item`;
          item.innerHTML = `
            <div class="${NS}-modal-wo-header">
              <span class="${NS}-modal-wo-id ${NS}-id-blocked">${bid}</span>
              <span class="${NS}-modal-wo-title">${meta.title}</span>
            </div>
            <div class="${NS}-modal-wo-meta">
              <span class="${NS}-modal-wo-status${meta.late ? ` ${NS}-status-late` : ''}">
                ${meta.status}${meta.late ? ' · Overdue' : ''}
              </span>
              <button class="${NS}-modal-wo-link" data-wo="${bid}" title="View ${bid}">View Work Order &rarr;</button>
            </div>
          `;
          group.appendChild(item);
        });

        section.appendChild(group);
      }

      // BLOCKS group
      if (deps.blocks.length > 0) {
        const group = document.createElement('div');
        group.className = `${NS}-modal-group`;
        group.innerHTML = `<div class="${NS}-modal-group-label">\u26D3 Blocks</div>`;

        deps.blocks.forEach(bid => {
          const meta = WO_META[bid] || { title: bid, status: 'Unknown', late: false };
          const item = document.createElement('div');
          item.className = `${NS}-modal-wo-item`;
          item.innerHTML = `
            <div class="${NS}-modal-wo-header">
              <span class="${NS}-modal-wo-id ${NS}-id-blocks">${bid}</span>
              <span class="${NS}-modal-wo-title">${meta.title}</span>
            </div>
            <div class="${NS}-modal-wo-meta">
              <span class="${NS}-modal-wo-status${meta.late ? ` ${NS}-status-late` : ''}">
                ${meta.status}${meta.late ? ' · Overdue' : ''}
              </span>
              <button class="${NS}-modal-wo-link" data-wo="${bid}" title="View ${bid}">View Work Order &rarr;</button>
            </div>
          `;
          group.appendChild(item);
        });

        section.appendChild(group);
      }
    }

    // Add dependency button
    const addBtn = document.createElement('button');
    addBtn.className = `${NS}-modal-add-btn`;
    addBtn.innerHTML = `+ Add dependency`;
    addBtn.addEventListener('click', () => {
      if (typeof showToast === 'function') {
        showToast('Dependency management coming soon', 'info');
      }
    });
    section.appendChild(addBtn);

    // Delegate "View Work Order" clicks
    section.addEventListener('click', e => {
      const btn = e.target.closest(`.${NS}-modal-wo-link`);
      if (!btn) return;
      const wo = btn.dataset.wo;
      if (typeof showToast === 'function') {
        showToast(`Navigating to ${wo}`, 'info');
      }
    });

    sidebar.appendChild(section);
  }

  // ─── Blocked Panel (slide-over drawer) ──────────────────────────────────────

  function getBlockedWoList() {
    return Object.entries(DEPENDENCIES)
      .filter(([, d]) => d.blockedBy.length > 0)
      .map(([woId, d]) => ({
        woId,
        blockedBy: d.blockedBy,
        meta: WO_META[woId] || { title: woId, status: 'Unknown', late: false },
      }));
  }

  function statusClass(status) {
    if (status === 'In Progress') return `${NS}-bi-status-inprogress`;
    if (status === 'Blocked')     return `${NS}-bi-status-blocked`;
    return `${NS}-bi-status-notstarted`;
  }

  function buildBlockedItemHTML(item) {
    const blockersHTML = item.blockedBy
      .map(b => `<span class="${NS}-bi-blocker-id">${b}</span>`)
      .join('');
    const lateTag = item.meta.late
      ? `<span class="${NS}-bi-late">LATE</span>`
      : '';
    return `
      <div class="${NS}-blocked-item" data-wo="${item.woId}">
        <div class="${NS}-bi-top">
          <div class="${NS}-bi-left">
            <span class="${NS}-bi-id">${item.woId}</span>
            <span class="${NS}-bi-title">${item.meta.title}</span>
          </div>
          <span class="${NS}-bi-status ${statusClass(item.meta.status)}">${item.meta.status}</span>
        </div>
        <div class="${NS}-bi-blockers">
          <span class="${NS}-bi-blocker-label">Blocked by:</span>
          ${blockersHTML}
          ${lateTag}
        </div>
        <div class="${NS}-bi-actions">
          <button class="${NS}-bi-btn ${NS}-bi-btn-resolve" data-action="resolve" data-wo="${item.woId}">Mark Resolved</button>
          <button class="${NS}-bi-btn" data-action="view" data-wo="${item.woId}">View Details</button>
        </div>
      </div>`;
  }

  function openBlockedPanel() {
    // Remove existing panel if any
    const existing = document.getElementById(`${NS}-panel-wrap`);
    if (existing) { closeBlockedPanel(); return; }

    const items = getBlockedWoList();
    const total = items.length;

    const wrap = document.createElement('div');
    wrap.id = `${NS}-panel-wrap`;
    wrap.innerHTML = `
      <div class="${NS}-panel-overlay" id="${NS}-overlay"></div>
      <div class="${NS}-panel" id="${NS}-panel">
        <div class="${NS}-panel-header">
          <div class="${NS}-panel-title">
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <rect x="1" y="5" width="5" height="9" rx="1" stroke="oklch(72% 0.18 25)" stroke-width="1.3"/>
              <rect x="9" y="1" width="5" height="13" rx="1" stroke="oklch(72% 0.18 25)" stroke-width="1.3"/>
              <line x1="6" y1="9" x2="9" y2="9" stroke="oklch(72% 0.18 25)" stroke-width="1.3"/>
            </svg>
            Blocked Work Orders
            <span class="${NS}-panel-badge">${total}</span>
          </div>
          <button class="${NS}-panel-close" id="${NS}-panel-close" aria-label="Close">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="${NS}-panel-filter">
          <button class="${NS}-filter-btn active" data-filter="all">All (${total})</button>
          <button class="${NS}-filter-btn" data-filter="late">Late (${items.filter(i => i.meta.late).length})</button>
          <button class="${NS}-filter-btn" data-filter="inprogress">In Progress (${items.filter(i => i.meta.status === 'In Progress').length})</button>
        </div>
        <div class="${NS}-panel-body" id="${NS}-panel-body">
          <div class="${NS}-panel-section-label">Requires attention</div>
          ${items.map(buildBlockedItemHTML).join('')}
        </div>
        <div class="${NS}-panel-footer">
          <span class="${NS}-panel-footer-text">${total} work orders blocked · Updated just now</span>
          <button class="${NS}-panel-footer-action" id="${NS}-export-btn">Export list</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    // Animate in (next frame)
    requestAnimationFrame(() => {
      wrap.querySelector(`#${NS}-overlay`).classList.add('open');
      wrap.querySelector(`#${NS}-panel`).classList.add('open');
    });

    // Close handlers
    function closePanel() { closeBlockedPanel(); }
    wrap.querySelector(`#${NS}-overlay`).addEventListener('click', closePanel);
    wrap.querySelector(`#${NS}-panel-close`).addEventListener('click', closePanel);

    // Filter buttons
    wrap.querySelectorAll(`.${NS}-filter-btn`).forEach(btn => {
      btn.addEventListener('click', () => {
        wrap.querySelectorAll(`.${NS}-filter-btn`).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.dataset.filter;
        const allItems = wrap.querySelectorAll(`.${NS}-blocked-item`);
        allItems.forEach(item => {
          const wo = item.dataset.wo;
          const meta = (WO_META[wo] || {});
          let show = true;
          if (filter === 'late')       show = meta.late === true;
          if (filter === 'inprogress') show = meta.status === 'In Progress';
          item.style.display = show ? '' : 'none';
        });
      });
    });

    // Item action buttons
    wrap.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const wo = btn.dataset.wo;
      if (action === 'view') {
        closePanel();
        if (typeof window.AramcoFlow?.openTaskModal === 'function') {
          window.AramcoFlow.openTaskModal(wo);
        } else if (typeof window.AramcoFlow?.showToast === 'function') {
          window.AramcoFlow.showToast(`Opening ${wo}…`, 'info');
        }
      } else if (action === 'resolve') {
        const row = btn.closest(`.${NS}-blocked-item`);
        row.style.opacity = '0.4';
        row.style.pointerEvents = 'none';
        btn.textContent = 'Resolved ✓';
        if (typeof window.AramcoFlow?.showToast === 'function') {
          window.AramcoFlow.showToast(`${wo} marked as resolved`, 'success');
        }
      }
    });

    // Export button
    wrap.querySelector(`#${NS}-export-btn`).addEventListener('click', () => {
      const rows = [['WO ID', 'Title', 'Status', 'Blocked By', 'Late']];
      items.forEach(i => rows.push([i.woId, i.meta.title, i.meta.status, i.blockedBy.join('; '), i.meta.late ? 'Yes' : 'No']));
      const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'blocked-work-orders.csv'; a.click();
      URL.revokeObjectURL(url);
      if (typeof window.AramcoFlow?.showToast === 'function') {
        window.AramcoFlow.showToast('Blocked WOs exported as CSV', 'success');
      }
    });

    // ESC key
    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape') { closePanel(); document.removeEventListener('keydown', escHandler); }
    });
  }

  function closeBlockedPanel() {
    const wrap = document.getElementById(`${NS}-panel-wrap`);
    if (!wrap) return;
    const overlay = wrap.querySelector(`#${NS}-overlay`);
    const panel = wrap.querySelector(`#${NS}-panel`);
    if (overlay) overlay.classList.remove('open');
    if (panel) panel.classList.remove('open');
    setTimeout(() => wrap.remove(), 250);
  }

  // ─── Blocked Counter in Topbar ───────────────────────────────────────────────

  function injectBlockedCounter() {
    if (document.getElementById(`${NS}-blocked-counter`)) return;

    const topbarRight = document.querySelector('.topbar-right');
    if (!topbarRight) return;

    const count = countBlockedWos();
    if (count === 0) return;

    const chip = document.createElement('div');
    chip.className = `${NS}-blocked-counter`;
    chip.id = `${NS}-blocked-counter`;
    chip.title = `${count} work orders are currently blocked — click to review`;
    chip.innerHTML = `
      <span class="${NS}-blocked-counter-dot"></span>
      <span>${count} Blocked</span>
    `;

    chip.addEventListener('click', () => openBlockedPanel());

    // Insert before the first child (notification bell)
    topbarRight.insertBefore(chip, topbarRight.firstChild);
  }

  // ─── Modal Observer ───────────────────────────────────────────────────────────

  function bindModalObserver() {
    const modal = document.getElementById('task-modal');
    if (!modal) return;

    // Watch for the modal gaining the 'active' class
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
          const isActive = modal.classList.contains('active');
          if (isActive) {
            // 300ms delay to let modal content settle
            setTimeout(() => {
              const woId = getModalWoId();
              if (woId) {
                injectModalDeps(woId);
              }
            }, 300);
          }
        }
      }
    });

    observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  // ─── MutationObserver for New Cards ──────────────────────────────────────────

  function bindCardObserver() {
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;

          if (node.classList.contains('task-card')) {
            processKanbanCard(node);
          } else if (node.classList.contains('issue-row')) {
            processIssueRow(node);
          }

          // Process children too (e.g. a column with many cards added at once)
          node.querySelectorAll('.task-card').forEach(processKanbanCard);
          node.querySelectorAll('.issue-row').forEach(processIssueRow);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  // ─── Bootstrap ───────────────────────────────────────────────────────────────

  function init() {
    injectStyles();
    processAll();
    injectBlockedCounter();
    bindCardObserver();
    bindModalObserver();
  }

  function run() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        setTimeout(init, 500);
        setTimeout(processAll, 1500);
      });
    } else {
      setTimeout(init, 500);
      setTimeout(processAll, 1500);
    }
  }

  run();

  // ─── Public API ───────────────────────────────────────────────────────────────
  global.Dependencies = {
    /**
     * Manually re-process all cards/rows (call after dynamic content loads).
     */
    refresh: processAll,

    /**
     * Inject modal dependencies for a specific WO id.
     * @param {string} woId  e.g. "WO-1031"
     */
    injectModal: injectModalDeps,

    /**
     * Get the dependency data for a WO.
     * @param {string} woId
     * @returns {{ blocks: string[], blockedBy: string[] } | null}
     */
    get: getDeps,

    /**
     * The raw dependency map, for external inspection.
     */
    map: DEPENDENCIES,
  };

})(window);
