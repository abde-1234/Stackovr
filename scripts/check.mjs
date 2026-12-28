import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const context = { window: {} };
vm.runInNewContext(source('js/translations.js'), context);
const translations = context.window.translations;
const PAGES = [
  { file: 'index.html', lang: 'fr', dir: 'ltr', canonical: 'https://www.stackovr.com/', ogLocale: 'fr_MA' },
  { file: 'ar/index.html', lang: 'ar', dir: 'rtl', canonical: 'https://www.stackovr.com/ar', ogLocale: 'ar_MA' },
  { file: 'en/index.html', lang: 'en', dir: 'ltr', canonical: 'https://www.stackovr.com/en', ogLocale: 'en_US' }
];

test('Portfolio contains the 24 distinct live projects ranked with STACKOVR COD AI featured #1', () => {
  const projects = JSON.parse(source('assets/projects.json'));
  assert.equal(projects.length, 24);
  assert.equal(new Set(projects.map(p => p.id)).size, 24, 'Duplicate project IDs');
  assert.equal(new Set(projects.map(p => p.url)).size, 24, 'Duplicate project URLs');
  assert.equal(projects[0].id, 'stackovr-cod-ai');
  assert.equal(projects[0].featured, true);
  const html = source('index.html');
  assert.ok(html.includes('id="stat-projects" dir="ltr">24<'), 'Hero stats must reflect 24 unique projects');
  assert.ok(html.includes('window.STACKOVA_PROJECTS ='), 'Projects must be injected from single source of truth');
  const section = html.match(/<section id="portfolio"[\s\S]*?<\/section>/)[0];
  assert.equal([...section.matchAll(/<article class="project-card reveal/g)].length, 24);
  assert.equal([...section.matchAll(/class="cf-slide/g)].length, 24);
  assert.equal([...section.matchAll(/class="filter-button"/g)].length, 8);
  assert.ok(section.includes('data-i18n="portfolio.featuredBadge"'), 'Featured badge required');
  assert.ok(!section.includes('carousel-button'));
  assert.ok(!html.includes('project-dialog'));
  for (const project of projects) {
    assert.equal(section.split(`data-project="${project.id}"`).length - 1, 1);
    assert.equal(section.split(`data-project-id="${project.id}"`).length - 1, 1);
    assert.equal(section.split(`href="${project.url}"`).length - 1, 2);
    assert.ok(section.includes(`href="${project.url}" target="_blank" rel="noopener noreferrer"`));
    for (const lang of ['ar', 'en', 'fr']) {
      assert.ok(translations[lang][project.category]);
      assert.ok(translations[lang][`project.${project.id}.description`]);
      if (project.titleKey) assert.ok(translations[lang][project.titleKey]);
    }
  }
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  for (const match of section.matchAll(/aria-labelledby="([^"]+)"/g)) {
    for (const id of match[1].split(/\s+/)) assert.ok(ids.has(id), `unresolved accessible label: ${id}`);
  }
  const gallery = section.match(/<div class="portfolio-grid">[\s\S]*?<\/div>\s*<\/div>/)[0];
  for (const match of gallery.matchAll(/<img [^>]*>/g)) {
    assert.ok(match[0].includes('loading="lazy"'));
    assert.ok(match[0].includes('decoding="async"'));
    assert.match(match[0], /width="\d+" height="\d+"/);
  }
  for (const project of projects) {
    if (!project.screenshot) continue;
    assert.ok(section.includes(`src="/${project.screenshot}" width="${project.imageWidth}" height="${project.imageHeight}"`));
    const image = fs.readFileSync(path.join(root, project.screenshot));
    assert.equal(image.toString('ascii', 0, 4), 'RIFF');
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
    assert.ok(image.length < 150000, `Project image must remain optimized: ${project.id} (${image.length} bytes)`);
  }
  const missing = projects.filter(project => !project.screenshot && project.previewType !== 'cod-ai-ui').length;
  assert.equal([...section.matchAll(/class="screenshot-status"/g)].length, missing);
  assert.ok(!section.includes('project-1.svg'), 'Old demo images are not used for real projects');
});

test('Arabic, French and English have complete, nonempty translation dictionaries', () => {
  const keys = Object.keys(translations.ar).sort();
  for (const lang of ['ar', 'fr', 'en']) {
    assert.deepEqual(Object.keys(translations[lang]).sort(), keys);
    for (const [key, value] of Object.entries(translations[lang])) {
      assert.ok(typeof value === 'string' && value.length, `${lang}: ${key}`);
    }
  }
});

test('All 3 pre-rendered language pages have unique IDs, resolved local assets, valid translations, and exact SEO metadata', () => {
  for (const page of PAGES) {
    const html = source(page.file);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, `${page.file}: duplicate ID`);

    for (const match of html.matchAll(/(?:src|href)="([^"?#]+)"/g)) {
      if (/^(https?:|data:)/.test(match[1])) continue;
      if (match[1] === '/' || match[1] === '/ar' || match[1] === '/en') continue;
      assert.ok(fs.existsSync(path.join(root, match[1])), `${page.file}: missing ${match[1]}`);
    }
    for (const match of html.matchAll(/(?:href|aria-controls|aria-labelledby)="(?:#)?([^" ]+)"/g)) {
      if (match[0].startsWith('href=') && !match[0].startsWith('href="#')) continue;
      assert.ok(ids.includes(match[1]), `${page.file}: missing target ${match[1]}`);
    }
    for (const match of html.matchAll(/data-i18n(?:-aria|-alt|-placeholder)?="([^"]+)"/g)) {
      for (const lang of ['fr', 'ar', 'en']) {
        assert.ok(translations[lang][match[1]], `${page.file}: missing ${lang} translation ${match[1]}`);
      }
    }

    assert.match(html, new RegExp(`<html lang="${page.lang}" dir="${page.dir}">`));
    assert.ok(html.includes(`<a href="${page.lang === 'fr' ? '/' : '/' + page.lang}" data-lang="${page.lang}" lang="${page.lang}" aria-current="page">`), `${page.file}: active lang link`);
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    assert.ok(html.includes(`<title>${esc(translations[page.lang]['meta.title'])}</title>`), `${page.file}: exact title`);
    assert.ok(html.includes(`<meta name="description" content="${esc(translations[page.lang]['meta.description'])}">`), `${page.file}: exact description`);
    assert.ok(html.includes(`<link rel="canonical" href="${page.canonical}">`), `${page.file}: canonical`);
    assert.ok(html.includes(`<meta property="og:url" content="${page.canonical}">`), `${page.file}: og:url`);
    assert.ok(html.includes(`<meta property="og:locale" content="${page.ogLocale}">`), `${page.file}: og:locale`);
    assert.ok(html.includes('<meta property="og:image" content="https://www.stackovr.com/assets/images/og-stackova.jpg">'), `${page.file}: absolute og:image`);
    assert.ok(html.includes('<meta name="twitter:image" content="https://www.stackovr.com/assets/images/og-stackova.jpg">'), `${page.file}: absolute twitter:image`);
    assert.ok(html.includes('<link rel="alternate" hreflang="fr-MA" href="https://www.stackovr.com/">'));
    assert.ok(html.includes('<link rel="alternate" hreflang="ar-MA" href="https://www.stackovr.com/ar">'));
    assert.ok(html.includes('<link rel="alternate" hreflang="en" href="https://www.stackovr.com/en">'));
    assert.ok(html.includes('<link rel="alternate" hreflang="x-default" href="https://www.stackovr.com/">'));
    assert.ok(!html.includes('stackovr.vercel.app'), `${page.file}: legacy Vercel domain must not appear`);
    assert.ok(!html.includes('noindex'), `${page.file}: must not contain noindex`);
    assert.ok(!html.includes('meta name="keywords"'), `${page.file}: must not use meta keywords`);
    assert.ok(!html.includes('mailto:'), 'Unconfirmed email must not appear');
    assert.ok(html.includes('src="/assets/images/founder.png" width="720" height="900" fetchpriority="high"'), `${page.file}: hero portrait exact intrinsic dimensions & eager high-priority`);
    assert.ok(!html.match(/<img class="founder"[^>]*loading="lazy"/), `${page.file}: hero portrait must not be lazy loaded`);
    assert.equal([...html.matchAll(/<h1[\s>]/g)].length, 1, `${page.file}: must have exactly one H1`);

    // Validate JSON-LD parses and has no fabricated ratings/reviews/streetAddress
    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch, `${page.file}: missing JSON-LD`);
    const ld = JSON.parse(ldMatch[1]);
    assert.equal(ld['@context'], 'https://schema.org');
    assert.ok(Array.isArray(ld['@graph']));
    const types = ld['@graph'].map(item => item['@type']);
    assert.ok(types.includes('Organization'));
    assert.ok(types.includes('ProfessionalService'));
    assert.ok(types.includes('WebSite'));
    assert.ok(types.includes('Service'));
    assert.ok(types.includes('ItemList'));
    assert.ok(types.includes('FAQPage'));
    assert.ok(types.includes('BreadcrumbList'));
    const itemList = ld['@graph'].find(item => item['@type'] === 'ItemList');
    assert.equal(itemList.numberOfItems, 24);
    assert.equal(itemList.itemListElement[0].item['@type'], 'SoftwareApplication');
    assert.equal(itemList.itemListElement[0].item.name, 'STACKOVR COD AI');
    const faqPage = ld['@graph'].find(item => item['@type'] === 'FAQPage');
    assert.equal(faqPage.mainEntity.length, 4);
    assert.ok(html.includes('<meta name="robots" content="index, follow, max-image-preview:large">'), `${page.file}: meta robots`);
    const sheet = '<link rel="stylesheet" href="/css/sections.min.css">';
    assert.ok(html.includes('<style>') && html.indexOf('<style>') < html.indexOf('</head>'));
    assert.ok(html.indexOf(sheet) > html.indexOf('id="services"') && html.indexOf(sheet) < html.indexOf('id="portfolio"'));
    const preload = html.match(/imagesrcset="([^"]+)" imagesizes="([^"]+)"/);
    assert.ok(preload && html.includes(`<source type="image/webp" srcset="${preload[1]}" sizes="${preload[2]}">`));
    for (const candidate of preload[1].split(', ')) {
      const [url, width] = candidate.split(' ');
      assert.match(width, /^(480|720)w$/);
      assert.ok(fs.existsSync(path.join(root, url)));
    }
    assert.ok(html.includes('<link rel="apple-touch-icon" href="/assets/images/stackova-icon.png">'), `${page.file}: apple-touch-icon`);
    assert.match(html, /rel="preload" as="font" type="font\/woff2" href="\/assets\/fonts\/[^"]+" crossorigin/);
    assert.doesNotMatch(html, /fonts\.(googleapis|gstatic)\.com/);
    assert.equal([...html.matchAll(/<audio [^>]*preload="none"/g)].length, 3);
    assert.equal([...html.matchAll(/<img data-src="[^"]+"[^>]*fetchpriority="low"/g)].length, 23);
    assert.ok(!ldMatch[1].includes('AggregateRating'), 'Must not include fabricated AggregateRating');
    assert.ok(!ldMatch[1].includes('streetAddress'), 'Must not include fabricated street address');
    assert.ok(!ldMatch[1].includes('priceRange'), 'Must not include fabricated priceRange');
  }
});

test('sitemap.xml and robots.txt are valid and list only canonical official URLs', () => {
  const sitemap = source('sitemap.xml');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locs, ['https://www.stackovr.com/', 'https://www.stackovr.com/ar', 'https://www.stackovr.com/en']);
  assert.ok(!sitemap.includes('vercel.app'));
  assert.ok(!sitemap.includes('#'));
  assert.ok(sitemap.includes('hreflang="fr-MA"'));
  assert.ok(sitemap.includes('hreflang="ar-MA"'));
  assert.ok(sitemap.includes('hreflang="en"'));
  assert.ok(sitemap.includes('hreflang="x-default"'));

  const robots = source('robots.txt');
  assert.ok(robots.includes('User-agent: *'));
  assert.ok(robots.includes('Allow: /'));
  assert.ok(robots.includes('Sitemap: https://www.stackovr.com/sitemap.xml'));
  assert.ok(!robots.includes('Disallow: /'));
});

function harness(lang = 'en') {
  const elements = new Map();
  function el(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, value: '', textContent: '', hidden: true, attrs: {}, listeners: {},
        setAttribute(k, v) { this.attrs[k] = v; },
        getAttribute(k) { return this.attrs[k] ?? null; },
        hasAttribute(k) { return k in this.attrs; },
        addEventListener(k, v) { this.listeners[k] = v; },
        focus() { this.focused = true; }
      });
    }
    return elements.get(id);
  }
  const opened = [], links = [{ addEventListener() {} }, { addEventListener() {} }, { addEventListener() {} }], events = {};
  const sandbox = {
    document: { getElementById: el, querySelectorAll: () => links, addEventListener: (k, f) => events[k] = f },
    window: { open: (...args) => opened.push(args), currentLanguage: lang },
    STACKOVA_CONFIG: { whatsapp: '212708978645' },
    t: key => translations[lang][key],
    encodeURIComponent
  };
  vm.runInNewContext(source('js/contact.js'), sandbox);
  const submit = () => el('quote-form').listeners.submit({ preventDefault() {} });
  const fill = () => {
    el('name').value = 'Lina & Co';
    el('contact-detail').value = 'lina@example.com';
    el('project-type').value = 'ecommerce';
    el('message').value = 'متجر جديد — café & design?';
    el('budget').value = '0';
  };
  return { el, opened, links, events, submit, fill, sandbox };
}

