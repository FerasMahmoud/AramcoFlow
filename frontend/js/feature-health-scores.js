/**
 * AramcoFlow — Work Order Health Scores
 * ─────────────────────────────────────
 * Scans work order cards/rows and injects operational health badges.
 *
 * Augments:
 *   · .task-card    — 3px bottom health bar + pill badge (top-right overlay)
 *   · .issue-row    — pill badge appended as last flex child
 *   · #task-modal   — "Health Score" meta section in modal sidebar
 *
 * Health classification (index-based, deterministic):
 *   · index % 3 === 0 → Critical  (score 25–40)  red   oklch(62% 0.22 25)
 *   · index % 2 === 0 → At Risk   (score 55–70)  amber oklch(68% 0.18 45)
 *   · otherwise       → Healthy   (score 78–95)  green oklch(65% 0.12 160)
 *
 * No external dependencies. Self-contained CSS injection.
 * Public API exposed on window.HealthScores.
 *
 * @module feature-health-scores
 * @version 2.0.0
 */

(function AramcoFlowHealthScores(global) {
  'use strict';

  // ─── Design Tokens ──────────────────────────────────────────────────────────

  /** oklch color for each health level */
  const COLOR = {
    CRITICAL : 'oklch(62% 0.22 25)',
    AT_RISK  : 'oklch(68% 0.18 45)',
    HEALTHY  : 'oklch(65% 0.12 160)',
  };

  /**
   * Full definition for each health level.
   * scoreMin/scoreMax bracket used with a seeded pseudo-random to pick a
   * deterministic score that looks realistic but varies per element.
   */
  const LEVELS = {
    CRITICAL: {
      key:      'CRITICAL',
      cssKey:   'critical',
      icon:     '✕',
      label:    'CRITICAL',
      color:    COLOR.CRITICAL,
      scoreMin: 25,
      scoreMax: 40,
    },
    AT_RISK: {
      key:      'AT_RISK',
      cssKey:   'at-risk',
      icon:     '▲',
      label:    'AT RISK',
      color:    COLOR.AT_RISK,
      scoreMin: 55,
      scoreMax: 70,
    },
    HEALTHY: {
      key:      'HEALTHY',
      cssKey:   'healthy',
      icon:     '●',
      label:    'HEALTHY',
      color:    COLOR.HEALTHY,
      scoreMin: 78,
      scoreMax: 95,
    },
  };

  /** Factor pools per level — 3 are selected deterministically for modal display */
  const FACTORS = {
    CRITICAL: [
      { text: 'Due date proximity',       severity: 'HIGH'   },
      { text: 'Pending NCR review',       severity: 'HIGH'   },
      { text: 'Unresolved safety flag',   severity: 'HIGH'   },
      { text: 'Awaiting HSE clearance',   severity: 'HIGH'   },
      { text: 'Resource conflict',        severity: 'MEDIUM' },
      { text: 'Overdue inspection log',   severity: 'MEDIUM' },
    ],
    AT_RISK: [
      { text: 'Due date proximity',       severity: 'HIGH'   },
      { text: 'Pending NCR review',       severity: 'MEDIUM' },
      { text: 'Resource allocated',       severity: 'LOW'    },
      { text: 'Change order pending',     severity: 'MEDIUM' },
      { text: 'Vendor lead time',         severity: 'MEDIUM' },
      { text: 'Permit renewal required',  severity: 'LOW'    },
    ],
    HEALTHY: [
      { text: 'All milestones on track',  severity: 'LOW'    },
      { text: 'Resource allocated',       severity: 'LOW'    },
      { text: 'No open NCRs',             severity: 'LOW'    },
      { text: 'Inspection cleared',       severity: 'LOW'    },
      { text: 'Materials confirmed',      severity: 'LOW'    },
      { text: 'Permit valid',             severity: 'LOW'    },
    ],
  };

  const SEVERITY_COLOR = {
    HIGH:   COLOR.CRITICAL,
    MEDIUM: COLOR.AT_RISK,
    LOW:    COLOR.HEALTHY,
  };

  // ─── Score Engine ────────────────────────────────────────────────────────────

  /**
   * Classify a DOM element's health level based on its NodeList index.
   * Pattern: every 3rd → Critical, every 2nd → At Risk, rest → Healthy.
   *
   * @param {number} index  — zero-based index of element in its NodeList
   * @returns {object}  — one of LEVELS.*
   */
  function classifyByIndex(index) {
    if (index % 3 === 0) return LEVELS.CRITICAL;
    if (index % 2 === 0) return LEVELS.AT_RISK;
    return LEVELS.HEALTHY;
  }

  /**
   * Produces a deterministic score within [min, max] using the element's
   * DOM index as an LCG-style seed. Same index always → same score.
   *
   * @param {number} min
   * @param {number} max
   * @param {number} seed
   * @returns {number}
   */
  function seededScore(min, max, seed) {
    const hash = ((seed * 1664525 + 1013904223) >>> 0) % 1000;
    return min + Math.round((hash / 999) * (max - min));
  }

  /**
   * Pick 3 factors from the pool deterministically using the element index.
   *
   * @param {string} levelKey   — 'CRITICAL' | 'AT_RISK' | 'HEALTHY'
   * @param {number} seed
   * @returns {Array<{text:string, severity:string}>}
   */
  function pickFactors(levelKey, seed) {
    const pool  = FACTORS[levelKey] || FACTORS.HEALTHY;
    const start = seed % Math.max(1, pool.length - 2);
    return pool.slice(start, start + 3);
  }

  // ─── CSS Injection ───────────────────────────────────────────────────────────

  function injectStyles() {
    const STYLE_ID = 'af-hs-styles';
    if (document.getElementById(STYLE_ID)) return;

    const css = /* css */ `
      /* ── AramcoFlow: Work Order Health Scores v2 ─────────────────────────── */

      /* Ensure kanban cards are positioned for absolute children */
      .task-card {
        position: relative !important;
        overflow: visible !important;   /* badge can clip outside card edge */
      }

      /* ── Pill badge — shared base ──────────────────────────────────────────── */
      .af-hs-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px 2px 6px;
        border-radius: 3px;
        font-family: 'DM Mono', 'JetBrains Mono', 'Cascadia Code', ui-monospace, monospace;
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        white-space: nowrap;
        line-height: 1.6;
        border: 1px solid transparent;
        pointer-events: none;
        user-select: none;
        /* Entrance: clip-path reveal from left */
        clip-path: inset(0 100% 0 0);
        animation: af-hs-badge-reveal 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      @keyframes af-hs-badge-reveal {
        to { clip-path: inset(0 0% 0 0); }
      }

      /* Badge color skins */
      .af-hs-badge.af-hs-critical {
        color:            oklch(62% 0.22 25);
        background-color: color-mix(in oklch, oklch(62% 0.22 25) 12%, transparent);
        border-color:     color-mix(in oklch, oklch(62% 0.22 25) 35%, transparent);
      }
      .af-hs-badge.af-hs-at-risk {
        color:            oklch(68% 0.18 45);
        background-color: color-mix(in oklch, oklch(68% 0.18 45) 12%, transparent);
        border-color:     color-mix(in oklch, oklch(68% 0.18 45) 35%, transparent);
      }
      .af-hs-badge.af-hs-healthy {
        color:            oklch(65% 0.12 160);
        background-color: color-mix(in oklch, oklch(65% 0.12 160) 12%, transparent);
        border-color:     color-mix(in oklch, oklch(65% 0.12 160) 35%, transparent);
      }

      /* ── Kanban card: top-right badge overlay ─────────────────────────────── */
      .af-hs-card-badge {
        position: absolute;
        top: 8px;
        right: 8px;
        z-index: 20;
        animation-delay: 0.05s;
      }

      /* ── Kanban card: 3px bottom health bar ──────────────────────────────── */
      .af-hs-bar-track {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: oklch(20% 0.006 240);
        border-radius: 0 0 inherit inherit;
        overflow: hidden;
        z-index: 1;
        pointer-events: none;
      }

      .af-hs-bar-fill {
        height: 100%;
        width: 0%;
        border-radius: 0;
        transition: width 0.6s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .af-hs-bar-fill.af-hs-critical {
        background: linear-gradient(90deg, oklch(62% 0.22 25), oklch(68% 0.24 30));
      }
      .af-hs-bar-fill.af-hs-at-risk {
        background: linear-gradient(90deg, oklch(68% 0.18 45), oklch(74% 0.20 55));
      }
      .af-hs-bar-fill.af-hs-healthy {
        background: linear-gradient(90deg, oklch(65% 0.12 160), oklch(72% 0.14 165));
      }

      /* ── Backlog row: badge wrapper ───────────────────────────────────────── */
      .af-hs-row-wrap {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        margin-left: 8px;
      }

      /* ── Modal: health score section ─────────────────────────────────────── */
      .af-hs-modal-section {
        border-top: 1px solid oklch(22% 0.007 240);
        padding-top: 14px;
        margin-top: 14px;
        opacity: 0;
        transform: translateY(6px);
        animation: af-hs-section-in 0.28s cubic-bezier(0.16, 1, 0.3, 1) 0.05s forwards;
      }

      @keyframes af-hs-section-in {
        to { opacity: 1; transform: translateY(0); }
      }

      .af-hs-meta-label {
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 9px;
        font-weight: 500;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: oklch(42% 0.006 240);
        margin: 0 0 10px 0;
      }

      .af-hs-score-row {
        display: flex;
        align-items: baseline;
        gap: 5px;
        margin-bottom: 10px;
      }

      .af-hs-score-num {
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 38px;
        font-weight: 500;
        line-height: 1;
        letter-spacing: -0.03em;
        color: oklch(92% 0.003 240);
      }

      .af-hs-score-denom {
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 13px;
        color: oklch(42% 0.006 240);
        letter-spacing: 0;
      }

      /* Modal score bar */
      .af-hs-modal-bar-track {
        height: 6px;
        background: oklch(20% 0.007 240);
        border-radius: 3px;
        overflow: hidden;
        margin-bottom: 10px;
      }

      .af-hs-modal-bar-fill {
        height: 100%;
        width: 0%;
        border-radius: 3px;
        transition: width 0.7s 0.12s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .af-hs-modal-bar-fill.af-hs-critical {
        background: linear-gradient(90deg,
          color-mix(in oklch, oklch(62% 0.22 25) 70%, transparent),
          oklch(62% 0.22 25));
      }
      .af-hs-modal-bar-fill.af-hs-at-risk {
        background: linear-gradient(90deg,
          color-mix(in oklch, oklch(68% 0.18 45) 70%, transparent),
          oklch(68% 0.18 45));
      }
      .af-hs-modal-bar-fill.af-hs-healthy {
        background: linear-gradient(90deg,
          color-mix(in oklch, oklch(65% 0.12 160) 70%, transparent),
          oklch(65% 0.12 160));
      }

      /* Modal status line */
      .af-hs-status-line {
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 10px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: oklch(60% 0.008 240);
        margin: 0 0 12px 0;
      }

      .af-hs-status-line strong {
        font-weight: 500;
      }

      /* Factors */
      .af-hs-factors-label {
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 9px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: oklch(42% 0.006 240);
        margin: 0 0 6px 0;
      }

      .af-hs-factors-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }

      .af-hs-factor {
        display: flex;
        align-items: center;
        gap: 7px;
        font-family: 'DM Mono', ui-monospace, monospace;
        font-size: 10px;
        color: oklch(60% 0.008 240);
        opacity: 0;
        transform: translateX(-5px);
        animation: af-hs-factor-in 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      .af-hs-factor:nth-child(1) { animation-delay: 0.18s; }
      .af-hs-factor:nth-child(2) { animation-delay: 0.25s; }
      .af-hs-factor:nth-child(3) { animation-delay: 0.32s; }

      @keyframes af-hs-factor-in {
        to { opacity: 1; transform: translateX(0); }
      }

      .af-hs-factor-dot {
        font-size: 7px;
        flex-shrink: 0;
        line-height: 1;
      }

      .af-hs-factor-text {
        flex: 1;
        letter-spacing: 0.02em;
      }

      .af-hs-factor-sev {
        font-size: 9px;
        font-weight: 500;
        letter-spacing: 0.09em;
        text-transform: uppercase;
        opacity: 0.8;
      }
    `;

    const el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = css;
    document.head.appendChild(el);
  }

  // ─── Element Builders ────────────────────────────────────────────────────────

  /**
   * Build a pill badge element.
   *
   * @param {object} level   — one of LEVELS.*
   * @param {string} [extra] — additional CSS classes
   * @returns {HTMLElement}
   */
  function buildBadge(level, extra) {
    const el = document.createElement('span');
    el.className = `af-hs-badge af-hs-${level.cssKey}${extra ? ' ' + extra : ''}`;
    el.setAttribute('aria-label', `Health: ${level.label}`);
    el.setAttribute('role', 'status');
    // Icon span + label span — allows independent styling if needed
    el.innerHTML =
      `<span aria-hidden="true">${level.icon}</span>` +
      `<span>${level.label}</span>`;
    return el;
  }

  /**
   * Build a 3px animated health bar for kanban cards.
   *
   * @param {object} level  — LEVELS.*
   * @param {number} score  — 0–100
   * @returns {HTMLElement}
   */
  function buildCardBar(level, score) {
    const track = document.createElement('div');
    track.className = 'af-hs-bar-track';

    const fill = document.createElement('div');
    fill.className = `af-hs-bar-fill af-hs-${level.cssKey}`;

    track.appendChild(fill);

    // Animate to actual width after two frames so CSS transition fires
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        fill.style.width = score + '%';
      });
    });

    return track;
  }

  /**
   * Build the modal Health Score section DOM.
   *
   * @param {object} level   — LEVELS.*
   * @param {number} score   — 0–100
   * @param {number} seed    — element index for factor selection
   * @returns {HTMLElement}
   */
  function buildModalSection(level, score, seed) {
    const factors = pickFactors(level.key, seed);

    const section = document.createElement('div');
    section.className = 'af-hs-modal-section';
    section.id = 'af-hs-modal-section';

    // Section heading
    const heading = document.createElement('p');
    heading.className = 'af-hs-meta-label';
    heading.textContent = 'Health Score';
    section.appendChild(heading);

    // Large score number
    const scoreRow = document.createElement('div');
    scoreRow.className = 'af-hs-score-row';

    const numEl = document.createElement('span');
    numEl.className = 'af-hs-score-num';
    numEl.style.color = level.color;
    numEl.textContent = String(score);

    const denomEl = document.createElement('span');
    denomEl.className = 'af-hs-score-denom';
    denomEl.textContent = '/ 100';

    scoreRow.appendChild(numEl);
    scoreRow.appendChild(denomEl);
    section.appendChild(scoreRow);

    // Score bar
    const barTrack = document.createElement('div');
    barTrack.className = 'af-hs-modal-bar-track';

    const barFill = document.createElement('div');
    barFill.className = `af-hs-modal-bar-fill af-hs-${level.cssKey}`;
    barTrack.appendChild(barFill);
    section.appendChild(barTrack);

    // Animate bar fill after mount
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        barFill.style.width = score + '%';
      });
    });

    // Status line
    const statusLine = document.createElement('p');
    statusLine.className = 'af-hs-status-line';
    statusLine.innerHTML =
      'Status: <strong style="color:' + level.color + '">' + level.label + '</strong>';
    section.appendChild(statusLine);

    // Factors
    const factorsHeading = document.createElement('p');
    factorsHeading.className = 'af-hs-factors-label';
    factorsHeading.textContent = 'Factors';
    section.appendChild(factorsHeading);

    const list = document.createElement('ul');
    list.className = 'af-hs-factors-list';
    list.setAttribute('role', 'list');

    factors.forEach(function (factor) {
      const item = document.createElement('li');
      item.className = 'af-hs-factor';

      const dot = document.createElement('span');
      dot.className = 'af-hs-factor-dot';
      dot.style.color = SEVERITY_COLOR[factor.severity] || COLOR.HEALTHY;
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '●';

      const text = document.createElement('span');
      text.className = 'af-hs-factor-text';
      text.textContent = factor.text;

      const sev = document.createElement('span');
      sev.className = 'af-hs-factor-sev';
      sev.style.color = SEVERITY_COLOR[factor.severity] || COLOR.HEALTHY;
      sev.textContent = factor.severity;

      item.appendChild(dot);
      item.appendChild(text);
      item.appendChild(sev);
      list.appendChild(item);
    });

    section.appendChild(list);
    return section;
  }

  // ─── Augmentation: Kanban Cards ──────────────────────────────────────────────

  /**
   * Augment a single .task-card with a bottom bar + top-right badge.
   * Uses `data-health-scored="true"` to prevent double-processing.
   *
   * @param {Element} card
   * @param {number}  index  — global index in NodeList
   */
  function augmentCard(card, index) {
    if (card.dataset.healthScored === 'true') return;
    card.dataset.healthScored = 'true';

    const level = classifyByIndex(index);
    const score = seededScore(level.scoreMin, level.scoreMax, index);

    // Persist for modal reference
    card.dataset.healthKey   = level.key;
    card.dataset.healthScore = String(score);
    card.dataset.healthIndex = String(index);

    // 3px bottom bar
    card.appendChild(buildCardBar(level, score));

    // Pill badge — top-right overlay
    card.appendChild(buildBadge(level, 'af-hs-card-badge'));
  }

  /**
   * Scan all .task-card elements not yet scored.
   */
  function scanCards() {
    const all = document.querySelectorAll('.task-card');
    all.forEach(function (card) {
      if (card.dataset.healthScored === 'true') return;
      // Determine global index from the full NodeList
      const idx = Array.prototype.indexOf.call(all, card);
      augmentCard(card, idx >= 0 ? idx : 0);
    });
  }

  // ─── Augmentation: Backlog Rows ──────────────────────────────────────────────

  /**
   * Augment a single .issue-row with an inline pill badge.
   *
   * @param {Element} row
   * @param {number}  index
   */
  function augmentRow(row, index) {
    if (row.dataset.healthScored === 'true') return;
    row.dataset.healthScored = 'true';

    const level = classifyByIndex(index);
    const score = seededScore(level.scoreMin, level.scoreMax, index);

    row.dataset.healthKey   = level.key;
    row.dataset.healthScore = String(score);
    row.dataset.healthIndex = String(index);

    // Ensure row is flex so badge sits at end
    const computed = getComputedStyle(row);
    if (computed.display !== 'flex' && computed.display !== 'inline-flex' &&
        computed.display !== 'grid'  && computed.display !== 'inline-grid') {
      row.style.display    = 'flex';
      row.style.alignItems = 'center';
    }

    const wrap = document.createElement('span');
    wrap.className = 'af-hs-row-wrap';
    wrap.appendChild(buildBadge(level));
    row.appendChild(wrap);
  }

  /**
   * Scan all .issue-row elements not yet scored.
   */
  function scanRows() {
    const all = document.querySelectorAll('.issue-row');
    all.forEach(function (row) {
      if (row.dataset.healthScored === 'true') return;
      const idx = Array.prototype.indexOf.call(all, row);
      augmentRow(row, idx >= 0 ? idx : 0);
    });
  }

  // ─── Augmentation: Task Modal ────────────────────────────────────────────────

  /**
   * Injects the Health Score section into an open task modal's meta sidebar.
   * Reads health data from the element that was clicked to open the modal,
   * stored on document.body.dataset by the click interceptor below.
   *
   * @param {Element} modal  — the modal root element
   */
  function injectModalHealth(modal) {
    // Remove any stale injection
    const existing = modal.querySelector('#af-hs-modal-section');
    if (existing) existing.remove();

    // Resolve score from click context (stored by interceptor)
    const score = parseInt(document.body.dataset.afHsScore || '73', 10);
    const key   = document.body.dataset.afHsKey              || 'AT_RISK';
    const seed  = parseInt(document.body.dataset.afHsIndex   || '1', 10);
    const level = LEVELS[key] || LEVELS.AT_RISK;

    // Find meta sidebar — try several naming patterns used across the app
    const sidebar =
      modal.querySelector('.modal-meta')   ||
      modal.querySelector('.task-meta')    ||
      modal.querySelector('.modal-sidebar')||
      modal.querySelector('[class*="meta"]') ||
      modal.querySelector('[class*="sidebar"]') ||
      modal.querySelector('[class*="detail"]');

    if (!sidebar) return;

    sidebar.appendChild(buildModalSection(level, score, seed));
  }

  /**
   * Click interceptor (capture phase) — records which work order element
   * triggered the modal so the modal health section knows what to show.
   */
  function installClickInterceptor() {
    document.addEventListener('click', function (e) {
      var source =
        e.target.closest('.task-card[data-health-scored]') ||
        e.target.closest('.issue-row[data-health-scored]');

      if (!source) return;

      document.body.dataset.afHsScore = source.dataset.healthScore || '73';
      document.body.dataset.afHsKey   = source.dataset.healthKey   || 'AT_RISK';
      document.body.dataset.afHsIndex = source.dataset.healthIndex  || '1';
    }, true); // capture phase — fires before app handlers
  }

  // ─── MutationObserver: Modal Visibility ─────────────────────────────────────

  /**
   * Returns true if an element is currently visible/active as a modal.
   * Checks common class + aria patterns.
   */
  function isModalActive(el) {
    if (!el) return false;
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    return (
      el.classList.contains('active')  ||
      el.classList.contains('open')    ||
      el.classList.contains('visible') ||
      el.classList.contains('is-open') ||
      el.getAttribute('aria-hidden') === 'false' ||
      el.hasAttribute('open')
    );
  }

  /** Debounce timer handle for modal injection */
  var _modalTimer = null;

  function scheduleModalInjection(modal) {
    clearTimeout(_modalTimer);
    _modalTimer = setTimeout(function () {
      if (isModalActive(modal)) injectModalHealth(modal);
    }, 200);
  }

  /**
   * Observes document.body subtree for modal elements becoming active.
   * Watches both childList additions and attribute mutations.
   */
  function watchModals() {
    var MODAL_SELECTORS = [
      '#task-modal',
      '.modal-overlay',
      '.task-modal',
      '[class*="modal"]',
      '[class*="dialog"]',
    ];

    function isModalEl(el) {
      if (!el || el.nodeType !== 1) return false;
      return MODAL_SELECTORS.some(function (sel) {
        try { return el.matches(sel); } catch (e) { return false; }
      });
    }

    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        // Newly added nodes
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach(function (node) {
            if (node.nodeType !== 1) return;
            var modal = isModalEl(node) ? node
              : node.querySelector && node.querySelector(MODAL_SELECTORS.join(','));
            if (modal && isModalActive(modal)) {
              scheduleModalInjection(modal);
            }
          });
        }

        // Attribute change on existing element
        if (mutation.type === 'attributes' && isModalEl(mutation.target)) {
          if (isModalActive(mutation.target)) {
            scheduleModalInjection(mutation.target);
          }
        }
      });
    });

    observer.observe(document.body, {
      childList:       true,
      subtree:         true,
      attributes:      true,
      attributeFilter: ['class', 'style', 'aria-hidden', 'open'],
    });
  }

  // ─── MutationObserver: New Cards / Rows ─────────────────────────────────────

  /**
   * Watches for new .task-card and .issue-row elements dynamically added
   * to the DOM (e.g. virtual scroll, lazy render, SPA navigation) and
   * badges them immediately.
   */
  function watchNewElements() {
    var _debounce = null;

    function scheduleRescan() {
      clearTimeout(_debounce);
      _debounce = setTimeout(function () {
        scanCards();
        scanRows();
      }, 80);
    }

    var observer = new MutationObserver(function (mutations) {
      var relevant = false;
      mutations.forEach(function (mutation) {
        if (mutation.type !== 'childList') return;
        mutation.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          if (
            node.classList.contains('task-card') ||
            node.classList.contains('issue-row') ||
            (node.querySelector && node.querySelector('.task-card, .issue-row'))
          ) {
            relevant = true;
          }
        });
      });
      if (relevant) scheduleRescan();
    });

    observer.observe(document.body, {
      childList: true,
      subtree:   true,
    });
  }

  // ─── Full Scan Orchestrator ──────────────────────────────────────────────────

  function scanAll() {
    scanCards();
    scanRows();
  }

  // ─── Init ────────────────────────────────────────────────────────────────────

  function init() {
    injectStyles();
    scanAll();
    installClickInterceptor();
    watchModals();
    watchNewElements();

    // Catch content rendered by frameworks after initial paint
    setTimeout(scanAll, 500);
    setTimeout(scanAll, 1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ─── Public API ──────────────────────────────────────────────────────────────

  /**
   * window.HealthScores — exposed for external modules and debugging.
   *
   * .refresh()              — re-scan all views immediately
   * .refreshModal(modal)    — inject health section into a specific modal element
   * .classifyByIndex(n)     — returns the LEVELS object for index n
   * .version                — semver string
   */
  global.HealthScores = {
    refresh: scanAll,
    refreshModal: injectModalHealth,
    classifyByIndex: classifyByIndex,
    version: '2.0.0',
  };

}(window));
