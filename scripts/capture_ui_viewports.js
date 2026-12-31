import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('audit/screenshots');

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, name: 'desktop-1440x900' },
  laptop: { width: 1280, height: 800, name: 'laptop-1280x800' },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, name: 'mobile-390x844' },
};

const ROUTES = [
  { path: '/', name: 'landing' },
  { path: '/cmce', name: 'cmce-dashboard' },
  { path: '/cmce/pc', name: 'pc-workspace' },
  { path: '/cmce/cosa', name: 'cosa-workspace' },
  { path: '/cmce/practice', name: 'practice-setup' },
  { path: '/cmce/topics', name: 'topic-explorer' },
  { path: '/cmce/exam', name: 'mock-exam' },
  { path: '/cmce/question-bank', name: 'question-bank' },
  { path: '/cmce/analytics', name: 'analytics' },
  { path: '/settings', name: 'settings' },
];

async function capture() {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
    headless: true,
  });

  const page = await browser.newPage();

  // Initial navigation to origin to establish local storage domain
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle0' });

  const themes = ['dark', 'light'];
  const results = [];

  for (const theme of themes) {
    // Set theme in localStorage
    await page.evaluate((th) => {
      try {
        const stored = JSON.parse(localStorage.getItem('nexus_user_preferences') || '{}');
        stored.theme = th;
        localStorage.setItem('nexus_user_preferences', JSON.stringify(stored));
        localStorage.setItem('nexus_preferences', JSON.stringify(stored));
      } catch (e) {
        console.error(e);
      }
    }, theme);

    for (const [vpKey, vp] of Object.entries(VIEWPORTS)) {
      await page.setViewport(vp);

      for (const route of ROUTES) {
        const url = `http://localhost:5173${route.path}`;
        try {
          await page.goto(url, { waitUntil: 'networkidle0', timeout: 15000 });

          // Double check document class matches theme
          await page.evaluate((th) => {
            if (th === 'dark') {
              document.documentElement.classList.add('dark');
              document.documentElement.classList.remove('light');
            } else {
              document.documentElement.classList.remove('dark');
              document.documentElement.classList.add('light');
            }
          }, theme);

          // Short settle time for transitions/renders & IDB reactivity
          await new Promise((r) => setTimeout(r, 600));

          const filename = `${theme}_${vp.name}_${route.name}.png`;
          const filePath = path.join(SCREENSHOT_DIR, filename);

          await page.screenshot({ path: filePath, fullPage: false });

          // Audit layout and overflow
          const audit = await page.evaluate(() => {
            const docWidth = document.documentElement.offsetWidth;
            const scrollWidth = document.documentElement.scrollWidth;
            const hasHorizontalScroll = scrollWidth > docWidth;
            return {
              title: document.title,
              docWidth,
              scrollWidth,
              hasHorizontalScroll,
            };
          });

          results.push({
            theme,
            viewport: vpKey,
            route: route.path,
            filename,
            hasHorizontalScroll: audit.hasHorizontalScroll,
          });

          console.log(`[PASS] ${theme.toUpperCase()} | ${vpKey} | ${route.path} -> ${filename} (scrollOverflow: ${audit.hasHorizontalScroll})`);
        } catch (err) {
          console.error(`[FAIL] ${theme} | ${vpKey} | ${route.path}:`, err.message);
        }
      }
    }
  }

  await browser.close();

  const reportPath = path.resolve('audit/screenshots/capture_summary.json');
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`Captured ${results.length} screenshots. Summary written to ${reportPath}`);
}

capture().catch((err) => {
  console.error('Fatal error in capture script:', err);
  process.exit(1);
});