test('Empty form is blocked with accessible errors and focus', () => {
  const h = harness();
  h.submit();
  assert.equal(h.opened.length, 0);
  assert.equal(h.el('name').attrs['aria-invalid'], 'true');
  assert.equal(h.el('name').focused, true);
  assert.ok(h.el('message-error').textContent);
});

test('Invalid contact is rejected; international phone and email are accepted', () => {
  for (const [contact, valid] of [['not an email', false], ['123', false], ['12abc3456789', false], ['+212 708 978 645', true], ['lina@example.com', true]]) {
    const h = harness(); h.fill(); h.el('contact-detail').value = contact; h.submit();
    assert.equal(h.opened.length, valid ? 1 : 0, contact);
  }
});

test('Whitespace-only name or description cannot be submitted', () => {
  for (const id of ['name', 'message']) {
    const h = harness(); h.fill(); h.el(id).value = '   '; h.submit();
    assert.equal(h.opened.length, 0);
  }
});

test('WhatsApp encodes all customer text and localizes the message in every language', () => {
  for (const lang of ['ar', 'fr', 'en']) {
    const h = harness(lang); h.fill(); h.submit();
    assert.equal(h.opened.length, 1);
    const [url, target, features] = h.opened[0];
    const parsed = new URL(url);
    const message = parsed.searchParams.get('text');
    assert.equal(parsed.origin, 'https://wa.me');
    assert.equal(parsed.pathname, '/212708978645');
    assert.ok(message.includes('Lina & Co'));
    assert.ok(message.includes('متجر جديد — café & design?'));
    assert.ok(message.includes(translations[lang]['service.ecommerce']));
    assert.ok(message.startsWith(translations[lang]['form.intro']));
    assert.ok(!message.includes(translations[lang]['form.budget']), 'optional budget omitted');
    assert.equal(target, '_blank');
    assert.equal(features, 'noopener,noreferrer');
    assert.equal(h.el('message-fallback').href, url);
    assert.equal(h.el('message-fallback').hidden, false);
    assert.ok(h.links.every(a => a.href.startsWith('https://wa.me/212708978645?text=')));
  }
});

