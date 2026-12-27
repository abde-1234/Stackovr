// Run against a real site and the live Google tag. Never forward collection traffic.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..');
const { chromium } = createRequire(path.join(root, 'tools/screenshots/package.json'))('playwright');
const base = new URL(process.env.QA_URL || 'http://127.0.0.1:3000').origin;
const output = path.resolve(root, process.env.QA_OUTPUT || 'validation');
fs.mkdirSync(output, { recursive: true });
const storageState = process.env.QA_STORAGE_STATE;
const id = 'G-BYGBPJVXG8';
const events = ['whatsapp_click', 'contact_form_submit', 'project_view', 'view_all_projects',
  'service_click', 'language_change', 'testimonial_play'];
const routes = { fr: '/', ar: '/ar', en: '/en' };
const query = '?email=qa%2540example.com&name=QA_TEST_PERSON&phone=0000000000&message=QA_TEST_MESSAGE&q=QA_SEARCH&utm_source=QA_SOURCE&link=https%253A%252F%252Fwa.me%252F0000000000';
const sensitive = /QA_(TEST|SEARCH|SOURCE|REF|FRAGMENT)|qa@example|wa\.me|whatsapp\.com|212708978645|0000000000|(?:name|message|email|phone)=|\(redacted\)/i;
const google = /(^|\.)(google-analytics\.com|googletagmanager\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com|google\.[a-z.]+)$/;
const decode = raw => {
  let value = raw;
  for (let i = 0; i < 5; i++) {
    const next = value.replace(/(?:%[\da-f]{2})+/gi, s => {
      try { return decodeURIComponent(s); } catch { return s; }
    });
    if (next === value) break;
    value = next;
  }
  return value;
};
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = { base, date: new Date().toISOString(), browser: browser.version(), cases: [] };
async function audit(lang, next) {
  const ctx = await browser.newContext({ storageState, serviceWorkers: 'block',
    viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const row = { lang, phases: [], requests: [], errors: [] };
  report.cases.push(row);
  let phase = 'pending';
  const pending = [];
  const capture = async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (!google.test(url.hostname)) return route.continue();
    const item = { phase, method: req.method(), host: url.hostname, path: url.pathname, hits: [] };
    row.requests.push(item);
    const headers = await req.allHeaders();
    const body = req.postData() || '';
    item.headerKeys = Object.keys(headers);
    item.referrer = headers.referer ? 'present' : 'absent';
    item.queryKeys = [...url.searchParams.keys()];
    item.bodyBytes = Buffer.byteLength(body);
    item.sensitive = sensitive.test(decode([url.href, body, JSON.stringify(headers)].join('\n')));
    if (item.sensitive || headers.referer) row.errors.push(phase + ' sensitive marker or Referer');
    if (url.href === 'https://www.googletagmanager.com/gtag/js?id=' + id &&
        req.method() === 'GET' && !body && !headers.referer && !item.sensitive) {
      item.loader = true;
      return route.continue();
    }
    item.intercepted = true;
    // Tag telemetry is still inspected and counted, including in zero-request phases.
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/a' &&
        req.method() === 'GET' && !body &&
        !item.queryKeys.some(k => /^(en|dl|dr|dt|em|uid|ep\..*)$/.test(k))) {
      item.telemetry = true;
      return route.fulfill({ status: 204 });
    }
    if (!url.hostname.endsWith('.google-analytics.com') || url.pathname !== '/g/collect') {
      row.errors.push(phase + ' unexpected destination ' + url.hostname);
    }
    for (const line of body.split(/\r?\n/)) {
      const fields = new URLSearchParams(line);
      const get = key => fields.get(key) ?? url.searchParams.get(key);
      const all = [...url.searchParams, ...fields];
      const hit = { event: get('en'), sequence: get('_s'), tid: get('tid'), gcs: get('gcs'),
        npa: get('npa'), bodyKeys: [...fields.keys()], referrer: Boolean(get('dr')) };
      const location = get('dl');
      hit.page = Object.values(routes).find(route => location === base + route) || 'invalid';
      if (hit.tid !== id || !hit.event || hit.gcs !== 'G101' || hit.npa !== '1' ||
          hit.page === 'invalid' || hit.referrer || all.some(([key, value]) =>
            /^(?:em|uid|user_data|up\.|ep\.(?:link_url|form_destination|name|phone|email|message|project_name|search_term))/.test(key)
            || (key === 'dr' && value) || (key === 'dl' && value !== location))) {
        row.errors.push(phase + ' invalid hit ' + hit.event);
      }
      item.hits.push(hit);
    }
    await route.fulfill({ status: 204 });
  };
  await ctx.route('**/*', route => {
    const task = capture(route).catch(async e => {
      row.errors.push(phase + ' interception failed ' + e.name);
      await route.abort().catch(() => {});
    });
    pending.push(task);
    return task;
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => row.errors.push(phase + ' JS ' + e.name));
  const click = selector => page.locator(selector).first().click({ timeout: 12000 });
  const prefs = async choice => {
    await click('[data-consent-open]');
    await click('[data-consent-' + choice + '-all]');
  };
  const target = base + routes[lang];
  const visit = async suffix => {
    const response = await page.goto(target + suffix, {
      referer: base + '/QA_REF?name=QA_TEST_PERSON', waitUntil: 'domcontentloaded'
    });
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).origin, base);
  };
  const snapshot = async (name, action, expected, path = routes[lang], custom = []) => {
    phase = name;
    const start = row.requests.length;
    await action();
    if (expected) {
      await page.waitForFunction(() =>
        document.querySelector('#stackova-analytics')?.contentWindow.google_tag_manager?.['G-BYGBPJVXG8'],
        null, { timeout: 20000 });
    }
    await page.waitForTimeout(expected || custom.length || name === 'repeat' ? 6500 : 2000);
    await Promise.all(pending);
    const requests = row.requests.slice(start);
    const hits = requests.flatMap(req => req.hits);
    const cookies = (await ctx.cookies(base)).filter(c => /^_ga($|_)|^_gid$/.test(c.name));
    const summary = { name, requests: requests.length, loaders: requests.filter(r => r.loader).length,
      cookies: cookies.length, views: hits.filter(h => h.event === 'page_view').length,
      events: hits.map(h => h.event), expectedPage: path };
    row.phases.push(summary);
    console.log(lang, name, summary.loaders, summary.views, summary.events.join(','));
    assert.equal(summary.views, expected, name + ' page_view');
    assert.equal(summary.loaders, expected, name + ' Google Tag');
    for (const hit of hits) {
      if (hit.event === 'page_view') assert.equal(hit.page, path);
      assert.ok(['page_view', 'user_engagement', ...custom].includes(hit.event), 'Unexpected event ' + hit.event);
    }
    for (const event of custom) assert.equal(summary.events.filter(e => e === event).length, 1, event);
    if (['pending', 'refused', 'withdrawn'].includes(name)) {
      assert.equal(requests.length, 0, name);
      assert.equal(cookies.length, 0, name);
      assert.equal(await page.locator('#stackova-analytics').count(), 0);
    } else {
      assert.ok(cookies.some(c => c.name === '_ga'), 'Missing consented GA cookie');
      assert.equal(await page.locator('#stackova-analytics').count(), 1);
    }
  };
  try {
    await snapshot('pending', () => visit(''), 0);
    await snapshot('refused', async () => {
      await click('[data-consent-reject]');
      await page.reload();
      await click('[data-service]');
    }, 0);
    await snapshot('accept', async () => {
      await visit(query + '#QA_FRAGMENT');
      await prefs('accept');
      assert.equal(page.url(), target);
    }, 1);
    await snapshot('repeat', async () => {
      await prefs('accept');
      await prefs('accept');
      await page.evaluate(() => {
        window.STACKOVA_ANALYTICS.grantConsent();
        window.STACKOVA_ANALYTICS.grantConsent();
        history.pushState({}, '', '?message=QA_TEST_MESSAGE#QA_FRAGMENT');
        history.replaceState({}, '', location.pathname + '#portfolio');
      });
    }, 0);
    await snapshot('stored', async () => {
      await visit(query + '#contact');
      assert.equal(page.url(), target + '#contact');
    }, 1);
    await snapshot('reload', () => page.reload(), 1);
    await snapshot('actions', async () => {
      await page.evaluate(() => {
        window.open = url => { window.qaWhatsApp = url; return null; };
        document.querySelectorAll('a[target="_blank"]').forEach(a =>
          a.addEventListener('click', e => e.preventDefault()));
      });
      await click('.whatsapp-link');
      await click('[data-service]');
      await click('#portfolio-toggle');
      await click('.project-link:visible');
      await page.fill('#name', 'QA_TEST_PERSON');
      await page.fill('#contact-detail', 'qa@example.com');
      await page.selectOption('#project-type', 'ecommerce');
      await page.fill('#message', 'QA_TEST_MESSAGE 0000000000');
      await click('#quote-form button[type="submit"]');
      assert.equal(await page.evaluate(() => {
        const url = new URL(window.qaWhatsApp);
        return url.hostname === 'wa.me' && url.searchParams.get('text').includes('QA_TEST_MESSAGE');
      }), true);
      await click('#message-fallback');
      await click('.testimonial-play-btn');
      await page.waitForFunction(() => [...document.querySelectorAll('audio')].some(a => a.currentTime > 0));
      await page.evaluate(() => document.querySelectorAll('audio').forEach(a => a.pause()));
    }, 0, routes[lang], events.filter(e => e !== 'language_change'));
    await snapshot('language', async () => {
      await click('[data-lang="' + next + '"]');
      await page.waitForURL(base + routes[next]);
      assert.equal(await page.locator('html').getAttribute('lang'), next);
    }, 1, routes[next], ['language_change']);
    await snapshot('withdrawn', async () => {
      await click('[data-consent-open]');
      await Promise.all([page.waitForEvent('load'), click('[data-consent-reject-all]')]);
      await click('[data-service]');
      await page.evaluate(() => window.STACKOVA_ANALYTICS.track('whatsapp_click', { placement: 'hero' }));
    }, 0);
    await snapshot('reaccept', () => prefs('accept'), 1, routes[next]);
  } catch (e) {
    row.errors.push(phase + ' ' + e.name + ' ' + e.message.split('\n')[0].slice(0, 120));
  } finally {
    await ctx.close();
    await Promise.all(pending);
    row.passed = !row.errors.length && row.phases.length === 10;
    console.log(lang, row.passed, row.errors);
  }
}
try {
  const runs = await Promise.allSettled([audit('fr', 'ar'), audit('ar', 'en'), audit('en', 'fr')]);
  for (const run of runs) if (run.status === 'rejected') throw run.reason;
} finally {
  await browser.close();
  report.passed = report.cases.length === 3 && report.cases.every(row => row.passed);
  fs.writeFileSync(path.join(output, 'ga4-transport-audit.json'), JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
}
