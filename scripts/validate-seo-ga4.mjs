// Real Chrome validation. Google tag runs; collection endpoints are intercepted
// after request creation to avoid polluting the production GA4 property.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'tools/screenshots/package.json'));
const { chromium } = require('playwright');
const base = (process.env.QA_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const local = ['localhost', '127.0.0.1'].includes(new URL(base).hostname);
const output = path.resolve(root, process.env.QA_OUTPUT || 'validation');
fs.mkdirSync(output, { recursive: true });
const onlyHttp = process.argv.includes('--http-only');
const result = onlyHttp && fs.existsSync(path.join(output, 'browser-results.json'))
  ? JSON.parse(fs.readFileSync(path.join(output, 'browser-results.json'), 'utf8'))
  : { date: new Date().toISOString(), base, browser: '', checks: [], http: [], viewports: [], errors: [], requests: [], events: [] };
assert.equal(result.base, base, 'HTTP-only results must belong to the same site');
result.http ||= [];
if (onlyHttp) result.checks = result.checks.filter(c => !c.name.startsWith('HTTP'));
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
result.browser = browser.version();
const google = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com|doubleclick\.net/;
const expected = ['whatsapp_click', 'contact_form_submit', 'project_view', 'view_all_projects', 'service_click', 'language_change', 'testimonial_play'];
const check = async (name, fn) => {
  if (onlyHttp && !name.startsWith('HTTP')) return;
  try { await fn(); result.checks.push({ name, passed: true }); console.log('PASS', name); }
  catch (error) { result.checks.push({ name, passed: false, error: String(error) }); console.log('FAIL', name, String(error)); }
};
async function context(options = {}) {
  const ctx = await browser.newContext(options);
  await ctx.route(/^https:\/\/www\.googletagmanager\.com\/(?!gtag\/js\?id=G-BYGBPJVXG8$)/, async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname !== '/a' || req.method() !== 'GET' || url.searchParams.has('en') ||
        /private|wa\.me/i.test(decodeURIComponent(url.search)) || (await req.allHeaders()).referer) {
      result.errors.push('Unexpected Google Tag request');
    }
    await route.fulfill({ status: 204 });
  });
  await ctx.route(/https:\/\/[^/]*(?:google-analytics\.com|analytics\.google\.com|doubleclick\.net)\//, async route => {
    result.requests.push({ url: route.request().url(), body: route.request().postData(), intercepted: true });
    await route.fulfill({ status: 204 });
  });
  return ctx;
}
async function inspectHttp(route, options = {}) {
  const response = await fetch(base + route, { signal: AbortSignal.timeout(30000), ...options });
  result.http.push({ path: route, method: options.method || 'GET', status: response.status, finalUrl: response.url, location: response.headers.get('location') });
  return response;
}
try {
  await check('HTTP routes, canonical redirects, robots and sitemap', async () => {
    for (const route of ['/', '/ar', '/en', '/robots.txt', '/sitemap.xml', '/css/bundle.min.css']) {
      const response = await inspectHttp(route);
      assert.equal(response.status, 200, route);
    }
    for (const route of ['/missing-seo-063', '/ar/missing', '/en/missing', '/missing.html', '/js/missing.js', '/404', '/404.html', '/package.json', '/server.js']) {
      for (const method of ['GET', 'HEAD']) {
        const response = await inspectHttp(route, { method, redirect: 'manual' });
        assert.equal(response.status, 404, `${method} ${route}`);
        if (method === 'GET') assert.match(await response.text(), /noindex, follow/);
      }
    }
    for (const [from, to] of [['/index.html', '/'], ['/ar/', '/ar'], ['/en/index.html', '/en'], ['/ar.html', '/ar']]) {
      const response = await inspectHttp(from + '?qa=1', { redirect: 'manual' });
      assert.equal(response.status, 308, from);
      assert.equal(new URL(response.headers.get('location'), base).href, base + to + '?qa=1');
    }
    for (const host of local ? ['stackovr.com', 'stackovr.vercel.app'] : []) {
      // Node's fetch overrides Host; use the HTTP client to test virtual hosts.
      const response = await new Promise((resolve, reject) => {
        http.get(base + '/ar?qa=1', { headers: { host } }, res => { res.resume(); resolve(res); }).on('error', reject);
      });
      assert.equal(response.statusCode, 308, host);
      assert.equal(response.headers.location, 'https://www.stackovr.com/ar?qa=1');
    }
    const sitemap = await (await inspectHttp('/sitemap.xml')).text();
    assert.equal([...sitemap.matchAll(/<loc>/g)].length, 3);
    assert.match(await (await inspectHttp('/robots.txt')).text(), /Sitemap: https:\/\/www.stackovr.com\/sitemap.xml/);
  });

  await check('SEO metadata, deployed JSON-LD and founder integrity', async () => {
    for (const [route, file, lang] of [['/', 'index.html', 'fr-MA'], ['/ar', 'ar/index.html', 'ar-MA'], ['/en', 'en/index.html', 'en']]) {
      const html = await (await inspectHttp(route)).text();
      assert.ok(html.includes(`<link rel="canonical" href="https://www.stackovr.com${route}">`));
      for (const [code, suffix] of [['fr-MA', '/'], ['ar-MA', '/ar'], ['en', '/en'], ['x-default', '/']]) {
        assert.ok(html.includes(`<link rel="alternate" hreflang="${code}" href="https://www.stackovr.com${suffix}">`));
      }
      const extract = text => JSON.parse(text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      const ld = extract(html);
      assert.deepEqual(ld, extract(fs.readFileSync(path.join(root, file), 'utf8')), 'Deployed schema differs from locally validated schema');
      assert.equal(ld['@graph'].find(n => n['@type'] === 'ItemList').numberOfItems, 24);
      assert.equal(ld['@graph'].find(n => n['@type'] === 'WebPage').inLanguage, lang);
    }
    const response = await inspectHttp('/assets/images/founder.png');
    assert.equal(response.status, 200);
    const digest = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
    assert.equal(digest, '1eefbc67234dfdcbc0b4a7c8c4e7df322162ed5afca5528dc48ce004a7a8f09d');
    result.founderSha256 = digest;
  });

  for (const lang of ['fr', 'ar', 'en']) {
    for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440, 1920]) {
      await check(`Browser ${lang} ${width}px`, async () => {
        const ctx = await context({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        const page = await ctx.newPage();
        const errors = [];
        const analytics = [];
        page.on('pageerror', e => errors.push(String(e)));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('request', r => { if (google.test(r.url())) analytics.push(r.url()); });
        try {
          const response = await page.goto(base + (lang === 'fr' ? '/' : '/' + lang), { waitUntil: 'networkidle' });
          assert.equal(response.status(), 200);
          assert.equal(await page.locator('html').getAttribute('lang'), lang);
          assert.equal(await page.locator('html').getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
          assert.equal(await page.locator('.project-card').count(), 24);
          assert.equal(await page.locator('.cf-slide').count(), 24);
          assert.ok(await page.locator('#consent-banner').isVisible());
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow');
          if (width === 390 || width === 1440) await page.screenshot({ path: path.join(output, `${lang}-${width}-consent.png`) });
          await page.locator('[data-consent-reject]').click();
          if (width < 1101) {
            await page.locator('.menu-button').click();
            assert.equal(await page.locator('.menu-button').getAttribute('aria-expanded'), 'true');
            await page.keyboard.press('Escape');
            assert.equal(await page.locator('.menu-button').getAttribute('aria-expanded'), 'false');
          }
          await page.locator('#portfolio').scrollIntoViewIfNeeded();
          const before = await page.locator('#cf-counter').textContent();
          await page.locator('.cf-next').click();
          assert.notEqual(await page.locator('#cf-counter').textContent(), before);
          await page.locator('#portfolio-toggle').click();
          assert.equal(await page.locator('#portfolio-toggle').getAttribute('aria-expanded'), 'true');
          for (const button of await page.locator('.filter-button').all()) {
            await button.click();
            assert.ok(await page.locator('.project-card:visible').count() > 0);
          }
          await page.locator('.filter-button[data-filter="all"]').click();
          assert.equal(await page.locator('.project-card:visible').count(), 24);
          for (const img of await page.locator('.project-card img').all()) {
            await img.scrollIntoViewIfNeeded();
            assert.ok(await img.evaluate(async el => { await el.decode(); return el.naturalWidth > 0; }));
          }
          await page.locator('.faq-item button').first().click();
          assert.equal(await page.locator('.faq-item button').first().getAttribute('aria-expanded'), 'true');
          await page.locator('#quote-form button[type="submit"]').click();
          assert.equal(await page.locator('#name').getAttribute('aria-invalid'), 'true');
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'expanded overflow');
          assert.deepEqual(analytics, [], 'GA request before consent or after refusal');
          assert.deepEqual((await ctx.cookies()).filter(c => /^_ga|^_gid/.test(c.name)), []);
          if (width === 390 || width === 1440) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.screenshot({ path: path.join(output, `${lang}-${width}-full.png`), fullPage: true });
          }
          assert.deepEqual(errors, [], 'JavaScript/console errors');
          result.viewports.push({ lang, width, overflow: false, projects: 24, analyticsRequests: 0, errors });
        } finally { await ctx.close(); }
      });
    }
  }

  await check('Seven events through real UI and real Google tag; no PII', async () => {
    const ctx = await context({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const requests = [];
    const start = result.requests.length;
    page.on('request', r => { if (google.test(r.url())) requests.push(r.url()); });
    page.on('pageerror', e => result.errors.push(String(e)));
    try {
      await page.goto(base + '/?email=private@example.com#private', { waitUntil: 'networkidle' });
      assert.deepEqual(requests, []);
      await page.locator('[data-consent-accept]').click();
      await page.waitForFunction(() => document.querySelector('#stackova-analytics')?.contentWindow.google_tag_manager?.['G-BYGBPJVXG8'], { timeout: 30000 });
      // Prevent external navigation only: site click handlers and GA run normally.
      await page.evaluate(() => {
        window.__opened = [];
        window.open = (...args) => { window.__opened.push(args); return null; };
        document.querySelectorAll('a[target="_blank"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));
      });
      await page.locator('.whatsapp-link').first().click();
      await page.locator('[data-service]').first().click();
      await page.locator('#portfolio-toggle').click();
      await page.locator('.project-link:visible').first().click();
      await page.locator('#quote-form button[type="submit"]').click();
      assert.equal(await page.evaluate(() => window.__opened.length), 0);
      await page.locator('#name').fill('QA Private Name');
      await page.locator('#contact-detail').fill('private@example.com');
      await page.locator('#project-type').selectOption('ecommerce');
      await page.locator('#message').fill('QA private message');
      await page.locator('#quote-form button[type="submit"]').click();
      const opened = await page.evaluate(() => window.__opened);
      assert.equal(opened.length, 1);
      assert.match(opened[0][0], /^https:\/\/wa.me\/212708978645\?text=/);
      await page.locator('.testimonial-play-btn').first().click();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('audio')).some(a => !a.paused && a.currentTime > 0));
      await page.evaluate(() => document.querySelectorAll('audio').forEach(a => a.pause()));
      await page.waitForTimeout(6500);
      await page.locator('[data-lang="en"]').first().click();
      await page.waitForURL(base + '/en');
      await page.waitForFunction(() => document.querySelector('#stackova-analytics')?.contentWindow.google_tag_manager?.['G-BYGBPJVXG8']);
      await page.waitForTimeout(6500);
      assert.equal(requests.filter(url => url.includes('/gtag/js?')).length, 2);
      const events = result.requests.slice(start).flatMap(r => {
        const query = new URL(r.url).searchParams;
        return (r.body || '').split('\n').map(line => {
          const params = new URLSearchParams(line);
          const get = key => params.get(key) ?? query.get(key);
          assert.ok([base + '/', base + '/en'].includes(get('dl')));
          assert.ok(!get('dr'));
          return { name: get('en'), page: get('dl') };
        });
      });
      result.events = events;
      for (const page of [base + '/', base + '/en']) {
        assert.equal(events.filter(e => e.name === 'page_view' && e.page === page).length, 1, page);
      }
      for (const event of expected) {
        assert.equal(events.filter(e => e.name === event).length, 1, 'Real collect count: ' + event);
      }
      assert.ok(!/private(?:%40|@)example|QA(?:%20|\+)private|wa\.me/i.test(JSON.stringify(result.requests)));
      assert.ok((await ctx.cookies()).some(c => c.name === '_ga'));
      const count = requests.length;
      await page.locator('[data-consent-open]').click();
      await Promise.all([page.waitForEvent('load'), page.locator('[data-consent-reject-all]').click()]);
      await page.waitForTimeout(2500);
      await page.evaluate(() => window.STACKOVA_ANALYTICS.track('whatsapp_click', { placement: 'footer' }));
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1500);
      assert.equal(requests.length, count, 'Google request after withdrawal');
      assert.deepEqual((await ctx.cookies()).filter(c => /^_ga|^_gid/.test(c.name)), []);
      assert.equal(await page.locator('#stackova-analytics').count(), 0);
    } finally { await ctx.close(); }
  });

  await check('Withdrawal synchronizes other tabs and removes stale cookies', async () => {
    const ctx = await context();
    const one = await ctx.newPage();
    const two = await ctx.newPage();
    try {
      await one.goto(base);
      await one.locator('[data-consent-accept]').click();
      await two.goto(base + '/ar');
      await two.waitForFunction(() => document.querySelector('#stackova-analytics')?.contentWindow.google_tag_manager?.['G-BYGBPJVXG8']);
      await one.locator('[data-consent-open]').click();
      await Promise.all([one.waitForEvent('load'), two.waitForEvent('load'), one.locator('[data-consent-reject-all]').click()]);
      assert.equal(await two.evaluate(() => window.STACKOVA_ANALYTICS.getConsent()), 'denied');
      assert.equal(await two.locator('#stackova-analytics').count(), 0);
      await ctx.addCookies([{ name: '_ga', value: 'stale', url: base }]);
      await two.reload();
      assert.deepEqual((await ctx.cookies()).filter(c => /^_ga|^_gid/.test(c.name)), []);
    } finally { await ctx.close(); }
  });

  await check('Blocked localStorage still permits refusal and consent dialog traps focus', async () => {
    const ctx = await context();
    await ctx.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError'); };
    });
    const page = await ctx.newPage();
    try {
      await page.goto(base);
      await page.locator('[data-consent-manage]').click();
      await page.keyboard.press('Shift+Tab');
      assert.ok(await page.locator('[data-consent-accept-all]').evaluate(el => el === document.activeElement));
      await page.locator('[data-consent-reject-all]').click();
      assert.equal(await page.evaluate(() => window.STACKOVA_ANALYTICS.getConsent()), 'denied');
      assert.equal(await page.locator('#stackova-analytics').count(), 0);
    } finally { await ctx.close(); }
  });
} finally {
  result.passed = result.checks.every(c => c.passed) && result.errors.length === 0;
  if (!onlyHttp) result.requests = result.requests.map(r => ({
    endpoint: new URL(r.url).origin + new URL(r.url).pathname,
    intercepted: r.intercepted,
    bodyBytes: Buffer.byteLength(r.body || '')
  }));
  fs.writeFileSync(path.join(output, 'browser-results.json'), JSON.stringify(result, null, 2));
  await browser.close();
  console.log(JSON.stringify({ passed: result.passed, checks: result.checks.length, viewports: result.viewports.length, failed: result.checks.filter(c => !c.passed) }, null, 2));
  if (!result.passed) process.exitCode = 1;
}
