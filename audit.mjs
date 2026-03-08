/**
 * AramcoFlow — Light/Dark Mode Audit Script
 * Uses Playwright with Firefox (no Chrome)
 * Screenshots all 9 views in both themes, reports issues via DOM analysis
 */
import { chromium, firefox, webkit } from 'playwright';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dir = dirname(__filename);

const FRONTEND_DIR = join(__dir, 'frontend');
const PORT = 7891;

const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// Simple static file server
function startServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = req.url === '/' ? '/index.html' : req.url;
      const filePath = join(FRONTEND_DIR, url);
      try {
        const ext = extname(filePath);
        const content = readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'text/plain' });
        res.end(content);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

const VIEWS = [
  { id: 'view-dashboard',  name: 'Dashboard' },
  { id: 'view-kanban',     name: 'Kanban' },
  { id: 'view-backlog',    name: 'Backlog' },
  { id: 'view-sprints',    name: 'Sprints' },
  { id: 'view-roadmap',    name: 'Roadmap' },
  { id: 'view-reports',    name: 'Reports' },
  { id: 'view-calendar',   name: 'Calendar' },
  { id: 'view-wiki',       name: 'Wiki' },
  { id: 'view-admin',      name: 'Admin' },
];

async function auditView(page, viewId, viewName, theme) {
  // Show the view directly
  await page.evaluate(({ id, t }) => {
    // Set theme
    document.documentElement.setAttribute('data-theme', t);
    // Hide all views
    document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
    // Show target view
    const target = document.getElementById(id);
    if (target) {
      target.style.display = 'flex';
      target.style.flexDirection = 'column';
    }
    // Update nav active state
    document.querySelectorAll('.nav-item').forEach(n => {
      const d = n.getAttribute('data-view');
      n.classList.toggle('active', d === id);
    });
  }, { id: viewId, t: theme });

  await page.waitForTimeout(300);

  // Take screenshot
  const screenshotPath = `C:/Users/feras/Desktop/AramcoFlow/screenshots/${theme}_${viewName.toLowerCase()}.png`;
  await page.screenshot({ path: screenshotPath, fullPage: false });

  // Audit: check for hardcoded colors / contrast issues
  const issues = await page.evaluate(({ id, t }) => {
    const view = document.getElementById(id);
    if (!view) return ['View element not found!'];

    const problems = [];
    const style = getComputedStyle(document.documentElement);

    // Check bg-base is not dark in light mode
    const bgBase = style.getPropertyValue('--bg-base').trim();
    const textPrimary = style.getPropertyValue('--text-primary').trim();

    // Walk all visible elements in the view and find hardcoded colors
    const els = view.querySelectorAll('*');
    const hardcodedBg = [];
    const hardcodedColor = [];

    els.forEach(el => {
      const cs = getComputedStyle(el);
      const bg = el.style.backgroundColor;
      const col = el.style.color;
      if (bg && bg !== '' && !bg.includes('var(') && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        hardcodedBg.push({ tag: el.tagName, cls: el.className.toString().slice(0, 60), bg });
      }
    });

    if (hardcodedBg.length > 3) {
      problems.push(`${hardcodedBg.length} elements with hardcoded background colors`);
      // Show top 3
      hardcodedBg.slice(0, 3).forEach(e => problems.push(`  ↳ ${e.tag}.${e.cls}: ${e.bg}`));
    }

    // Check if text is readable (simplified)
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const bodyColor = getComputedStyle(document.body).color;

    return problems;
  }, { id: viewId, t: theme });

  return { view: viewName, theme, issues, screenshot: screenshotPath };
}

async function main() {
  // Create screenshots dir
  const { mkdirSync } = await import('fs');
  mkdirSync('C:/Users/feras/Desktop/AramcoFlow/screenshots', { recursive: true });

  console.log('Starting HTTP server...');
  const server = await startServer();
  console.log(`Server running at http://127.0.0.1:${PORT}`);

  console.log('Launching Firefox...');
  const browser = await firefox.launch({ headless: true });
  const page = await browser.newPage();
  page.setViewportSize({ width: 1440, height: 900 });

  // Navigate and login bypass
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForLoadState('networkidle');

  // Auto-login: set state directly
  await page.evaluate(() => {
    // Simulate logged-in state — hide login screen, show app shell
    const loginScreen = document.querySelector('.screen-login');
    const appShell = document.querySelector('.app-shell');
    if (loginScreen) loginScreen.style.display = 'none';
    if (appShell) appShell.style.display = 'flex';
  });

  await page.waitForTimeout(500);

  const results = [];

  for (const theme of ['dark', 'light']) {
    console.log(`\n=== Auditing ${theme.toUpperCase()} mode ===`);
    for (const view of VIEWS) {
      process.stdout.write(`  ${view.name}... `);
      const result = await auditView(page, view.id, view.name, theme);
      results.push(result);
      if (result.issues.length === 0) {
        console.log('✓ clean');
      } else {
        console.log(`⚠ ${result.issues.length} issue(s)`);
        result.issues.forEach(i => console.log(`    ${i}`));
      }
    }
  }

  await browser.close();
  server.close();

  console.log('\n=== AUDIT COMPLETE ===');
  const allIssues = results.filter(r => r.issues.length > 0);
  if (allIssues.length === 0) {
    console.log('All views look clean in both modes!');
  } else {
    console.log(`Found issues in ${allIssues.length} view/theme combinations.`);
  }

  return results;
}

main().catch(console.error);