test('Selected budget is included and editing clears the old prepared-message link', () => {
  const h = harness(); h.fill(); h.el('budget').value = '2'; h.submit();
  assert.ok(new URL(h.opened[0][0]).searchParams.get('text').includes('3,000–7,000 MAD'));
  h.el('message').listeners.input();
  assert.equal(h.el('message-fallback').hidden, true);
  assert.equal(h.el('form-status').textContent, '');
});

test('Application scripts parse, CSS braces balance, all requested mobile breakpoints are covered', () => {
  for (const name of ['main', 'translations', 'config', 'analytics', 'portfolio', 'testimonials', 'contact']) {
    new vm.Script(source('js/' + name + '.js'));
  }
  for (const name of ['style', 'responsive', 'portfolio', 'testimonials', 'animations', 'bundle.min']) {
    let depth = 0;
    for (const char of source('css/' + name + '.css')) {
      if (char === '{') depth++;
      if (char === '}') depth--;
      assert.ok(depth >= 0, `${name}.css negative brace depth`);
    }
    assert.equal(depth, 0, `${name}.css unbalanced braces`);
  }
  for (const webpPath of ['assets/images/stackova-icon.webp', 'public/images/testimonials/triomar-logo.webp']) {
    const buf = fs.readFileSync(path.join(root, webpPath));
    assert.equal(buf.toString('ascii', 0, 4), 'RIFF', webpPath);
    assert.equal(buf.toString('ascii', 8, 12), 'WEBP', webpPath);
    assert.ok(buf.length < 15000, `${webpPath} should stay tiny`);
  }
  assert.match(source('css/responsive.css'), /max-width:\s*767px/);
  assert.match(source('css/responsive.css'), /max-width:\s*360px/);
  assert.match(source('css/animations.css'), /prefers-reduced-motion:\s*reduce/);
});

