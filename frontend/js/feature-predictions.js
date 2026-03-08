/**
 * AramcoFlow — Predictive Analytics & Forecast Tab
 * ─────────────────────────────────────────────────
 * Injects an "AI Forecast" tab into the Reports view (#view-reports).
 * Hooks into the existing .report-tab / .report-panel tab system in app.js.
 *
 * The existing delegated click listener in app.js handles all .report-tab
 * buttons using data-report-tab + #report-panel-{name} convention — this
 * file follows that exact pattern so no changes to app.js are needed.
 *
 * Sections:
 *   1. AI Insight Banner
 *   2. Campaign Completion Forecast Cards (2-col grid)
 *   3. 30-Day Resource Utilization Forecast Table
 *   4. NCR Volume Trend Bar Chart (CSS-only, animated)
 *   5. Campaign Velocity Forecast Table
 *
 * No external dependencies. All CSS injected via <style> tag.
 *
 * @module feature-predictions
 */

(function (global) {
  'use strict';

  /* ── Namespace ────────────────────────────────────────────────────────────── */
  const NS = 'fp';

  /* ═══════════════════════════════════════════════════════════════════════════
     STYLES
  ═══════════════════════════════════════════════════════════════════════════ */

  function injectStyles() {
    if (document.getElementById(NS + '-styles')) return;

    const style = document.createElement('style');
    style.id = NS + '-styles';
    style.textContent = [
      /* ── Panel ─────────────────────────────────────────────────────────── */
      '#report-panel-forecast {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 20px;',
      '  padding-bottom: 48px;',
      '  animation: fp-fadein 280ms cubic-bezier(0.16,1,0.3,1) both;',
      '}',
      '@keyframes fp-fadein {',
      '  from { opacity:0; transform:translateY(6px); }',
      '  to   { opacity:1; transform:translateY(0);   }',
      '}',

      /* ── AI Banner ──────────────────────────────────────────────────────── */
      '.fp-banner {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 16px;',
      '  padding: 16px 20px;',
      '  border-radius: var(--r-lg,8px);',
      '  background: linear-gradient(110deg,',
      '    oklch(20% 0.04 195 / 0.55) 0%,',
      '    oklch(16% 0.025 210 / 0.40) 60%,',
      '    oklch(13% 0.010 230 / 0.30) 100%);',
      '  border: 1px solid oklch(65% 0.18 195 / 0.25);',
      '  position: relative;',
      '  overflow: hidden;',
      '}',
      '.fp-banner::before {',
      '  content: "";',
      '  position: absolute;',
      '  inset: 0;',
      '  background: radial-gradient(ellipse 60% 80% at 0% 50%,',
      '    oklch(65% 0.18 195 / 0.06) 0%, transparent 70%);',
      '  pointer-events: none;',
      '}',
      '.fp-banner-left {',
      '  display: flex;',
      '  align-items: flex-start;',
      '  gap: 12px;',
      '}',
      '.fp-banner-icon {',
      '  flex-shrink: 0;',
      '  width: 32px; height: 32px;',
      '  border-radius: var(--r-md,5px);',
      '  background: oklch(65% 0.18 195 / 0.15);',
      '  border: 1px solid oklch(65% 0.18 195 / 0.30);',
      '  display: flex; align-items: center; justify-content: center;',
      '  font-size: 15px;',
      '  margin-top: 1px;',
      '}',
      '.fp-banner-title {',
      '  font-family: var(--font-display,"Plus Jakarta Sans",system-ui,sans-serif);',
      '  font-size: 13px; font-weight: 600;',
      '  color: var(--text-primary,oklch(92% 0.003 240));',
      '  margin-bottom: 3px; line-height: 1.3;',
      '}',
      '.fp-banner-title strong { color: oklch(72% 0.20 195); }',
      '.fp-banner-sub {',
      '  font-size: 12px;',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '  line-height: 1.4;',
      '}',
      '.fp-conf-chip {',
      '  flex-shrink: 0;',
      '  padding: 4px 10px;',
      '  border-radius: var(--r-full,9999px);',
      '  background: oklch(65% 0.18 195 / 0.12);',
      '  border: 1px solid oklch(65% 0.18 195 / 0.30);',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 11px; font-weight: 500;',
      '  color: oklch(72% 0.20 195);',
      '  letter-spacing: 0.04em; white-space: nowrap;',
      '}',

      /* ── Section label ──────────────────────────────────────────────────── */
      '.fp-section-label {',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px; font-weight: 500;',
      '  letter-spacing: 0.12em; text-transform: uppercase;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '  margin-bottom: 10px;',
      '}',

      /* ── Card grid ──────────────────────────────────────────────────────── */
      '.fp-cards-grid {',
      '  display: grid;',
      '  grid-template-columns: repeat(2,1fr);',
      '  gap: 14px;',
      '}',
      '@media (max-width:700px) { .fp-cards-grid { grid-template-columns:1fr; } }',

      '.fp-card {',
      '  background: var(--bg-elevated,oklch(16% 0.007 240));',
      '  border: 1px solid var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '  border-radius: var(--r-lg,8px);',
      '  padding: 16px 18px;',
      '  display: flex; flex-direction: column; gap: 12px;',
      '  transition: border-color 200ms cubic-bezier(0.16,1,0.3,1);',
      '}',
      '.fp-card:hover {',
      '  border-color: var(--border-default,oklch(28% 0.010 240));',
      '}',
      '.fp-card-header {',
      '  display: flex; align-items: flex-start;',
      '  justify-content: space-between; gap: 8px;',
      '}',
      '.fp-card-title {',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px; font-weight: 500;',
      '  letter-spacing: 0.10em; text-transform: uppercase;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '}',
      '.fp-card-value {',
      '  font-family: var(--font-display,"Plus Jakarta Sans",system-ui,sans-serif);',
      '  font-size: 18px; font-weight: 700;',
      '  color: var(--text-primary,oklch(92% 0.003 240));',
      '  line-height: 1.2;',
      '}',
      '.fp-card-sub {',
      '  font-size: 12px;',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '  margin-top: 2px; line-height: 1.4;',
      '}',
      '.fp-risk-tag {',
      '  font-size: 11px;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  padding: 3px 8px;',
      '  background: var(--bg-surface,oklch(13% 0.006 240));',
      '  border-radius: var(--r-sm,3px);',
      '  border: 1px solid var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '}',

      /* ── Status chips ───────────────────────────────────────────────────── */
      '.fp-chip {',
      '  display: inline-flex; align-items: center;',
      '  padding: 2px 8px;',
      '  border-radius: var(--r-full,9999px);',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px; font-weight: 500;',
      '  letter-spacing: 0.06em; text-transform: uppercase;',
      '  white-space: nowrap; flex-shrink: 0;',
      '}',
      '.fp-chip-green {',
      '  background: oklch(65% 0.12 160 / 0.12);',
      '  border: 1px solid oklch(65% 0.12 160 / 0.35);',
      '  color: oklch(65% 0.12 160);',
      '}',
      '.fp-chip-amber {',
      '  background: oklch(68% 0.18 45 / 0.12);',
      '  border: 1px solid oklch(68% 0.18 45 / 0.35);',
      '  color: oklch(68% 0.18 45);',
      '}',
      '.fp-chip-teal {',
      '  background: oklch(65% 0.18 195 / 0.12);',
      '  border: 1px solid oklch(65% 0.18 195 / 0.30);',
      '  color: oklch(72% 0.20 195);',
      '}',
      '.fp-chip-blue {',
      '  background: oklch(62% 0.15 250 / 0.12);',
      '  border: 1px solid oklch(62% 0.15 250 / 0.30);',
      '  color: oklch(68% 0.15 250);',
      '}',

      /* ── Confidence bar ─────────────────────────────────────────────────── */
      '.fp-conf-wrap { display:flex; flex-direction:column; gap:5px; }',
      '.fp-conf-label {',
      '  display: flex; justify-content: space-between;',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '}',
      '.fp-conf-label span:last-child {',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '  font-weight: 500;',
      '}',
      '.fp-conf-track {',
      '  height: 3px;',
      '  background: var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '  border-radius: 2px; overflow: hidden;',
      '}',
      '.fp-conf-fill {',
      '  height: 100%; border-radius: 2px;',
      '  width: 0%;',
      '  transition: width 700ms cubic-bezier(0.16,1,0.3,1);',
      '}',
      '.fp-conf-fill[data-color="teal"]  { background: oklch(65% 0.18 195); }',
      '.fp-conf-fill[data-color="amber"] { background: oklch(68% 0.18 45); }',
      '.fp-conf-fill[data-color="green"] { background: oklch(65% 0.12 160); }',
      '.fp-conf-fill[data-color="blue"]  { background: oklch(62% 0.15 250); }',

      /* ── Full-width card ────────────────────────────────────────────────── */
      '.fp-full-card {',
      '  background: var(--bg-elevated,oklch(16% 0.007 240));',
      '  border: 1px solid var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '  border-radius: var(--r-lg,8px);',
      '  padding: 18px 20px;',
      '  display: flex; flex-direction: column; gap: 14px;',
      '}',
      '.fp-card-hdr { display:flex; flex-direction:column; gap:3px; }',
      '.fp-card-hdr-title {',
      '  font-family: var(--font-display,"Plus Jakarta Sans",system-ui,sans-serif);',
      '  font-size: 13px; font-weight: 600;',
      '  color: var(--text-primary,oklch(92% 0.003 240));',
      '}',
      '.fp-card-hdr-sub {',
      '  font-size: 11.5px;',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '}',

      /* ── Tables ─────────────────────────────────────────────────────────── */
      '.fp-table { width:100%; border-collapse:collapse; font-size:12px; }',
      '.fp-table th {',
      '  text-align: left; padding: 7px 10px;',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px; font-weight: 500;',
      '  letter-spacing: 0.08em; text-transform: uppercase;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '  border-bottom: 1px solid var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '}',
      '.fp-table td {',
      '  padding: 8px 10px;',
      '  border-bottom: 1px solid var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '  color: var(--text-primary,oklch(92% 0.003 240));',
      '  vertical-align: middle; white-space: nowrap;',
      '}',
      '.fp-table tr:last-child td { border-bottom: none; }',
      '.fp-table tr:hover td { background: var(--bg-hover,oklch(19% 0.008 240)); }',
      '.fp-table td:first-child {',
      '  font-weight: 500;',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '}',

      /* ── Utilization cells ──────────────────────────────────────────────── */
      '.fp-util {',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '  min-width: 44px; padding: 2px 7px;',
      '  border-radius: var(--r-sm,3px);',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 11px; font-weight: 500;',
      '}',
      '.fp-util-red   { background:oklch(62% 0.22 25 / 0.13); color:oklch(62% 0.22 25); border:1px solid oklch(62% 0.22 25 / 0.30); }',
      '.fp-util-amber { background:oklch(68% 0.18 45 / 0.12); color:oklch(68% 0.18 45); border:1px solid oklch(68% 0.18 45 / 0.30); }',
      '.fp-util-green { background:oklch(65% 0.12 160 / 0.10); color:oklch(65% 0.12 160); border:1px solid oklch(65% 0.12 160 / 0.28); }',

      '.fp-trend-cell { font-family:var(--font-mono,"DM Mono",monospace); font-size:11px; }',
      '.fp-trend-cell.up   { color: oklch(65% 0.12 160); }',
      '.fp-trend-cell.down { color: oklch(68% 0.18 45); }',
      '.fp-trend-cell.flat { color: var(--text-tertiary,oklch(42% 0.006 240)); }',

      /* ── NCR bar chart ──────────────────────────────────────────────────── */
      '.fp-bar-chart {',
      '  display: flex; align-items: flex-end;',
      '  gap: 8px; height: 120px; padding: 0 4px;',
      '}',
      '.fp-bar-col {',
      '  display: flex; flex-direction: column;',
      '  align-items: center; gap: 6px; flex: 1;',
      '}',
      '.fp-bar-val {',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 10px;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '  line-height: 1;',
      '}',
      '.fp-bar-wrap { flex:1; width:100%; display:flex; align-items:flex-end; }',
      '.fp-bar {',
      '  width: 100%; border-radius: 2px 2px 0 0;',
      '  height: 0%;',
      '  transition: height 650ms cubic-bezier(0.16,1,0.3,1);',
      '  background: oklch(65% 0.18 195 / 0.75);',
      '}',
      '.fp-bar.projected {',
      '  background: oklch(65% 0.18 195 / 0.22);',
      '  border: 1.5px dashed oklch(65% 0.18 195 / 0.5);',
      '  border-bottom: none;',
      '}',
      '.fp-bar-lbl {',
      '  font-family: var(--font-mono,"DM Mono",monospace);',
      '  font-size: 9.5px;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '  text-align: center; line-height: 1;',
      '}',
      '.fp-bar-baseline {',
      '  height: 1px;',
      '  background: var(--border-subtle,oklch(22% 0.008 240 / 0.7));',
      '  margin: 0 4px;',
      '}',
      '.fp-chart-footer {',
      '  font-size: 11.5px;',
      '  color: var(--text-secondary,oklch(60% 0.008 240));',
      '  padding: 4px 4px 0; line-height: 1.5;',
      '}',
      '.fp-chart-footer strong { color: oklch(65% 0.12 160); }',

      /* ── Velocity table extras ──────────────────────────────────────────── */
      '.fp-etc  { font-family:var(--font-mono,"DM Mono",monospace); font-size:11px; color:var(--accent,oklch(65% 0.18 195)); }',
      '.fp-vest { color:var(--text-tertiary,oklch(42% 0.006 240)); font-style:italic; }',

      /* ── Legend row ─────────────────────────────────────────────────────── */
      '.fp-legend {',
      '  display: flex; gap: 16px; flex-wrap: wrap; padding-top: 4px;',
      '}',
      '.fp-legend-item {',
      '  display: inline-flex; align-items: center; gap: 6px;',
      '  font-size: 11px;',
      '  color: var(--text-tertiary,oklch(42% 0.006 240));',
      '}',

      /* ── Tab button augment ─────────────────────────────────────────────── */
      '.report-tab.fp-tab {',
      '  display: inline-flex; align-items: center; gap: 5px;',
      '}',
      '.fp-tab-icon { font-size: 12px; opacity: 0.85; }',

    ].join('\n');

    document.head.appendChild(style);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     HELPERS
  ═══════════════════════════════════════════════════════════════════════════ */

  function utilClass(pct) {
    var n = parseInt(pct, 10);
    if (n > 85)  return 'fp-util fp-util-red';
    if (n >= 70) return 'fp-util fp-util-amber';
    return 'fp-util fp-util-green';
  }

  function utilCell(v) {
    return '<span class="' + utilClass(v) + '">' + v + '</span>';
  }

  function confBar(pct, color) {
    return (
      '<div class="fp-conf-wrap">' +
        '<div class="fp-conf-label">' +
          '<span>Confidence</span>' +
          '<span>' + pct + '%</span>' +
        '</div>' +
        '<div class="fp-conf-track">' +
          '<div class="fp-conf-fill" data-color="' + color + '" data-target="' + pct + '" style="width:0%"></div>' +
        '</div>' +
      '</div>'
    );
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     HTML ASSEMBLY
  ═══════════════════════════════════════════════════════════════════════════ */

  function buildPanel() {

    /* ── 1. AI Insight Banner ────────────────────────────────────────────── */
    var banner =
      '<div class="fp-banner">' +
        '<div class="fp-banner-left">' +
          '<div class="fp-banner-icon">&#10022;</div>' +
          '<div>' +
            '<div class="fp-banner-title">' +
              '<strong>AI Analysis Complete</strong>' +
              ' \u2014 Based on 847 historical work orders across 12 campaigns. Models updated 2 hours ago.' +
            '</div>' +
            '<div class="fp-banner-sub">' +
              'Predictions derived from velocity trends, resource calendars, and NCR resolution rates.' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="fp-conf-chip">Confidence: 91%</div>' +
      '</div>';

    /* ── 2. Campaign Forecast Cards ─────────────────────────────────────── */
    var card1 =
      '<div class="fp-card">' +
        '<div class="fp-card-header">' +
          '<span class="fp-card-title">Campaign 4 Completion</span>' +
          '<span class="fp-chip fp-chip-teal">On Track</span>' +
        '</div>' +
        '<div>' +
          '<div class="fp-card-value">March 19, 2026</div>' +
          '<div class="fp-card-sub">Current pace: ' +
            '<strong style="color:oklch(65% 0.12 160)">Ahead by 3 days</strong>' +
          '</div>' +
        '</div>' +
        confBar(87, 'teal') +
        '<div class="fp-risk-tag">Risk: 2 NCRs pending (low impact)</div>' +
      '</div>';

    var card2 =
      '<div class="fp-card">' +
        '<div class="fp-card-header">' +
          '<span class="fp-card-title">Campaign 5 Launch Readiness</span>' +
          '<span class="fp-chip fp-chip-amber">At Risk</span>' +
        '</div>' +
        '<div>' +
          '<div class="fp-card-value">April 2, 2026</div>' +
          '<div class="fp-card-sub">Resource gap detected</div>' +
        '</div>' +
        confBar(64, 'amber') +
        '<div class="fp-risk-tag">Risk: Drilling team at 94% capacity</div>' +
      '</div>';

    var card3 =
      '<div class="fp-card">' +
        '<div class="fp-card-header">' +
          '<span class="fp-card-title">Q2 Turnaround Window</span>' +
          '<span class="fp-chip fp-chip-green">Confirmed</span>' +
        '</div>' +
        '<div>' +
          '<div class="fp-card-value">Mar 22 \u2013 25, 2026</div>' +
          '<div class="fp-card-sub">Facility A-1 offline \u2014 Optimal shutdown window confirmed</div>' +
        '</div>' +
        confBar(93, 'green') +
      '</div>';

    var card4 =
      '<div class="fp-card">' +
        '<div class="fp-card-header">' +
          '<span class="fp-card-title">NCR Closure Rate</span>' +
          '<span class="fp-chip fp-chip-blue">Improving</span>' +
        '</div>' +
        '<div>' +
          '<div class="fp-card-value">8.3 NCRs / week</div>' +
          '<div class="fp-card-sub">' +
            'Current: <strong style="color:oklch(68% 0.18 45)">6.1 / week</strong> (below target)' +
            ' &nbsp;<span style="color:oklch(65% 0.12 160);font-weight:700">\u2191</span> improving' +
          '</div>' +
        '</div>' +
        confBar(71, 'blue') +
      '</div>';

    var cards =
      '<div>' +
        '<div class="fp-section-label">Campaign Completion Forecasts</div>' +
        '<div class="fp-cards-grid">' + card1 + card2 + card3 + card4 + '</div>' +
      '</div>';

    /* ── 3. Resource Utilization Forecast ───────────────────────────────── */
    var resData = [
      { team:'Drilling Team',      cur:'94%', w1:'91%', w2:'88%', w3:'82%', w4:'79%', trend:'down', label:'\u2193 decreasing' },
      { team:'Maintenance Crew',   cur:'81%', w1:'84%', w2:'87%', w3:'83%', w4:'78%', trend:'flat', label:'~ stable' },
      { team:'Safety Officers',    cur:'76%', w1:'78%', w2:'75%', w3:'72%', w4:'70%', trend:'down', label:'\u2193 decreasing' },
      { team:'QA / Inspection',    cur:'68%', w1:'72%', w2:'79%', w3:'85%', w4:'82%', trend:'up',   label:'\u2191 increasing' },
      { team:'Pipeline Integrity', cur:'55%', w1:'61%', w2:'68%', w3:'71%', w4:'65%', trend:'up',   label:'\u2191 increasing' },
    ];

    var resRows = resData.map(function (r) {
      return (
        '<tr>' +
          '<td>' + r.team + '</td>' +
          '<td>' + utilCell(r.cur) + '</td>' +
          '<td>' + utilCell(r.w1)  + '</td>' +
          '<td>' + utilCell(r.w2)  + '</td>' +
          '<td>' + utilCell(r.w3)  + '</td>' +
          '<td>' + utilCell(r.w4)  + '</td>' +
          '<td><span class="fp-trend-cell ' + r.trend + '">' + r.label + '</span></td>' +
        '</tr>'
      );
    }).join('');

    var legendItem = function (cls, val, lbl) {
      return (
        '<span class="fp-legend-item">' +
          '<span class="fp-util ' + cls + '" style="min-width:auto;padding:1px 6px">' + val + '</span>' +
          lbl +
        '</span>'
      );
    };

    var resourceCard =
      '<div class="fp-full-card">' +
        '<div class="fp-card-hdr">' +
          '<div class="fp-card-hdr-title">30-Day Resource Forecast</div>' +
          '<div class="fp-card-hdr-sub">Predicted team utilization based on planned work orders</div>' +
        '</div>' +
        '<div style="overflow-x:auto">' +
          '<table class="fp-table">' +
            '<thead><tr>' +
              '<th>Team</th><th>Current</th><th>Week 1</th><th>Week 2</th><th>Week 3</th><th>Week 4</th><th>Trend</th>' +
            '</tr></thead>' +
            '<tbody>' + resRows + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="fp-legend">' +
          legendItem('fp-util-red',   '94%', '&gt;85% \u2014 Critical') +
          legendItem('fp-util-amber', '81%', '70\u201385% \u2014 Elevated') +
          legendItem('fp-util-green', '55%', '&lt;70% \u2014 Normal') +
        '</div>' +
      '</div>';

    /* ── 4. NCR Volume Bar Chart ─────────────────────────────────────────── */
    var ncrWeeks = [
      { lbl:'W1', val:12, proj:false },
      { lbl:'W2', val:9,  proj:false },
      { lbl:'W3', val:14, proj:false },
      { lbl:'W4', val:8,  proj:false },
      { lbl:'W5', val:11, proj:false },
      { lbl:'W6', val:7,  proj:false },
      { lbl:'W7', val:6,  proj:false },
      { lbl:'W8', val:5,  proj:true  },
    ];
    var ncrMax = Math.max.apply(null, ncrWeeks.map(function (d) { return d.val; }));

    var barCols = ncrWeeks.map(function (d) {
      var h = Math.round((d.val / ncrMax) * 100);
      var cls = 'fp-bar' + (d.proj ? ' projected' : '');
      return (
        '<div class="fp-bar-col">' +
          '<div class="fp-bar-val">' + d.val + (d.proj ? '*' : '') + '</div>' +
          '<div class="fp-bar-wrap">' +
            '<div class="' + cls + '" data-target-h="' + h + '" style="height:0%"></div>' +
          '</div>' +
          '<div class="fp-bar-lbl">' + d.lbl + '</div>' +
        '</div>'
      );
    }).join('');

    var ncrCard =
      '<div class="fp-full-card">' +
        '<div class="fp-card-hdr">' +
          '<div class="fp-card-hdr-title">NCR Volume Trend \u2014 Last 8 Weeks</div>' +
          '<div class="fp-card-hdr-sub">* Week 8 is projected based on current closure velocity</div>' +
        '</div>' +
        '<div>' +
          '<div class="fp-bar-chart" id="fp-bar-chart">' + barCols + '</div>' +
          '<div class="fp-bar-baseline"></div>' +
        '</div>' +
        '<div class="fp-chart-footer">' +
          '<strong>\u2193 58% reduction</strong> since Campaign 4 launch \u2014' +
          ' Target: 4 NCRs / week by month end' +
        '</div>' +
      '</div>';

    /* ── 5. Campaign Velocity Forecast ──────────────────────────────────── */
    var velData = [
      { campaign:'Campaign 4', total:18, closed:12, remaining:6,  vel:'4.2 / week',       etc:'~1.4 weeks', est:false },
      { campaign:'Campaign 5', total:24, closed:0,  remaining:24, vel:'5.1 / week (est.)', etc:'~4.7 weeks', est:true  },
      { campaign:'Campaign 6', total:20, closed:0,  remaining:20, vel:'4.8 / week (est.)', etc:'~4.2 weeks', est:true  },
    ];

    var velRows = velData.map(function (r) {
      var mono = 'font-family:var(--font-mono,"DM Mono",monospace);font-size:12px';
      return (
        '<tr>' +
          '<td>' + r.campaign + '</td>' +
          '<td style="' + mono + '">' + r.total + '</td>' +
          '<td style="' + mono + ';color:oklch(65% 0.12 160)">' + r.closed + '</td>' +
          '<td style="' + mono + '">' + r.remaining + '</td>' +
          '<td style="' + mono + '" class="' + (r.est ? 'fp-vest' : '') + '">' + r.vel + '</td>' +
          '<td><span class="fp-etc">' + r.etc + '</span></td>' +
        '</tr>'
      );
    }).join('');

    var velocityCard =
      '<div class="fp-full-card">' +
        '<div class="fp-card-hdr">' +
          '<div class="fp-card-hdr-title">Campaign Velocity Forecast</div>' +
          '<div class="fp-card-hdr-sub">Estimated completion based on average weekly close rate</div>' +
        '</div>' +
        '<div style="overflow-x:auto">' +
          '<table class="fp-table">' +
            '<thead><tr>' +
              '<th>Campaign</th><th>Work Orders</th><th>Closed</th>' +
              '<th>Remaining</th><th>Avg Velocity</th><th>ETC</th>' +
            '</tr></thead>' +
            '<tbody>' + velRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    /* ── Assemble ────────────────────────────────────────────────────────── */
    var panel = document.createElement('div');
    panel.className = 'report-panel hidden';
    panel.id        = 'report-panel-forecast';
    panel.innerHTML = banner + cards + resourceCard + ncrCard + velocityCard;

    return panel;
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     ANIMATION
  ═══════════════════════════════════════════════════════════════════════════ */

  function animateConfBars(panel) {
    var fills = panel.querySelectorAll('.fp-conf-fill');
    fills.forEach(function (el) {
      var target = el.dataset.target || '0';
      requestAnimationFrame(function () {
        setTimeout(function () { el.style.width = target + '%'; }, 60);
      });
    });
  }

  function animateBarChart(panel) {
    var bars = panel.querySelectorAll('.fp-bar');
    bars.forEach(function (bar, i) {
      var h = bar.dataset.targetH || '0';
      setTimeout(function () { bar.style.height = h + '%'; }, i * 55 + 60);
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     INJECTION
  ═══════════════════════════════════════════════════════════════════════════ */

  function injectTab(reportsView) {
    // Guard: already injected
    if (document.querySelector('[data-report-tab="forecast"]')) return;

    var panel = buildPanel();
    reportsView.appendChild(panel);

    // Tab button — mirrors exact markup of existing .report-tab buttons
    var btn = document.createElement('button');
    btn.className        = 'report-tab fp-tab';
    btn.dataset.reportTab = 'forecast';
    btn.innerHTML        = '<span class="fp-tab-icon">&#10022;</span> AI Forecast';

    var tabBar = reportsView.querySelector('.report-tabs');
    if (tabBar) tabBar.appendChild(btn);

    // Track whether bars have been animated yet
    var barsAnimated = false;

    // The delegated listener in app.js handles show/hide of all .report-tab panels.
    // We only need to fire animations after the panel becomes visible.
    btn.addEventListener('click', function () {
      // Give the app.js delegated handler one tick to run first
      setTimeout(function () {
        if (!panel.classList.contains('hidden')) {
          animateConfBars(panel);
          if (!barsAnimated) {
            animateBarChart(panel);
            barsAnimated = true;
          }
        }
      }, 40);
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════════
     BOOTSTRAP
  ═══════════════════════════════════════════════════════════════════════════ */

  function init() {
    injectStyles();

    var view = document.getElementById('view-reports');
    if (view) {
      injectTab(view);
      return;
    }

    // #view-reports not yet in DOM — observe for it
    var observer = new MutationObserver(function () {
      var v = document.getElementById('view-reports');
      if (v) {
        observer.disconnect();
        injectTab(v);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Wait for DOMContentLoaded + 300ms buffer (ensures app.js has run)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(init, 300);
    });
  } else {
    setTimeout(init, 300);
  }

  // Public API
  global.PredictionsFeature = { reinit: init };

}(window));
