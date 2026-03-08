/**
 * AramcoFlow — AI Operations Assistant
 * ──────────────────────────────────────
 * Floating chat panel with simulated AI responses.
 * Self-contained: injects all CSS + HTML. No external dependencies.
 *
 * Design: Swiss/Industrial, dark. Teal accent oklch(65% 0.18 195).
 * All interaction is vanilla JS — no frameworks, no libraries.
 */

(function () {
  'use strict';

  // ─── GUARD: mount only once ────────────────────────────────────────────────
  if (document.getElementById('af-ai-panel')) return;

  // ─── DESIGN TOKENS — CSS variables so the panel responds to light/dark theme
  const T = {
    accent:        'var(--accent)',
    accentHover:   'var(--accent-bright)',
    accentDim:     'var(--accent-dim)',
    accentGlow:    'var(--accent-glow)',
    accentRing:    'var(--accent-muted)',
    accentSubtle:  'var(--accent-muted)',
    bgBase:        'var(--bg-base)',
    bgElevated:    'var(--bg-elevated)',
    bgHover:       'var(--bg-hover)',
    bgInput:       'var(--bg-surface)',
    borderSubtle:  'var(--border-subtle)',
    borderDefault: 'var(--border-default)',
    textPrimary:   'var(--text-primary)',
    textSecondary: 'var(--text-secondary)',
    textTertiary:  'var(--text-tertiary)',
    fontDisplay:   "'Plus Jakarta Sans', system-ui, sans-serif",
    fontMono:      "'DM Mono', 'Cascadia Code', monospace",
    easeOut:       'cubic-bezier(0.16, 1, 0.3, 1)',
    easeSpring:    'cubic-bezier(0.34, 1.56, 0.64, 1)',
  };

  // ─── QUICK CHIP CONFIG ────────────────────────────────────────────────────
  const CHIPS = [
    'Campaign 4 Status',
    'Overdue Work Orders',
    'Team Capacity',
    'NCR Trends',
    'Blockers',
    'Shutdown Forecast',
  ];

  // ─── SIMULATED AI RESPONSES ───────────────────────────────────────────────
  const CHIP_RESPONSES = {
    'Campaign 4 Status':
      '<strong>Campaign 4</strong> is currently 67% complete (ahead of schedule by 3 days). 12 of 18 Work Orders closed. 2 NCRs pending review — WO-1042 and WO-1087. Next milestone: Valve Inspection Block B on March 15.',

    'Overdue Work Orders':
      '⚠️ <strong>3 Work Orders</strong> are past due: WO-1031 (Pipeline Integrity Check, 5 days late), WO-1044 (Flare Stack Inspection, 2 days late), WO-1052 (Pressure Relief Testing, 1 day late). Recommend escalating WO-1031 immediately.',

    'Team Capacity':
      'Current team utilization: <strong>87%</strong> (high load). Drilling Team: 94%, Maintenance Crew: 81%, Safety Officers: 76%. Suggest redistributing 3 Work Orders from Drilling to Maintenance to balance load before Campaign 5 launch.',

    'NCR Trends':
      '<strong>NCR volume</strong> is up 12% vs. last campaign cycle. Top categories: Weld Quality (38%), Documentation Gaps (27%), Material Cert Missing (21%). Recommend a pre-Campaign 5 NCR clearance sprint — 6 items are close-ready.',

    'Blockers':
      '<strong>2 active blockers</strong> identified: (1) WO-1038 awaiting third-party inspection certificate — ETA unknown. (2) WO-1061 blocked on spare parts shipment from Dammam warehouse, delayed 4 days. Escalation recommended for both.',

    'Shutdown Forecast':
      'Based on current backlog and team velocity, <strong>Campaign 4 shutdown</strong> is forecast for March 22 ± 2 days. Risk factor: WO-1042 NCR resolution could extend by up to 5 days if escalated to Level 3 review.',
  };

  const FREE_TEXT_RESPONSE =
    'Processing your query against live operational data... Based on current <strong>Campaign 4</strong> metrics, I recommend reviewing the NCR backlog before proceeding. Would you like a detailed breakdown by category or assignee?';

  // ─── PRE-LOADED CONVERSATION ──────────────────────────────────────────────
  const HISTORY = [
    {
      role: 'ai',
      html: 'Good morning. I\'m monitoring <strong>live operational data</strong> for all active campaigns. Ask me about work order status, team capacity, NCR trends, or any operational query.',
      time: '08:14',
    },
    {
      role: 'user',
      html: 'What\'s the status of Campaign 4?',
      time: '08:15',
    },
    {
      role: 'ai',
      html: CHIP_RESPONSES['Campaign 4 Status'],
      time: '08:15',
    },
    {
      role: 'user',
      html: 'Any blockers I should know about before the morning standup?',
      time: '08:16',
    },
    {
      role: 'ai',
      html: CHIP_RESPONSES['Blockers'],
      time: '08:16',
    },
  ];

  // ─── SVG ICONS ────────────────────────────────────────────────────────────
  const ICONS = {
    // Sparkle — used in trigger button (open state) and header
    spark: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2L14.9 9.1L22 12L14.9 14.9L12 22L9.1 14.9L2 12L9.1 9.1L12 2Z" fill="currentColor" opacity="0.92"/>
      <circle cx="19.5" cy="4.5" r="1.5" fill="currentColor" opacity="0.55"/>
      <circle cx="4.5" cy="19.5" r="1" fill="currentColor" opacity="0.38"/>
    </svg>`,

    // Close X — trigger button (open state) and panel close button
    x: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,

    // Send arrow
    send: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,

    // Small spark for AI avatar chip in header icon
    sparkSm: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2L14.9 9.1L22 12L14.9 14.9L12 22L9.1 14.9L2 12L9.1 9.1L12 2Z" fill="currentColor"/>
    </svg>`,
  };

  // ─── CSS ──────────────────────────────────────────────────────────────────
  const CSS = `
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');

    /* ─ Reset scoping ─────────────────────────────────────────────────────── */
    #af-ai-trigger,
    #af-ai-backdrop,
    #af-ai-panel,
    #af-ai-panel * {
      box-sizing: border-box;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    /* ─ Floating trigger ──────────────────────────────────────────────────── */
    #af-ai-trigger {
      position: fixed;
      bottom: 28px;
      right: 28px;
      z-index: 9200;
      width: 50px;
      height: 50px;
      border-radius: 50%;
      border: none;
      cursor: pointer;
      background: ${T.accent};
      color: ${T.bgBase};
      display: flex;
      align-items: center;
      justify-content: center;
      outline: none;
      transition:
        transform 220ms ${T.easeSpring},
        background 180ms ease;
      animation: af-ai-pulse 2.8s ${T.easeOut} infinite;
      will-change: transform;
    }

    #af-ai-trigger:hover {
      background: ${T.accentHover};
      animation: none;
      transform: translateY(-2px) scale(1.07);
    }

    #af-ai-trigger:active { transform: scale(0.94); }

    #af-ai-trigger.is-open {
      animation: none;
      background: ${T.accentDim};
    }

    #af-ai-trigger:focus-visible {
      outline: 2px solid ${T.accent};
      outline-offset: 3px;
    }

    /* Trigger icon crossfade */
    #af-ai-trigger .ic-spark,
    #af-ai-trigger .ic-x {
      position: absolute;
      transition: opacity 180ms ease, transform 180ms ${T.easeOut};
    }
    #af-ai-trigger .ic-spark { opacity: 1; transform: scale(1) rotate(0deg); }
    #af-ai-trigger .ic-x     { opacity: 0; transform: scale(0.5) rotate(-90deg); }
    #af-ai-trigger.is-open .ic-spark { opacity: 0; transform: scale(0.5) rotate(90deg); }
    #af-ai-trigger.is-open .ic-x     { opacity: 1; transform: scale(1) rotate(0deg); }

    /* Tooltip */
    #af-ai-trigger::after {
      content: 'AI Assistant';
      position: absolute;
      right: calc(100% + 10px);
      top: 50%;
      transform: translateY(-50%) translateX(4px);
      background: ${T.bgElevated};
      color: ${T.textPrimary};
      font-family: ${T.fontDisplay};
      font-size: 12px;
      font-weight: 500;
      padding: 5px 10px;
      border-radius: 5px;
      border: 1px solid ${T.borderDefault};
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      transition: opacity 150ms ease, transform 150ms ${T.easeOut};
      box-shadow: 0 4px 16px oklch(0% 0 0 / 0.35);
    }
    #af-ai-trigger:hover::after {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }
    #af-ai-trigger.is-open::after { display: none; }

    /* Pulse ring keyframe */
    @keyframes af-ai-pulse {
      0%   { box-shadow: 0 4px 16px oklch(0% 0 0 / 0.35), 0 0 0 0 ${T.accentGlow}; }
      65%  { box-shadow: 0 4px 16px oklch(0% 0 0 / 0.35), 0 0 0 16px transparent; }
      100% { box-shadow: 0 4px 16px oklch(0% 0 0 / 0.35), 0 0 0 0 transparent; }
    }

    /* ─ Backdrop ──────────────────────────────────────────────────────────── */
    #af-ai-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9100;
      background: oklch(0% 0 0 / 0.45);
      backdrop-filter: blur(2px);
      -webkit-backdrop-filter: blur(2px);
      opacity: 0;
      pointer-events: none;
      transition: opacity 320ms ${T.easeOut};
    }
    #af-ai-backdrop.is-visible {
      opacity: 1;
      pointer-events: all;
    }

    /* ─ Panel ─────────────────────────────────────────────────────────────── */
    #af-ai-panel {
      position: fixed;
      top: 52px;
      right: 0;
      bottom: 0;
      z-index: 9150;
      width: 380px;
      display: flex;
      flex-direction: column;
      background: ${T.bgBase};
      border-left: 1px solid ${T.borderDefault};
      box-shadow: -6px 0 40px oklch(0% 0 0 / 0.45);
      transform: translateX(100%);
      transition:
        transform 380ms ${T.easeOut},
        visibility 0ms 380ms;
      visibility: hidden;
      will-change: transform;
      font-family: ${T.fontDisplay};
    }
    #af-ai-panel.is-open {
      transform: translateX(0);
      visibility: visible;
      transition:
        transform 380ms ${T.easeOut},
        visibility 0ms 0ms;
    }

    /* Accent left-edge line */
    #af-ai-panel::before {
      content: '';
      position: absolute;
      top: 0;
      left: -1px;
      width: 1px;
      height: 40%;
      background: linear-gradient(
        to bottom,
        ${T.accent} 0%,
        var(--accent-muted) 70%,
        transparent 100%
      );
      pointer-events: none;
      z-index: 1;
    }

    /* ─ Header ────────────────────────────────────────────────────────────── */
    .af-ai-hdr {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 15px 18px 13px;
      border-bottom: 1px solid ${T.borderSubtle};
      flex-shrink: 0;
      background: ${T.bgElevated};
    }

    .af-ai-hdr-icon {
      width: 30px;
      height: 30px;
      border-radius: 7px;
      background: ${T.accentSubtle};
      border: 1px solid var(--accent-dim);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: ${T.accent};
    }

    .af-ai-hdr-text { flex: 1; min-width: 0; }

    .af-ai-hdr-title {
      font-size: 13px;
      font-weight: 650;
      color: ${T.textPrimary};
      letter-spacing: -0.015em;
      line-height: 1.15;
      margin: 0 0 3px;
    }

    .af-ai-hdr-meta {
      display: flex;
      align-items: center;
      gap: 5px;
      font-family: ${T.fontMono};
      font-size: 10px;
      color: ${T.textTertiary};
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .af-ai-status-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: oklch(62% 0.18 145);
      box-shadow: 0 0 5px oklch(62% 0.18 145 / 0.8);
      animation: af-ai-blink 2.5s ease-in-out infinite;
      flex-shrink: 0;
    }
    @keyframes af-ai-blink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }

    .af-ai-beta {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 4px;
      background: var(--accent-muted);
      border: 1px solid var(--accent-dim);
      font-family: ${T.fontMono};
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: ${T.accent};
      flex-shrink: 0;
    }

    .af-ai-close {
      width: 26px;
      height: 26px;
      border-radius: 5px;
      border: 1px solid ${T.borderSubtle};
      background: transparent;
      color: ${T.textTertiary};
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      padding: 0;
      outline: none;
      transition: background 140ms, color 140ms, border-color 140ms;
    }
    .af-ai-close:hover {
      background: ${T.bgHover};
      color: ${T.textPrimary};
      border-color: ${T.borderDefault};
    }
    .af-ai-close:focus-visible {
      outline: 2px solid ${T.accent};
      outline-offset: 2px;
    }

    /* ─ Quick chips ───────────────────────────────────────────────────────── */
    .af-ai-chips-wrap {
      padding: 12px 16px 10px;
      border-bottom: 1px solid ${T.borderSubtle};
      flex-shrink: 0;
      background: ${T.bgElevated};
    }

    .af-ai-chips-label {
      font-family: ${T.fontMono};
      font-size: 9.5px;
      font-weight: 600;
      color: ${T.textTertiary};
      letter-spacing: 0.12em;
      text-transform: uppercase;
      margin: 0 0 9px 1px;
    }

    .af-ai-chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }

    .af-ai-chip {
      font-family: ${T.fontDisplay};
      font-size: 11px;
      font-weight: 500;
      color: ${T.textSecondary};
      background: ${T.bgBase};
      border: 1px solid ${T.borderDefault};
      border-radius: 4px;
      padding: 4px 9px;
      cursor: pointer;
      white-space: nowrap;
      letter-spacing: 0.01em;
      line-height: 1;
      outline: none;
      transition:
        background 140ms,
        color 140ms,
        border-color 140ms,
        transform 110ms ${T.easeSpring};
    }
    .af-ai-chip:hover {
      background: var(--accent-muted);
      color: ${T.accent};
      border-color: var(--accent-dim);
      transform: translateY(-1px);
    }
    .af-ai-chip:active { transform: translateY(0) scale(0.97); }
    .af-ai-chip:focus-visible {
      outline: 2px solid ${T.accent};
      outline-offset: 2px;
    }

    /* ─ Messages ──────────────────────────────────────────────────────────── */
    .af-ai-msgs {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 18px 16px 14px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      scroll-behavior: smooth;
      scrollbar-width: thin;
      scrollbar-color: ${T.borderDefault} transparent;
    }
    .af-ai-msgs::-webkit-scrollbar { width: 3px; }
    .af-ai-msgs::-webkit-scrollbar-track { background: transparent; }
    .af-ai-msgs::-webkit-scrollbar-thumb {
      background: ${T.borderDefault};
      border-radius: 999px;
    }

    /* Date divider */
    .af-ai-divider {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 2px 0;
      flex-shrink: 0;
    }
    .af-ai-divider::before,
    .af-ai-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: ${T.borderSubtle};
    }
    .af-ai-divider span {
      font-family: ${T.fontMono};
      font-size: 9.5px;
      color: ${T.textTertiary};
      white-space: nowrap;
      letter-spacing: 0.06em;
    }

    /* Message row */
    .af-ai-row {
      display: flex;
      gap: 7px;
      align-items: flex-end;
      animation: af-ai-msg-in 280ms ${T.easeOut} both;
    }
    .af-ai-row.is-user { flex-direction: row-reverse; }

    @keyframes af-ai-msg-in {
      from { opacity: 0; transform: translateY(10px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    /* Avatar */
    .af-ai-avatar {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: ${T.accentSubtle};
      border: 1px solid var(--accent-dim);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: ${T.accent};
      margin-bottom: 2px;
    }

    /* Bubble wrapper */
    .af-ai-bwrap {
      display: flex;
      flex-direction: column;
      gap: 3px;
      max-width: 84%;
    }
    .af-ai-row.is-user .af-ai-bwrap { align-items: flex-end; }

    .af-ai-sender {
      font-family: ${T.fontMono};
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: ${T.textTertiary};
      padding-inline: 3px;
    }

    /* Bubble */
    .af-ai-bubble {
      font-size: 12.5px;
      line-height: 1.65;
      padding: 9px 12px;
      word-break: break-word;
      color: ${T.textPrimary};
    }

    .af-ai-row.is-ai .af-ai-bubble {
      background: ${T.bgElevated};
      border: 1px solid ${T.borderSubtle};
      border-radius: 10px 10px 10px 2px;
      box-shadow: 0 2px 8px oklch(0% 0 0 / 0.18);
    }

    .af-ai-row.is-user .af-ai-bubble {
      background: ${T.accent};
      color: ${T.bgBase};
      border-radius: 10px 10px 2px 10px;
      font-weight: 500;
      box-shadow: 0 2px 12px var(--accent-glow);
    }

    /* Strong inside AI messages gets accent color */
    .af-ai-row.is-ai .af-ai-bubble strong {
      color: ${T.accent};
      font-weight: 700;
    }
    .af-ai-row.is-user .af-ai-bubble strong {
      color: inherit;
      font-weight: 700;
    }

    .af-ai-ts {
      font-family: ${T.fontMono};
      font-size: 9px;
      color: ${T.textTertiary};
      padding-inline: 3px;
    }

    /* ─ Typing indicator ──────────────────────────────────────────────────── */
    .af-ai-typing-row {
      display: flex;
      gap: 7px;
      align-items: flex-end;
      animation: af-ai-msg-in 220ms ${T.easeOut} both;
    }

    .af-ai-typing-bubble {
      background: ${T.bgElevated};
      border: 1px solid ${T.borderSubtle};
      border-radius: 10px 10px 10px 2px;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      gap: 5px;
      box-shadow: 0 2px 8px oklch(0% 0 0 / 0.18);
    }

    .af-ai-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: ${T.textTertiary};
      animation: af-ai-dot 1.15s ${T.easeOut} infinite;
    }
    .af-ai-dot:nth-child(1) { animation-delay: 0ms; }
    .af-ai-dot:nth-child(2) { animation-delay: 170ms; }
    .af-ai-dot:nth-child(3) { animation-delay: 340ms; }

    @keyframes af-ai-dot {
      0%, 60%, 100% { transform: translateY(0); background: ${T.textTertiary}; }
      30% { transform: translateY(-5px); background: ${T.accent}; }
    }

    /* ─ Input area ────────────────────────────────────────────────────────── */
    .af-ai-input-area {
      padding: 12px 14px 14px;
      border-top: 1px solid ${T.borderSubtle};
      flex-shrink: 0;
      background: ${T.bgElevated};
    }

    .af-ai-input-row {
      display: flex;
      gap: 7px;
      align-items: flex-end;
    }

    .af-ai-input {
      flex: 1;
      font-family: ${T.fontDisplay};
      font-size: 12.5px;
      font-weight: 450;
      color: ${T.textPrimary};
      background: ${T.bgInput};
      border: 1px solid ${T.borderDefault};
      border-radius: 8px;
      padding: 8px 11px;
      resize: none;
      outline: none;
      min-height: 38px;
      max-height: 120px;
      line-height: 1.5;
      letter-spacing: 0.01em;
      transition: border-color 180ms ease, box-shadow 180ms ease;
      scrollbar-width: thin;
      scrollbar-color: ${T.borderDefault} transparent;
      display: block;
    }
    .af-ai-input::placeholder { color: ${T.textTertiary}; }
    .af-ai-input:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px ${T.accentRing};
    }

    .af-ai-send {
      width: 34px;
      height: 34px;
      border-radius: 7px;
      border: none;
      background: ${T.accent};
      color: ${T.bgBase};
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      padding: 0;
      outline: none;
      transition:
        background 140ms,
        transform 110ms ${T.easeSpring},
        box-shadow 140ms;
    }
    .af-ai-send:hover {
      background: ${T.accentHover};
      transform: translateY(-1px);
      box-shadow: 0 4px 14px var(--accent-glow);
    }
    .af-ai-send:active { transform: scale(0.94); }
    .af-ai-send:disabled {
      background: ${T.bgHover};
      cursor: not-allowed;
      transform: none;
      box-shadow: none;
    }
    .af-ai-send:disabled svg { color: ${T.textTertiary}; }
    .af-ai-send:focus-visible {
      outline: 2px solid ${T.accent};
      outline-offset: 2px;
    }

    .af-ai-hint {
      font-family: ${T.fontMono};
      font-size: 9.5px;
      color: ${T.textTertiary};
      margin: 6px 0 0 1px;
      letter-spacing: 0.01em;
    }
    .af-ai-hint kbd {
      display: inline-flex;
      align-items: center;
      padding: 1px 4px;
      border-radius: 3px;
      background: ${T.bgBase};
      border: 1px solid ${T.borderDefault};
      font-size: 9px;
      font-family: ${T.fontMono};
      color: ${T.textSecondary};
    }

    /* ─ Responsive ────────────────────────────────────────────────────────── */
    @media (max-width: 420px) {
      #af-ai-panel { width: 100vw; top: 0; }
    }
  `;

  // ─── UTILITY ──────────────────────────────────────────────────────────────

  function now() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /**
   * Type HTML content character-by-character into a container element.
   * Skips through HTML tags instantly; types visible chars at `msPerChar`.
   * @param {HTMLElement} el - Target element
   * @param {string} html - HTML string to type
   * @param {number} msPerChar - Delay per character (default 18ms)
   * @param {Function} [onDone] - Callback when finished
   * @returns {number} intervalId (for cancellation)
   */
  function typeHTML(el, html, msPerChar, onDone) {
    msPerChar = msPerChar || 18;
    let i = 0;
    el.innerHTML = '';

    const id = setInterval(function () {
      if (i >= html.length) {
        clearInterval(id);
        if (onDone) onDone();
        return;
      }

      // Jump through tags instantly
      if (html[i] === '<') {
        const end = html.indexOf('>', i);
        if (end !== -1) {
          i = end + 1;
        } else {
          i++;
        }
      } else {
        i++;
      }

      el.innerHTML = html.slice(0, i);
    }, msPerChar);

    return id;
  }

  // ─── DOM HELPERS ──────────────────────────────────────────────────────────

  function scrollBottom(el) {
    requestAnimationFrame(function () {
      el.scrollTop = el.scrollHeight;
    });
  }

  function makeDivider(label) {
    const d = document.createElement('div');
    d.className = 'af-ai-divider';
    d.innerHTML = `<span>${label}</span>`;
    return d;
  }

  function makeTypingRow() {
    const row = document.createElement('div');
    row.className = 'af-ai-typing-row';
    row.id = 'af-ai-typing';
    row.setAttribute('aria-label', 'AI is thinking');

    const avatar = document.createElement('div');
    avatar.className = 'af-ai-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = ICONS.sparkSm;

    const bubble = document.createElement('div');
    bubble.className = 'af-ai-typing-bubble';
    bubble.setAttribute('aria-hidden', 'true');
    bubble.innerHTML = `
      <span class="af-ai-dot"></span>
      <span class="af-ai-dot"></span>
      <span class="af-ai-dot"></span>
    `;

    row.appendChild(avatar);
    row.appendChild(bubble);
    return row;
  }

  /**
   * Build a static (instant, no typing) message row.
   * Used for pre-loaded history.
   */
  function makeStaticRow(role, html, time) {
    const row = document.createElement('div');
    row.className = `af-ai-row is-${role}`;
    // No animation for history
    row.style.animation = 'none';

    if (role === 'ai') {
      const avatar = document.createElement('div');
      avatar.className = 'af-ai-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = ICONS.sparkSm;
      row.appendChild(avatar);
    }

    const wrap = document.createElement('div');
    wrap.className = 'af-ai-bwrap';

    const sender = document.createElement('div');
    sender.className = 'af-ai-sender';
    sender.textContent = role === 'ai' ? 'OPS ASSISTANT' : 'YOU';

    const bubble = document.createElement('div');
    bubble.className = 'af-ai-bubble';
    bubble.innerHTML = html;

    const ts = document.createElement('div');
    ts.className = 'af-ai-ts';
    ts.textContent = time;

    wrap.appendChild(sender);
    wrap.appendChild(bubble);
    wrap.appendChild(ts);
    row.appendChild(wrap);
    return row;
  }

  /**
   * Build an animated AI message row with a typing effect.
   * Returns { row, bubble } — call typeHTML(bubble, html) separately.
   */
  function makeTypedAIRow(time) {
    const row = document.createElement('div');
    row.className = 'af-ai-row is-ai';

    const avatar = document.createElement('div');
    avatar.className = 'af-ai-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = ICONS.sparkSm;

    const wrap = document.createElement('div');
    wrap.className = 'af-ai-bwrap';

    const sender = document.createElement('div');
    sender.className = 'af-ai-sender';
    sender.textContent = 'OPS ASSISTANT';

    const bubble = document.createElement('div');
    bubble.className = 'af-ai-bubble';

    const ts = document.createElement('div');
    ts.className = 'af-ai-ts';
    ts.textContent = time;

    wrap.appendChild(sender);
    wrap.appendChild(bubble);
    wrap.appendChild(ts);
    row.appendChild(avatar);
    row.appendChild(wrap);

    return { row: row, bubble: bubble };
  }

  function makeUserRow(text, time) {
    const row = document.createElement('div');
    row.className = 'af-ai-row is-user';

    const wrap = document.createElement('div');
    wrap.className = 'af-ai-bwrap';

    const sender = document.createElement('div');
    sender.className = 'af-ai-sender';
    sender.textContent = 'YOU';

    const bubble = document.createElement('div');
    bubble.className = 'af-ai-bubble';
    // User text is plain — escape HTML
    bubble.textContent = text;

    const ts = document.createElement('div');
    ts.className = 'af-ai-ts';
    ts.textContent = time;

    wrap.appendChild(sender);
    wrap.appendChild(bubble);
    wrap.appendChild(ts);
    row.appendChild(wrap);
    return row;
  }

  // ─── MAIN COMPONENT ───────────────────────────────────────────────────────

  var isOpen = false;
  var isTyping = false;

  // ── Inject styles ──────────────────────────────────────────────────────────
  var style = document.createElement('style');
  style.id = 'af-ai-styles';
  style.textContent = CSS;
  document.head.appendChild(style);

  // ── Build DOM ──────────────────────────────────────────────────────────────

  // Trigger button
  var trigger = document.createElement('button');
  trigger.id = 'af-ai-trigger';
  trigger.setAttribute('aria-label', 'Open AI Operations Assistant');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'af-ai-panel');
  trigger.innerHTML = `<span class="ic-spark">${ICONS.spark}</span><span class="ic-x">${ICONS.x}</span>`;
  document.body.appendChild(trigger);

  // Backdrop
  var backdrop = document.createElement('div');
  backdrop.id = 'af-ai-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  document.body.appendChild(backdrop);

  // Panel skeleton
  var panel = document.createElement('aside');
  panel.id = 'af-ai-panel';
  panel.setAttribute('role', 'complementary');
  panel.setAttribute('aria-label', 'AI Operations Assistant');
  panel.setAttribute('aria-hidden', 'true');

  // Header
  var header = document.createElement('header');
  header.className = 'af-ai-hdr';
  header.innerHTML = `
    <div class="af-ai-hdr-icon" aria-hidden="true">${ICONS.sparkSm}</div>
    <div class="af-ai-hdr-text">
      <p class="af-ai-hdr-title">AI Operations Assistant</p>
      <div class="af-ai-hdr-meta">
        <span class="af-ai-status-dot" aria-hidden="true"></span>
        LIVE · CAMPAIGN 4
      </div>
    </div>
    <span class="af-ai-beta">BETA</span>
  `;

  var closeBtn = document.createElement('button');
  closeBtn.className = 'af-ai-close';
  closeBtn.setAttribute('aria-label', 'Close assistant');
  closeBtn.innerHTML = ICONS.x;
  header.appendChild(closeBtn);
  panel.appendChild(header);

  // Chips
  var chipsWrap = document.createElement('div');
  chipsWrap.className = 'af-ai-chips-wrap';
  chipsWrap.innerHTML = '<p class="af-ai-chips-label">Quick Queries</p>';
  var chipsRow = document.createElement('div');
  chipsRow.className = 'af-ai-chips-row';
  CHIPS.forEach(function (label) {
    var chip = document.createElement('button');
    chip.className = 'af-ai-chip';
    chip.textContent = label;
    chip.setAttribute('type', 'button');
    chip.dataset.query = label;
    chipsRow.appendChild(chip);
  });
  chipsWrap.appendChild(chipsRow);
  panel.appendChild(chipsWrap);

  // Messages
  var msgsEl = document.createElement('div');
  msgsEl.className = 'af-ai-msgs';
  msgsEl.setAttribute('role', 'log');
  msgsEl.setAttribute('aria-live', 'polite');
  msgsEl.setAttribute('aria-label', 'Conversation');
  panel.appendChild(msgsEl);

  // Input area
  var inputArea = document.createElement('div');
  inputArea.className = 'af-ai-input-area';

  var inputRow = document.createElement('div');
  inputRow.className = 'af-ai-input-row';

  var inputEl = document.createElement('textarea');
  inputEl.className = 'af-ai-input';
  inputEl.setAttribute('rows', '1');
  inputEl.setAttribute('placeholder', 'Ask about campaigns, work orders, team load...');
  inputEl.setAttribute('aria-label', 'Query input');
  inputEl.setAttribute('autocomplete', 'off');
  inputEl.setAttribute('spellcheck', 'false');

  var sendBtn = document.createElement('button');
  sendBtn.className = 'af-ai-send';
  sendBtn.setAttribute('type', 'button');
  sendBtn.setAttribute('aria-label', 'Send query');
  sendBtn.disabled = true;
  sendBtn.innerHTML = ICONS.send;

  inputRow.appendChild(inputEl);
  inputRow.appendChild(sendBtn);

  var hint = document.createElement('p');
  hint.className = 'af-ai-hint';
  hint.innerHTML = 'Press <kbd>Enter</kbd> to send &middot; <kbd>Shift+Enter</kbd> for new line';

  inputArea.appendChild(inputRow);
  inputArea.appendChild(hint);
  panel.appendChild(inputArea);

  document.body.appendChild(panel);

  // ── Load pre-loaded history ────────────────────────────────────────────────
  msgsEl.appendChild(makeDivider('TODAY · 08:14'));
  HISTORY.forEach(function (msg) {
    msgsEl.appendChild(makeStaticRow(msg.role, msg.html, msg.time));
  });
  msgsEl.appendChild(makeDivider('NOW'));
  // Scroll to bottom (no animation — this is history)
  msgsEl.scrollTop = msgsEl.scrollHeight;

  // ── Panel open/close ───────────────────────────────────────────────────────

  function openPanel() {
    if (isOpen) return;
    isOpen = true;
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    backdrop.classList.add('is-visible');
    trigger.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    // Focus input after slide-in
    setTimeout(function () { inputEl.focus(); }, 400);
  }

  function closePanel() {
    if (!isOpen) return;
    isOpen = false;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    backdrop.classList.remove('is-visible');
    trigger.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  }

  // ── Message delivery ───────────────────────────────────────────────────────

  function sendAIResponse(html, delay) {
    delay = delay || 0;
    var thinking = makeTypingRow();
    msgsEl.appendChild(thinking);
    scrollBottom(msgsEl);

    setTimeout(function () {
      // Remove thinking indicator
      if (thinking.parentNode) thinking.parentNode.removeChild(thinking);

      var result = makeTypedAIRow(now());
      msgsEl.appendChild(result.row);
      scrollBottom(msgsEl);

      typeHTML(result.bubble, html, 18, function () {
        scrollBottom(msgsEl);
        isTyping = false;
        sendBtn.disabled = inputEl.value.trim().length === 0;
      });
    }, delay);
  }

  function handleQuery(queryText, htmlResponse) {
    if (isTyping) return;
    isTyping = true;
    sendBtn.disabled = true;

    // User message
    var userRow = makeUserRow(queryText, now());
    msgsEl.appendChild(userRow);
    scrollBottom(msgsEl);

    sendAIResponse(htmlResponse, 1100);
  }

  // ── Event bindings ─────────────────────────────────────────────────────────

  // Trigger
  trigger.addEventListener('click', function () {
    isOpen ? closePanel() : openPanel();
  });

  // Backdrop
  backdrop.addEventListener('click', closePanel);

  // Close button
  closeBtn.addEventListener('click', closePanel);

  // Escape key
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) closePanel();
  });

  // Chip clicks
  chipsRow.addEventListener('click', function (e) {
    var chip = e.target.closest('.af-ai-chip');
    if (!chip) return;
    var label = chip.dataset.query;
    var response = CHIP_RESPONSES[label] || FREE_TEXT_RESPONSE;
    handleQuery(label, response);
  });

  // Input auto-resize + send enable
  inputEl.addEventListener('input', function () {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
    sendBtn.disabled = inputEl.value.trim().length === 0 || isTyping;
  });

  // Enter to send
  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) doSend();
    }
  });

  // Send button
  sendBtn.addEventListener('click', function () {
    if (!sendBtn.disabled) doSend();
  });

  function doSend() {
    var text = inputEl.value.trim();
    if (!text || isTyping) return;

    // Clear input
    inputEl.value = '';
    inputEl.style.height = 'auto';
    sendBtn.disabled = true;

    handleQuery(text, FREE_TEXT_RESPONSE);

    if (isOpen) inputEl.focus();
  }

}());
