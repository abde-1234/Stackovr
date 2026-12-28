// Real Google tag, with collection intercepted. Use QA_HEADED=1 for native scrollbars.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
const root = path.resolve(import.meta.dirname, '..');
const { chromium } = createRequire(path.join(root, 'tools/screenshots/package.json'))('playwright');
const base = new URL(process.env.QA_URL || 'http://127.0.0.1:3000').origin;
const output = path.resolve(root, process.env.QA_OUTPUT || 'validation');
const headed = process.env.QA_HEADED === '1';
const control = process.argv.includes('--control');
const original = new Map();
if (control) {
  assert.equal(base, 'http://127.0.0.1:3000');
  for (const file of ['js/analytics.js','js/analytics-frame.html']) {
    original.set('/' + file, execFileSync('git', ['show', '5cdf012:' + file], { cwd: root }));
  }
}
const browser = await chromium.launch({ channel: 'chrome', headless: !headed });
const results = { base, browser: browser.version(), date: new Date().toISOString(), headed, control, cases: [] };
const routes = { fr: '/', ar: '/ar', en: '/en' };
async function run(lang, next, width, dpr) {
  const context = await browser.newContext({ storageState: process.env.QA_STORAGE_STATE,
    serviceWorkers: 'block', reducedMotion: 'reduce',
    ...(headed ? { viewport: null } : { viewport: { width, height: 840 }, deviceScaleFactor: dpr }) });
  const hits = [];
  const row = { lang, next, hits, steps: [] };
  results.cases.push(row);
  try {
    await context.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === base && original.has(url.pathname))
        return route.fulfill({ body: original.get(url.pathname), contentType: url.pathname.endsWith('.js') ? 'application/javascript' : 'text/html' });
      if (url.origin === base || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com')
        return route.continue();
      if (url.href === 'https://www.googletagmanager.com/gtag/js?id=G-BYGBPJVXG8' &&
          req.method() === 'GET' && !req.headers().referer) return route.continue();
      if (url.pathname === '/g/collect') {
        for (const line of (req.postData() || '').split(/\r?\n/)) {
          const fields = new URLSearchParams(line);
          const get = key => fields.get(key) ?? url.searchParams.get(key);
          hits.push({ event: get('en'), percent: get('epn.percent_scrolled') || get('ep.percent_scrolled'),
            valid: get('tid') === 'G-BYGBPJVXG8' && Object.values(routes).some(r => get('dl') === base + r)
              && !get('dr') && !req.headers().referer && get('gcs') === 'G101' && get('npa') === '1' });
        }
      }
      return route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    page.on('requestfailed', req => {
      if (req.url().startsWith('https://www.googletagmanager.com/gtag/')) row.loaderFailure = req.failure().errorText;
    });
    const snapshot = async (name, views, scrolls, wait = 5500) => {
      if (name === 'accept twice' || name === 'language') {
        await page.waitForFunction(() => document.querySelector('#stackova-analytics')?.contentWindow.google_tag_manager, null, { timeout: 45000 });
      }
      await page.waitForTimeout(wait);
      const state = await page.evaluate(() => {
        const el = document.scrollingElement;
        const frame = document.querySelector('#stackova-analytics')?.contentWindow;
        return { width: innerWidth, dpr: devicePixelRatio, y: scrollY,
          depth: (el.scrollTop + el.clientHeight) / el.scrollHeight,
          frame: frame && [frame.innerWidth, frame.innerHeight, frame.document.documentElement.clientHeight,
            frame.document.documentElement.scrollHeight, frame.document.body.offsetHeight, frame.scrollY] };
      });
      const counts = ['page_view', 'scroll'].map(event => hits.filter(h => h.event === event).length);
      row.steps.push({ name, ...state, counts });
      assert.ok(hits.every(h => h.valid && (h.event !== 'scroll' || h.percent === '90')));
      assert.equal(counts[0], views);
      if (!control) assert.equal(counts[1], scrolls);
      return state;
    };
    await page.goto(base + routes[lang]);
    await page.waitForTimeout(1200);
    await page.locator('[data-consent-accept]').evaluate(button => button.click());
    await page.evaluate(() => window.STACKOVA_ANALYTICS.grantConsent());
    await snapshot('accept twice', 1, 0, 9000);
    await Promise.all([page.waitForURL(base + routes[next]),
      page.locator('[data-lang="' + next + '"]').first().evaluate(a => a.click())]);
    await snapshot('language', 2, 0, 9000);
    await page.mouse.move(100, 300);
    // Native Chrome can scale wheel deltas by the Windows display scale.
    for (let i = 0; i < 5; i++) {
      const remaining = await page.evaluate(() => Math.floor(document.scrollingElement.scrollHeight * .85 - innerHeight - scrollY));
      if (remaining < 10) break;
      await page.mouse.wheel(0, remaining);
      await page.waitForTimeout(450);
    }
    const mid = await snapshot('below threshold', 2, 0);
    assert.ok(mid.depth < .9 && mid.depth > .8);
    await page.keyboard.press('End');
    assert.ok((await snapshot('end', 2, 1)).depth >= .9);
    await page.keyboard.press('Home');
    await page.waitForTimeout(600);
    await page.mouse.wheel(0, await page.evaluate(() => document.scrollingElement.scrollHeight * 3));
    assert.ok((await snapshot('repeat', 2, 1)).depth >= .9);
    await Promise.all([page.waitForEvent('load'), page.evaluate(() => window.STACKOVA_ANALYTICS.denyConsent())]);
    await page.keyboard.press('Home');
    await page.waitForTimeout(500);
    await page.keyboard.press('End');
    assert.equal((await snapshot('withdrawn', 2, 1)).frame, undefined);
  } catch (e) {
    row.error = e.message.split('\n').slice(0,6).join(' ').slice(0,220);
    process.exitCode = 1;
  } finally {
    await context.close();
    console.log(lang, row.steps.map(s => s.counts.join('/')).join(' '), row.error || '');
  }
}
try {
  const cases = [['fr','ar',390,3],['ar','en',768,1.5],['en','fr',1440,1]];
  if (headed) await run(...cases[0]);
  else await Promise.all(cases.map(args => run(...args)));
} finally {
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, headed ? 'scroll-native.json' : 'scroll.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