test('Testimonials section sits after Portfolio, uses genuine-only rating math, and marks placeholders clearly', () => {
  const html = source('index.html');
  const portfolioIdx = html.indexOf('<section id="portfolio"');
  const testimonialsIdx = html.indexOf('<section id="testimonials"');
  const contactIdx = html.indexOf('<section id="contact"');
  assert.ok(portfolioIdx > -1 && testimonialsIdx > portfolioIdx && contactIdx > testimonialsIdx);
  const items = JSON.parse(source('assets/testimonials.json'));
  assert.ok(items.length >= 3);
  for (const item of items) {
    assert.ok(item.rating >= 1 && item.rating <= 5);
    if (item.isDemo) assert.equal(item.verified, false, 'Demo items must never be marked verified');
  }
});

test('GA4 G-BYGBPJVXG8 enforces Basic Consent Mode, prevents duplicates, blocks PII, and supports withdrawal', () => {
  const cfgCtx = { window: {} };
  vm.runInNewContext(source('js/config.js'), cfgCtx);
  assert.equal(cfgCtx.window.STACKOVA_CONFIG.gaMeasurementId, 'G-BYGBPJVXG8');

  for (const page of PAGES) {
    const html = source(page.file);
    assert.equal(html.split('<meta name="ga-measurement-id" content="G-BYGBPJVXG8">').length - 1, 1, `${page.file}: single GA4 meta`);
    assert.ok(!html.includes('googletagmanager.com/gtag/js'), `${page.file}: no hardcoded duplicate gtag script`);
    assert.ok(html.includes('data-consent-open'), `${page.file}: footer consent preferences button`);
  }

  function makeAnalyticsSandbox(initialConsent = 'pending') {
    const store = new Map(initialConsent === 'pending' ? [] : [['stackova-analytics-consent', initialConsent]]);
    const appended = [];
    const byId = new Map();
    const tag = { document: {
      createElement: type => ({ type }),
      head: { append(el) { if (el.type === 'script') appended.push(el); } }
    } };
    const doc = {
      title: 'Stackova Test',
      referrer: 'https://www.google.com/search?q=secret',
      cookie: '_ga=GA1.1.12345; _ga_BYGBPJVXG8=GS1.1.999',
      documentElement: { lang: 'fr' },
      body: null,
      testBody: { append(frame) {
        frame.contentWindow = tag;
        frame.remove = () => byId.delete(frame.id);
        byId.set(frame.id, frame);
        frame.onload();
      } },
      getElementById: id => byId.get(id) || null,
      querySelector: sel => (sel === 'meta[name="ga-measurement-id"]' ? { content: 'G-BYGBPJVXG8' } : null),
      querySelectorAll: () => [],
      createElement: () => ({ setAttribute() {}, style: {} }),
      addEventListener() {}
    };
    const sandbox = {
      URL,
      window: null,
      document: doc,
      history: { replaceState(state, title, path) { assert.equal(path, '/ar'); } },
      location: { reload() {}, origin: 'https://www.stackovr.com', pathname: '/ar', hostname: 'www.stackovr.com', search: '?email=leak@example.com' },
      localStorage: {
        getItem: k => store.get(k) || null,
        setItem: (k, v) => store.set(k, String(v))
      }
    };
    sandbox.window = sandbox;
    const analytics = source('js/analytics.js');
    vm.runInNewContext(analytics, sandbox);
    vm.runInNewContext(analytics, sandbox);
    doc.body = doc.testBody;
    return { sandbox, appended, store, doc, tag };
  }

  // 1. Before consent: ZERO script load, ZERO dataLayer, ZERO events.
  const pending = makeAnalyticsSandbox('pending');
  assert.equal(pending.sandbox.STACKOVA_ANALYTICS.enabled, true);
  assert.equal(pending.sandbox.STACKOVA_ANALYTICS.hasConsent(), false);
  pending.sandbox.STACKOVA_ANALYTICS.track('whatsapp_click', { placement: 'hero', lang: 'fr' });
  assert.equal(pending.appended.length, 0);
  assert.equal(pending.tag.dataLayer, undefined);

  // 2. Denied consent: ZERO script load, ZERO events.
  const denied = makeAnalyticsSandbox('denied');
  denied.sandbox.STACKOVA_ANALYTICS.track('project_view', { project_name: 'Atlas', lang: 'fr' });
  assert.equal(denied.appended.length, 0);
  assert.equal(denied.tag.dataLayer, undefined);

  // 3. Explicit grant: SINGLE gtag script, SINGLE clean page_view, ads denied, zero duplicate on repeat grant.
  pending.sandbox.STACKOVA_ANALYTICS.grantConsent();
  pending.sandbox.STACKOVA_ANALYTICS.grantConsent();
  assert.equal(pending.appended.length, 1);
  assert.equal(pending.appended[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-BYGBPJVXG8');
  const calls = () => pending.tag.dataLayer.map(args => Array.from(args));
  const consentDefault = calls().find(c => c[0] === 'consent' && c[1] === 'default');
  assert.equal(consentDefault[2].analytics_storage, 'denied');
  assert.equal(calls().find(c => c[0] === 'consent' && c[1] === 'update')[2].analytics_storage, 'granted');
  assert.equal(consentDefault[2].ad_storage, 'denied');
  assert.equal(consentDefault[2].ad_user_data, 'denied');
  assert.equal(consentDefault[2].ad_personalization, 'denied');
  const settings = calls().find(c => c[0] === 'set')[1];
  assert.ok(calls().findIndex(c => c[0] === 'set') < calls().findIndex(c => c[0] === 'js'));
  assert.equal(calls().filter(c => c[0] === 'js').length, 1);
  assert.equal(settings.send_page_view, false);
  assert.equal(settings.allow_google_signals, false);
  assert.equal(settings.allow_ad_personalization_signals, false);
  assert.equal(settings.page_location, 'https://www.stackovr.com/ar');
  assert.equal(settings.page_referrer, '');
  assert.equal(calls().filter(c => c[0] === 'event' && c[1] === 'page_view').length, 1);

  // 4. All 7 allowed events work; unknown event and PII keys/values are strictly dropped.
  const eventSamples = [
    ['whatsapp_click', { placement: 'hero', lang: 'fr' }],
    ['contact_form_submit', { project_type: 'ecommerce', budget_range: '2', lang: 'fr', name: 'Ali', email: 'ali@example.com', phone: '+212708978645', message: 'Secret' }],
    ['project_view', { project_id: 'stackovr-cod-ai', project_name: 'STACKOVR COD AI', project_category: 'aiSaas', source: 'carousel', lang: 'fr' }],
    ['view_all_projects', { expanded: true, lang: 'fr' }],
    ['service_click', { service: 'ecommerce', lang: 'fr' }],
    ['language_change', { from: 'fr', to: 'ar', lang: 'ar' }],
    ['testimonial_play', { testimonial_id: 'client-audio-1', testimonial_category: 'whatsapp_voice', lang: 'fr' }],
    ['forbidden_event', { placement: 'hero' }]
  ];
  for (const [name, payload] of eventSamples) pending.sandbox.STACKOVA_ANALYTICS.track(name, payload);
  const tracked = calls().filter(c => c[0] === 'event' && c[1] !== 'page_view');
  assert.equal(tracked.length, 7);
  const formEvent = tracked.find(c => c[1] === 'contact_form_submit')[2];
  assert.deepStrictEqual({ ...formEvent }, { project_type: 'ecommerce', budget_range: '2', lang: 'fr' });

  // Also ensure PII inside an allowed key value (email/URL/phone) is stripped.
  pending.sandbox.STACKOVA_ANALYTICS.track('project_view', {
    project_name: 'https://wa.me/212708978645?text=hi', project_id: 'QA_TEST_PERSON', service: '%2540', budget_range: 123456789,
    project_category: 'user@example.com',
    source: '+212 708 978 645',
    lang: 'fr'
  });
  const sanitized = calls().at(-1)[2];
  assert.deepStrictEqual({ ...sanitized }, { lang: 'fr' });

  // 5. Consent withdrawal disables GA4 immediately and blocks subsequent events.
  const countBeforeDeny = pending.tag.dataLayer.length;
  pending.sandbox.STACKOVA_ANALYTICS.denyConsent();
  assert.equal(pending.tag['ga-disable-G-BYGBPJVXG8'], true);
  assert.equal(pending.store.get('stackova-analytics-consent'), 'denied');
  const countAfterDeny = pending.tag.dataLayer.length;
  assert.equal(countAfterDeny, countBeforeDeny + 1);
  assert.equal(calls().at(-1)[0], 'consent');
  assert.equal(calls().at(-1)[1], 'update');
  assert.equal(calls().at(-1)[2].analytics_storage, 'denied');
  pending.sandbox.STACKOVA_ANALYTICS.track('whatsapp_click', { placement: 'footer', lang: 'fr' });
  assert.equal(pending.tag.dataLayer.length, countAfterDeny);
});

test('vercel.json configures permanent domain redirects without affecting preview deployments', () => {
  const vercel = JSON.parse(source('vercel.json'));
  assert.equal(vercel.framework, null);
  assert.equal(vercel.outputDirectory, 'dist');
  assert.ok(Array.isArray(vercel.routes));
  assert.deepEqual(vercel.routes.at(-1), { src: '/(.*)', dest: '/404.html', status: 404 });
  assert.deepEqual(vercel.routes.at(-2), { handle: 'filesystem' });
  for (const host of ['stackovr.com', 'stackovr.vercel.app']) {
    const rule = vercel.routes.find(r => r.src === '/(.*)' && r.has?.some(h => h.type === 'host' && h.value === host));
    assert.ok(rule && rule.status === 308 && rule.headers.Location === 'https://www.stackovr.com/$1', `${host} root and path redirect`);
  }
  const notFound = source('404.html');
  assert.ok(notFound.includes('content="noindex, follow"'), '404.html must be noindex, follow');
});
