/**
 * AramcoFlow — Light/Dark Mode Audit Script
 * Uses Playwright with Firefox (no Chrome)
 */
const { firefox } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const FRONTEND_DIR = path.join(__dirname, 'frontend');
const PORT = 7891;
const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url === '/' ? '/index.html' : req.url.split('?')[0];
      const filePath = path.join(FRONTEND_DIR, url);
      try {
        const ext = path.extname(filePath);
        const content = fs.readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
        res.end(content);
      } catch {
        res.writeHead(404);
        res.end('Not found: ' + url);
      }
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

const VIEWS = [
  { id: 'view-dashboard', name: 'Dashboard' },
  { id: 'view-kanban',    name: 'Kanban' },
  { id: 'view-backlog',   name: 'Backlog' },
  { id: 'view-sprints',   name: 'Sprints' },
  { id: 'view-roadmap',   name: 'Roadmap' },
  { id: 'view-reports',   name: 'Reports' },
  { id: 'view-calendar',  name: 'Calendar' },
  { id: 'view-wiki',      name: 'Wiki' },
  { id: 'view-admin',     name: 'Admin' },
];

async function auditView(page, viewId, viewName, theme) {
  await page.evaluate(({ id, t }) => {
    document.documentElement.setAttribute('data-theme', t);
    document.querySelectorAll('.view').forEach(v => {
      v.style.display = 'none';
      v.style.removeProperty('display');
      v.classList.remove('active');
    });
    const target = document.getElementById(id);
    if (target) {
      target.style.display = 'flex';
      target.style.flexDirection = 'column';
      target.style.height = '100%';
      target.classList.add('active');
    }
    document.querySelectorAll('[data-view]').forEach(n => {
      n.classList.toggle('active', n.getAttribute('data-view') === id);
    });
  }, { id: viewId, t: theme });

  await page.waitForTimeout(400);

  const screenshotPath = path.join(SCREENSHOTS_DIR, `${theme}_${viewName.toLowerCase()}.png`);
  await page.screenshot({ path: screenshotPath });

  // Deep DOM analysis for theme issues
  const issues = await page.evaluate(({ id, t }) => {
    const problems = [];
    const view = document.getElementById(id);
    if (!view) { problems.push('VIEW ELEMENT NOT FOUND'); return problems; }

    const cs = getComputedStyle(document.documentElement);
    const isLight = t === 'light';

    // Check body background
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    // Parse the RGB values
    const rgbMatch = bodyBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (rgbMatch) {
      const [, r, g, b] = rgbMatch.map(Number);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (isLight && luminance < 0.5) {
        problems.push(`Body background is DARK in light mode: ${bodyBg} (luminance: ${luminance.toFixed(2)})`);
      }
      if (!isLight && luminance > 0.7) {
        problems.push(`Body background is LIGHT in dark mode: ${bodyBg} (luminance: ${luminance.toFixed(2)})`);
      }
    }

    // Walk elements in view for hardcoded inline styles
    const allEls = view.querySelectorAll('*');
    const hardcodedBgEls = [];
    const hardcodedColorEls = [];

    allEls.forEach(el => {
      const inlineBg = el.style.backgroundColor;
      const inlineColor = el.style.color;

      if (inlineBg && inlineBg !== '' &&
          inlineBg !== 'transparent' &&
          !inlineBg.includes('rgba(0, 0, 0, 0)')) {
        hardcodedBgEls.push(`${el.tagName}.${String(el.className).trim().split(' ')[0]}: ${inlineBg}`);
      }
    });

    if (hardcodedBgEls.length > 0) {
      problems.push(`${hardcodedBgEls.length} elements with inline background-color (may not respond to theme)`);
      hardcodedBgEls.slice(0, 5).forEach(s => problems.push(`  → ${s}`));
    }

    // Check if the view itself is visible and has content
    const rect = view.getBoundingClientRect();
    if (rect.height < 50) {
      problems.push(`View appears collapsed (height: ${rect.height}px)`);
    }

    // Check for elements that look broken: white text on white bg in light, black on black in dark
    const textEls = view.querySelectorAll('p, h1, h2, h3, h4, span, td, th, label, .nav-label, .stat-value, .view-title');
    let invisibleText = 0;
    textEls.forEach(el => {
      const cs = getComputedStyle(el);
      const bgMatch = cs.backgroundColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      const fgMatch = cs.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (bgMatch && fgMatch) {
        const bgL = (0.299*bgMatch[1] + 0.587*bgMatch[2] + 0.114*bgMatch[3]) / 255;
        const fgL = (0.299*fgMatch[1] + 0.587*fgMatch[2] + 0.114*fgMatch[3]) / 255;
        const contrast = Math.abs(bgL - fgL);
        // If bg and text are very similar luminance (low contrast)
        if (contrast < 0.08 && el.textContent.trim().length > 0) {
          invisibleText++;
        }
      }
    });
    if (invisibleText > 0) {
      problems.push(`${invisibleText} text elements with very low contrast (potential invisible text)`);
    }

    return problems;
  }, { id: viewId, t: theme });

  return { view: viewName, theme, issues, screenshot: screenshotPath };
}

async function main() {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

  console.log('🚀 Starting HTTP server...');
  const server = await startServer();
  console.log(`   Serving frontend at http://127.0.0.1:${PORT}`);

  console.log('🦊 Launching Firefox (headless)...');
  const browser = await firefox.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForLoadState('networkidle');

  // Bypass login: hide #screen-login, show #app-shell
  await page.evaluate(() => {
    const login = document.getElementById('screen-login');
    const shell = document.getElementById('app-shell');
    if (login) { login.style.display = 'none'; login.classList.remove('active'); }
    if (shell) { shell.style.display = 'flex'; shell.classList.remove('hidden'); }
  });

  await page.waitForTimeout(500);

  // Take a baseline screenshot to see what's visible
  await page.screenshot({ path: path.join(SCREENSHOTS_DIR, '_baseline.png') });

  const results = [];

  for (const theme of ['dark', 'light']) {
    console.log(`\n📋 Auditing ${theme.toUpperCase()} mode`);
    for (const view of VIEWS) {
      process.stdout.write(`   ${view.name.padEnd(12)}`);
      try {
        const result = await auditView(page, view.id, view.name, theme);
        results.push(result);
        if (result.issues.length === 0) {
          console.log('✓');
        } else {
          console.log(`⚠  ${result.issues.length} issue(s)`);
          result.issues.forEach(i => console.log(`      ${i}`));
        }
      } catch (e) {
        console.log(`✗ ERROR: ${e.message}`);
        results.push({ view: view.name, theme, issues: [`Script error: ${e.message}`] });
      }
    }
  }

  await browser.close();
  server.close();

  const allIssues = results.filter(r => r.issues.length > 0);
  console.log(`\n${'='.repeat(50)}`);
  console.log(`AUDIT COMPLETE — Screenshots saved to: ${SCREENSHOTS_DIR}`);
  console.log(`${allIssues.length === 0 ? '✓ All clean!' : `⚠ ${allIssues.length} view/theme combos have issues`}`);

  // Output JSON summary for programmatic use
  fs.writeFileSync(
    path.join(__dirname, 'audit-results.json'),
    JSON.stringify(results, null, 2)
  );
  console.log('Results saved to audit-results.json');
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
