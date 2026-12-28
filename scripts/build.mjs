// Static site generator for Stackova.
// Emits 3 pre-rendered, indexable pages (/, /ar, /en), sitemap.xml, and robots.txt.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/translations.js'), 'utf8'), context);
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/config.js'), 'utf8'), context);

const allTranslations = context.window.translations;
const config = context.window.STACKOVA_CONFIG;
const SITE_URL = String(config.siteUrl || 'https://www.stackovr.com').replace(/\/+$/, '');
const phone = config.whatsapp;
const phoneDisplay = phone.length === 12
  ? phone.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, '+$1 $2 $3 $4')
  : '+' + phone;

const googleSiteVerification = String(process.env.GOOGLE_SITE_VERIFICATION || config.googleSiteVerification || '').trim();
const rawGaId = String(process.env.GA_MEASUREMENT_ID || config.gaMeasurementId || '').trim();
const gaMeasurementId = /^G-[A-Z0-9]+$/.test(rawGaId) ? rawGaId : '';

const projects = [...JSON.parse(fs.readFileSync(path.join(root, 'assets/projects.json'), 'utf8'))]
  .sort((a, b) => (a.priority || 999) - (b.priority || 999));
const uniqueProjectsCount = new Set(projects.map(p => p.url)).size;
const testimonials = JSON.parse(fs.readFileSync(path.join(root, 'assets/testimonials.json'), 'utf8'));
const techIcons = JSON.parse(fs.readFileSync(path.join(root, 'assets/tech-icons.json'), 'utf8'));

// Keep the original complete bundle available to existing clients.
const cssFiles = ['fonts.css', 'style.css', 'responsive.css', 'portfolio.css', 'testimonials.css', 'animations.css'];
const minifyCss = css => css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\s+/g, ' ')
  .replace(/\s*([{:;,>~])\s*/g, '$1')
  .replace(/\s*\}\s*/g, '}')
  .replace(/;}/g, '}')
  .trim();
const styles = Object.fromEntries(cssFiles.map(file => [
  file, minifyCss(fs.readFileSync(path.join(root, 'css', file), 'utf8'))
]));
const cssBundle = Object.values(styles).join('');
// The first screen needs no CSS round trip. The remaining sheet is preloaded
// and applied before the first section that uses it, including without JS.
const critical = styles['fonts.css'] + styles['style.css'] + styles['responsive.css'] + styles['animations.css'];
const sections = styles['portfolio.css'] + styles['testimonials.css'];
fs.writeFileSync(path.join(root, 'css', 'sections.min.css'), sections);

const portraitSources = '/assets/images/founder-480.webp 480w, /assets/images/founder-720.webp 720w';
// Rendered width of the 4:5 portrait inside its fixed-height object-fit box.
const portraitSizes = '(max-width: 360px) 140px, (max-width: 767px) 157px, (min-width: 1440px) 352px, 336px';
fs.writeFileSync(path.join(root, 'css', 'bundle.min.css'), cssBundle);
console.log(`Built css/bundle.min.css (${Buffer.byteLength(cssBundle)} bytes)`);

// Normalize local asset paths to root-relative so /, /ar, and /en resolve identically.
const absPath = p => {
  if (!p) return '';
  if (/^(https?:|data:)/.test(p)) return p;
  return '/' + p.replace(/^\/+/, '');
};

const escapeHtml = str => String(str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const symbols = {
  rocket: '<path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09"/><path d="M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"/>',
  laptop: '<path d="M18 5a2 2 0 0 1 2 2v8.526a2 2 0 0 0 .212.897l1.068 2.127a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45l1.068-2.127A2 2 0 0 0 4 15.526V7a2 2 0 0 1 2-2z"/><path d="M20.054 15.987H3.946"/>',
  cart: '<path d="m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18"/><path d="M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25"/><circle cx="18" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
  code: '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  headset: '<path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z"/><path d="M21 16v2a4 4 0 0 1-4 4h-5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  message: '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  pencil: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
  qr: '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  quote: '<path fill="currentColor" stroke="none" d="M11.2 6.5c-2.6.6-4.2 2.4-4.2 5 0 2.4 1.5 3.9 3.6 3.9 1.9 0 3.4-1.4 3.4-3.2 0-1.7-1.2-3-2.9-3-.5 0-1 .1-1.3.3.3-1.1 1.1-1.9 2.2-2.2l-.8-.8zm8.6 0c-2.6.6-4.2 2.4-4.2 5 0 2.4 1.5 3.9 3.6 3.9 1.9 0 3.4-1.4 3.4-3.2 0-1.7-1.2-3-2.9-3-.5 0-1 .1-1.3.3.3-1.1 1.1-1.9 2.2-2.2l-.8-.8z"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
  whatsapp: '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>'
};

const brandIcons = new Set(['whatsapp', 'quote']);
const icon = (name, cls = '') => brandIcons.has(name)
  ? `<svg class="icon icon-brand ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="none"><use href="#i-${name}"/></svg>`
  : `<svg class="icon ${cls}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${name}"/></svg>`;

const techLaptopSvg = `<svg class="tech-laptop-art" viewBox="0 0 110 82" fill="none" aria-hidden="true"><g transform="rotate(-12 55 41)"><rect x="18" y="10" width="74" height="48" rx="6" fill="#081638" stroke="#93C5FD" stroke-width="2.5"/><rect x="24" y="16" width="62" height="36" rx="3" fill="url(#laptopScreen)"/><path d="M44 30l-7 6 7 6M66 30l7 6-7 6M58 27l-6 18" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 58h90l-8 13H18L10 58Z" fill="#DBEAFE" stroke="#60A5FA" stroke-width="1.5"/><rect x="44" y="61" width="22" height="3" rx="1.5" fill="#93C5FD"/></g><defs><linearGradient id="laptopScreen" x1="24" y1="16" x2="86" y2="52" gradientUnits="userSpaceOnUse"><stop stop-color="#003DA5"/><stop offset="1" stop-color="#009DFF"/></linearGradient></defs></svg>`;

const ctaRocketSvg = `<svg class="cta-rocket-art" viewBox="0 0 120 96" fill="none" aria-hidden="true"><path d="M22 72c-8 6-14 14-16 18 5-1 14-6 21-13" fill="#7DD3FC" fill-opacity=".65"/><path d="M28 66c-6 5-10 10-12 14 4-1 10-5 15-10" fill="#FFFFFF" fill-opacity=".85"/><g transform="rotate(42 64 44)"><path d="M64 10c12 14 17 30 16 48H48c-1-18 4-34 16-48Z" fill="#FFFFFF"/><path d="M64 10c12 14 17 30 16 48H64V10Z" fill="#DCEBFF"/><circle cx="64" cy="36" r="8" fill="#0066FF" stroke="#BAE6FD" stroke-width="3"/><path d="M48 45 36 58h12V45Z" fill="#60A5FA"/><path d="M80 45 92 58H80V45Z" fill="#009DFF"/><rect x="52" y="58" width="24" height="5" rx="2.5" fill="#081638"/></g><circle cx="24" cy="24" r="3" fill="#BAE6FD"/><circle cx="102" cy="20" r="2.5" fill="#FFFFFF" fill-opacity=".7"/><circle cx="96" cy="70" r="2" fill="#BAE6FD"/></svg>`;

const LOCALES = [
  {
    code: 'fr',
    dir: 'ltr',
    path: '/',
    outFile: 'index.html',
    hreflang: 'fr-MA',
    ogLocale: 'fr_MA',
    ogAlternates: ['ar_MA', 'en_US'],
    inLanguage: 'fr-MA',
    preloadFont: '/assets/fonts/plusjakartasans-latin-153fc85b70.woff2'
  },
  {
    code: 'ar',
    dir: 'rtl',
    path: '/ar',
    outFile: 'ar/index.html',
    hreflang: 'ar-MA',
    ogLocale: 'ar_MA',
    ogAlternates: ['fr_MA', 'en_US'],
    inLanguage: 'ar-MA',
    preloadFont: '/assets/fonts/cairo-arabic-748022f50c.woff2'
  },
  {
    code: 'en',
    dir: 'ltr',
    path: '/en',
    outFile: 'en/index.html',
    hreflang: 'en',
    ogLocale: 'en_US',
    ogAlternates: ['fr_MA', 'ar_MA'],
    inLanguage: 'en',
    preloadFont: '/assets/fonts/plusjakartasans-latin-153fc85b70.woff2'
  }
];

const renderTechTile = (tech, duplicate = false) => {
  const isJs = tech.id === 'javascript';
  const tileStyle = isJs ? 'background:#F7DF1E;border-color:#e5ce16;' : '';
  const svgFill = isJs ? '#181717' : tech.color;
  const shape = duplicate ? `<use href="#tech-${tech.id}"/>` : `<path id="tech-${tech.id}" d="${tech.path}"/>`;
  return `<div class="tech-tile"${duplicate ? ' aria-hidden="true"' : ''} style="${tileStyle}"><svg class="tech-logo" viewBox="0 0 24 24" aria-hidden="true" fill="${svgFill}">${shape}</svg><span>${tech.label}</span></div>`;
};

const renderCodAiPreview = (project, variant = 'card') => {
  const mark = absPath(project.brandMark || 'assets/images/portfolio/stackovr-cod-ai-mark.svg');
  return `<div class="cod-ai-preview is-${variant}" dir="ltr"><div class="cod-ai-topbar"><span class="cod-ai-brand"><img src="${mark}" width="22" height="22" loading="${variant === 'slide' ? 'eager' : 'lazy'}" decoding="async" alt="" draggable="false"><span>STACKOVR COD AI</span></span><span class="cod-ai-beta">BETA</span></div><div class="cod-ai-flow"><div class="cod-ai-wa"><span class="cod-ai-chip-label">WhatsApp</span><p>Pack Atlas · Casablanca · 249 DH</p></div><span class="cod-ai-arrow" aria-hidden="true">→</span><div class="cod-ai-xlsx"><span class="cod-ai-chip-label">Excel .xlsx</span><div class="cod-ai-row"><span>Client démo 01</span><strong>249 DH</strong></div></div></div><div class="cod-ai-tags"><span>Gemini Demo</span><span>COD</span><span>FR / AR</span></div></div>`;
};

// Build truthful, verified JSON-LD structured data without fake ratings, reviews, prices, or street addresses.
const buildJsonLd = (locale, dict) => {
  const canonical = SITE_URL + locale.path;
  const orgId = `${SITE_URL}/#organization`;
  const profServiceId = `${SITE_URL}/#professional-service`;
  const websiteId = `${SITE_URL}/#website`;
  const morocco = { '@type': 'Country', name: 'Morocco' };
  const serviceAreas = [
    morocco,
    ...['Kénitra', 'Rabat', 'Casablanca', 'Agadir', 'Tanger', 'Marrakech', 'Fès'].map(city => ({
      '@type': 'City',
      name: city,
      containedInPlace: morocco
    }))
  ];
  const serviceCatalog = [
    { name: dict['service.landing'], description: dict['service.landing.description'] },
    { name: dict['service.business'], description: dict['service.business.description'] },
    { name: dict['service.ecommerce'], description: dict['service.ecommerce.description'] },
    { name: dict['service.digitalMenu'], description: dict['service.digitalMenu.description'] },
    { name: dict['service.custom'], description: dict['service.custom.description'] }
  ];

  const breadcrumbs = locale.code === 'fr'
    ? [
        { '@type': 'ListItem', position: 1, name: dict['breadcrumb.home'], item: `${SITE_URL}/` }
      ]
    : [
        { '@type': 'ListItem', position: 1, name: 'Stackova', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: dict['breadcrumb.lang'], item: canonical }
      ];

  const faqEntries = [1, 2, 3, 4].map(n => ({
    '@type': 'Question',
    name: dict[`faq.${n}`],
    acceptedAnswer: {
      '@type': 'Answer',
      text: dict[`faq.${n}b`]
    }
  }));

  const portfolioItems = projects.map((p, idx) => {
    const isCodAi = p.id === 'stackovr-cod-ai';
    const item = {
      '@type': isCodAi ? 'SoftwareApplication' : 'CreativeWork',
      name: p.titleKey ? dict[p.titleKey] : p.name,
      url: p.url,
      description: dict[`project.${p.id}.description`],
      creator: { '@id': orgId }
    };
    if (isCodAi) {
      item.applicationCategory = 'BusinessApplication';
      item.operatingSystem = 'Web';
      item.softwareVersion = 'Beta';
    }
    return {
      '@type': 'ListItem',
      position: idx + 1,
      item
    };
  });

  const graph = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'Stackova',
      url: `${SITE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/assets/images/stackova-icon.png`,
        width: 192,
        height: 192
      },
      image: `${SITE_URL}/assets/images/og-stackova.jpg`,
      description: dict['meta.description'],
      telephone: `+${phone}`,
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: `+${phone}`,
        contactType: 'sales',
        availableLanguage: ['French', 'Arabic', 'English'],
        areaServed: 'MA'
      },
      areaServed: serviceAreas
    },
    {
      '@type': 'ProfessionalService',
      '@id': profServiceId,
      name: 'Stackova',
      url: `${SITE_URL}/`,
      image: `${SITE_URL}/assets/images/og-stackova.jpg`,
      description: dict['meta.description'],
      telephone: `+${phone}`,
      parentOrganization: { '@id': orgId },
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: `+${phone}`,
        contactType: 'sales',
        availableLanguage: ['fr', 'ar', 'en']
      },
      areaServed: serviceAreas
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      name: 'Stackova',
      url: `${SITE_URL}/`,
      inLanguage: ['fr-MA', 'ar-MA', 'en'],
      publisher: { '@id': orgId }
    },
    {
      '@type': 'WebPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: dict['meta.title'],
      description: dict['meta.description'],
      inLanguage: locale.inLanguage,
      isPartOf: { '@id': websiteId },
      about: { '@id': orgId },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/assets/images/og-stackova.jpg`,
        width: 1200,
        height: 630
      }
    },
    {
      '@type': 'Service',
      name: dict['services.title'],
      description: dict['services.description'],
      provider: { '@id': profServiceId },
      serviceType: serviceCatalog.map(s => s.name),
      areaServed: serviceAreas,
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: dict['services.label'],
        itemListElement: serviceCatalog.map(s => ({
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: s.name,
            description: s.description
          }
        }))
      }
    },
    {
      '@type': 'ItemList',
      name: dict['portfolio.title'],
      numberOfItems: projects.length,
      itemListElement: portfolioItems
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqEntries
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs
    }
  ];

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
};

const renderPage = locale => {
  const dict = allTranslations[locale.code];
  const canonical = SITE_URL + locale.path;
  const ogImageUrl = `${SITE_URL}/assets/images/og-stackova.jpg`;

  const t = (key, tag = 'span', attrs = '') => `<${tag} data-i18n="${key}"${attrs ? ' ' + attrs : ''}>${dict[key]}</${tag}>`;
  const ids = ['home', 'services', 'why-us', 'portfolio', 'process', 'faq', 'contact'];
  const navkeys = ['home', 'services', 'why', 'portfolio', 'process', 'faq', 'contact'];
  const nav = () => ids.map((id, i) => t('nav.' + navkeys[i], 'a', `href="#${id}"`)).join('');
  const brand = (withTag = false) => `<span class="brand" dir="ltr"><img src="/assets/images/stackova-icon.webp" width="44" height="44" alt="" decoding="async"><span class="brand-text"><span class="brand-word">Stack<span>ova</span></span>${withTag ? t('brand.tagline', 'span', 'class="brand-tagline"') : ''}</span></span>`;
  const sectionLineHeading = (labelKey, cls = '') => `<div class="section-line-heading ${cls}"><span class="heading-line" aria-hidden="true"></span>${t(labelKey, 'h2')}<span class="heading-line" aria-hidden="true"></span></div>`;
  const serviceTypes = ['landing', 'business', 'ecommerce', 'web', 'mobile', 'other'];
  const field = (id, key, type = 'text') => `<label class="field" for="${id}">${t(key)}<input id="${id}" name="${id}" type="${type}" required autocomplete="${id === 'name' ? 'name' : 'off'}" maxlength="${id === 'name' ? 100 : 160}" aria-describedby="${id}-error"><span id="${id}-error" class="field-error" aria-live="polite"></span></label>`;

  const langSwitch = ['ar', 'fr', 'en'].map(code => {
    const target = LOCALES.find(l => l.code === code);
    const active = code === locale.code;
    return `<a href="${target.path}" data-lang="${code}" lang="${code}"${active ? ' aria-current="page"' : ''}>${code.toUpperCase()}</a>`;
  }).join('');

  const hreflangLinks = [
    ...LOCALES.map(l => `<link rel="alternate" hreflang="${l.hreflang}" href="${SITE_URL}${l.path}">`),
    `<link rel="alternate" hreflang="x-default" href="${SITE_URL}/">`
  ].join('');

  const renderProject = project => {
    const isCodAi = project.previewType === 'cod-ai-ui';
    const missing = !project.screenshot && !isCodAi;
    const image = absPath(project.screenshot || 'assets/images/portfolio/screenshot-unavailable.svg');
    const altKey = 'project.' + project.id + '.screenshot';
    const filters = (project.filters || []).join(' ');
    const isFeatured = project.featured === true;
    const heading = project.titleKey
      ? `<bdi data-i18n="${project.titleKey}">${dict[project.titleKey]}</bdi>`
      : `<bdi dir="ltr">${project.name}</bdi>`;
    const featuredBadge = isFeatured
      ? `<span class="featured-badge">${icon('star')}<span data-i18n="portfolio.featuredBadge">${dict['portfolio.featuredBadge']}</span></span>`
      : '';
    const media = isCodAi
      ? `<div class="project-image is-cod-ai">${renderCodAiPreview(project, 'card')}${featuredBadge}</div>`
      : `<div class="project-image ${missing ? 'is-placeholder' : ''}"><img src="${image}" width="${project.imageWidth || 1440}" height="${project.imageHeight || 900}" loading="lazy" decoding="async" alt="${missing ? '' : escapeHtml(dict[altKey])}" ${missing ? '' : 'data-i18n-alt="' + altKey + '"'}>${missing ? t('portfolio.screenshotMissing', 'span', 'class="screenshot-status"') : ''}${featuredBadge}</div>`;
    const chips = isFeatured && Array.isArray(project.highlights)
      ? `<div class="project-highlights">${project.highlights.slice(0, 4).map(h => `<span>${h}</span>`).join('')}</div>`
      : '';
    return `<article class="project-card reveal${isFeatured ? ' is-featured' : ''}" data-project="${project.id}" data-categories="${filters}" aria-labelledby="project-name-${project.id}">${media}<div class="project-content">${t(project.category, 'span', 'class="project-category"')}<h3 class="project-title" id="project-name-${project.id}">${heading}</h3>${t('project.' + project.id + '.description', 'p')}${chips}<a class="project-link" href="${project.url}" target="_blank" rel="noopener noreferrer" aria-labelledby="project-preview-${project.id} project-name-${project.id} portfolio-new-tab">${t('portfolio.view', 'span', 'id="project-preview-' + project.id + '"')}${icon('external')}</a></div></article>`;
  };

  const renderSlide = (project, index) => {
    const isCodAi = project.previewType === 'cod-ai-ui';
    const missing = !project.screenshot && !isCodAi;
    const image = absPath(project.screenshot || 'assets/images/portfolio/screenshot-unavailable.svg');
    const altKey = 'project.' + project.id + '.screenshot';
    const isFeatured = project.featured === true;
    const heading = project.titleKey
      ? `<bdi data-i18n="${project.titleKey}">${dict[project.titleKey]}</bdi>`
      : `<bdi dir="ltr">${project.name}</bdi>`;
    const featuredBadge = isFeatured
      ? `<span class="featured-badge is-slide">${icon('star')}<span data-i18n="portfolio.featuredBadge">${dict['portfolio.featuredBadge']}</span></span>`
      : '';
    const media = isCodAi
      ? `<div class="cf-media is-cod-ai">${renderCodAiPreview(project, 'slide')}<div class="cf-scrim is-soft" aria-hidden="true"></div>${featuredBadge}</div>`
      : `<div class="cf-media ${missing ? 'is-placeholder' : ''}"><img data-src="${image}" width="${project.imageWidth || 1440}" height="${project.imageHeight || 900}" fetchpriority="low" decoding="async" alt="${missing ? '' : escapeHtml(dict[altKey])}" ${missing ? '' : 'data-i18n-alt="' + altKey + '"'} draggable="false"><div class="cf-scrim" aria-hidden="true"></div>${featuredBadge}</div>`;
    return `<div class="cf-slide${isFeatured ? ' is-featured' : ''}" aria-hidden="${index !== 0}" data-cf-index="${index}" data-project-id="${project.id}"><div class="cf-card">${media}<div class="cf-overlay">${t(project.category, 'span', 'class="cf-category"')}<h3 class="cf-title">${heading}</h3><a class="cf-cta" href="${project.url}" target="_blank" rel="noopener noreferrer">${t('portfolio.view')} ${icon('external')}</a></div></div></div>`;
  };

  const portfolioFilters = [
    ['all', 'portfolio.filter.all'],
    ['ai-saas', 'portfolio.filter.aiSaas'],
    ['ecommerce', 'portfolio.filter.ecommerce'],
    ['landing-pages', 'portfolio.filter.landing'],
    ['restaurants-cafes', 'portfolio.filter.restaurantsCafes'],
    ['services', 'portfolio.filter.services'],
    ['real-estate', 'portfolio.filter.realEstate'],
    ['transport', 'portfolio.filter.transport']
  ].map(([id, key], i) => `<button type="button" class="filter-button" data-filter="${id}" aria-pressed="${i === 0 ? 'true' : 'false'}" data-i18n="${key}">${dict[key]}</button>`).join('');

  const genuineReviews = testimonials.filter(item => item.published === true && item.isDemo !== true);
  const reservedSlots = testimonials.filter(item => item.isDemo === true).slice(0, Math.max(0, 3 - genuineReviews.length));
  const displayTestimonials = [...genuineReviews, ...reservedSlots];
  const averageRating = genuineReviews.length > 0
    ? (genuineReviews.reduce((sum, item) => sum + Math.min(5, Math.max(1, Number(item.rating) || 0)), 0) / genuineReviews.length).toFixed(1)
    : null;

  const renderStars = (rating, isDemo, labelKey, labelText) => {
    const count = isDemo ? 0 : Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
    const stars = Array.from({ length: 5 }, (_, i) => icon('star', `star-icon ${i < count ? 'is-filled' : 'is-empty'}`)).join('');
    return `<div class="testimonial-stars" role="img"${labelKey ? ` data-i18n-aria="${labelKey}"` : ''} aria-label="${escapeHtml(labelText)}">${stars}</div>`;
  };

  const renderTestimonial = item => {
    const isDemo = item.isDemo === true || item.published !== true;
    const rating = Math.min(5, Math.max(1, Number(item.rating) || 5));
    const starsLabel = isDemo ? dict['testimonials.starsLabel'] : `${rating} / 5`;
    const badge = isDemo
      ? t('testimonials.demoBadge', 'span', 'class="testimonial-badge is-demo"')
      : (item.verified === true ? t('testimonials.verifiedBadge', 'span', 'class="testimonial-badge is-verified"') : '');
    const avatar = item.avatar
      ? `<img${item.avatarCrop ? ' class="is-logo-crop"' : ''} src="${absPath(item.avatar)}" width="52" height="52" loading="lazy" decoding="async" alt="${escapeHtml(item.author || dict[item.authorKey] || '')}">`
      : `<span class="avatar-placeholder">${icon('user')}</span>`;
    const author = item.authorKey ? t(item.authorKey, 'div', 'class="testimonial-name"') : `<div class="testimonial-name">${item.author}</div>`;
    const quote = item.quoteKey ? t(item.quoteKey, 'p', 'class="testimonial-quote"') : `<p class="testimonial-quote">${item.quote}</p>`;
    const audio = item.audio
      ? `<div class="testimonial-audio-wrap" data-audio-player><div class="testimonial-audio-header"><span class="testimonial-audio-pill">${icon('whatsapp')}${t('testimonials.audio.badge')}</span></div><audio class="testimonial-audio-element" controls preload="none" src="${absPath(item.audio)}" data-i18n-aria="testimonials.audio.label" aria-label="${escapeHtml(dict['testimonials.audio.label'])}"></audio></div>`
      : '';
    return `<article class="testimonial-card${isDemo ? ' is-placeholder' : ''}" data-testimonial="${item.id}" data-demo="${String(isDemo)}"><div class="testimonial-top">${badge}${icon('quote', 'testimonial-quote-icon')}</div>${quote}${audio}${renderStars(rating, isDemo, isDemo ? 'testimonials.starsLabel' : '', starsLabel)}<div class="testimonial-footer"><div class="testimonial-avatar">${avatar}</div><div class="testimonial-author-info">${author}<div class="testimonial-meta">${t(item.categoryKey, 'span', 'class="testimonial-category"')}</div></div></div></article>`;
  };

  const summaryScore = genuineReviews.length > 0 ? `${averageRating} / 5` : '0 / 5';
  const summaryMeta = genuineReviews.length === 1
    ? dict['testimonials.summary.one']
    : (genuineReviews.length > 1 ? dict['testimonials.summary.count'].replace('{count}', String(genuineReviews.length)) : dict['testimonials.summary.none']);
  const summaryStars = Array.from({ length: 5 }, () => icon('star', `star-icon ${genuineReviews.length > 0 ? 'is-filled' : ''}`)).join('');

  const realStats = [
    { icon: 'layers', value: String(uniqueProjectsCount), labelKey: 'stats.projects.label', id: 'stat-projects' },
    { icon: 'globe', value: '3', labelKey: 'stats.languages.label', id: 'stat-languages' },
    { icon: 'award', value: averageRating ? `${averageRating}/5` : '—', labelKey: 'stats.rating.label', id: 'stat-rating' }
  ];

  const verificationMeta = googleSiteVerification
    ? `<meta name="google-site-verification" content="${escapeHtml(googleSiteVerification)}">`
    : '';
  const gaMeta = gaMeasurementId
    ? `<meta name="ga-measurement-id" content="${escapeHtml(gaMeasurementId)}">`
    : '';
  const ogAlternates = locale.ogAlternates
    .map(alt => `<meta property="og:locale:alternate" content="${alt}">`)
    .join('');

  // Arabic body copy uses Tajawal, while its headings use Cairo.
  const bodyFont = locale.code === 'ar'
    ? '<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/tajawal-arabic-4255019c1c.woff2" crossorigin>'
    : '';
  const html = `<!doctype html>
<html lang="${locale.code}" dir="${locale.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0066FF"><meta name="robots" content="index, follow, max-image-preview:large"><title>${escapeHtml(dict['meta.title'])}</title><meta name="description" content="${escapeHtml(dict['meta.description'])}">${verificationMeta}${gaMeta}<link rel="canonical" href="${canonical}">${hreflangLinks}<meta property="og:type" content="website"><meta property="og:site_name" content="Stackova"><meta property="og:url" content="${canonical}"><meta property="og:locale" content="${locale.ogLocale}">${ogAlternates}<meta property="og:title" content="${escapeHtml(dict['meta.title'])}"><meta property="og:description" content="${escapeHtml(dict['meta.description'])}"><meta property="og:image" content="${ogImageUrl}"><meta property="og:image:secure_url" content="${ogImageUrl}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${escapeHtml(dict['seo.ogAlt'])}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escapeHtml(dict['meta.title'])}"><meta name="twitter:description" content="${escapeHtml(dict['meta.description'])}"><meta name="twitter:image" content="${ogImageUrl}"><meta name="twitter:image:alt" content="${escapeHtml(dict['seo.ogAlt'])}"><link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/assets/images/stackova-icon.png"><link rel="preload" as="font" type="font/woff2" href="${locale.preloadFont}" crossorigin>${bodyFont}<link rel="preload" as="image" type="image/webp" imagesrcset="${portraitSources}" imagesizes="${portraitSizes}" fetchpriority="high"><link rel="preload" as="style" href="/css/sections.min.css" fetchpriority="low"><style>${critical}</style><script src="/js/translations.js" defer></script><script src="/js/config.js" defer></script><script src="/js/analytics.js" defer></script><script src="/js/main.js" defer></script><script src="/js/portfolio.js" defer fetchpriority="low"></script><script src="/js/testimonials.js" defer fetchpriority="low"></script><script src="/js/contact.js" defer fetchpriority="low"></script></head>
<body>${t('skip', 'a', 'class="skip-link" href="#main"')}<svg class="svg-defs" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>${Object.entries(symbols).map(([name, body]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${body}</symbol>`).join('')}</defs></svg>

<header class="site-header"><div class="container header-inner"><a class="brand-link" href="#home" aria-label="Stackova">${brand(true)}</a><nav id="navigation" class="navigation" aria-label="${escapeHtml(dict['nav.label'])}" data-i18n-aria="nav.label">${nav()}</nav><div class="header-actions"><div class="language-switch" role="group" data-i18n-aria="languages" aria-label="${escapeHtml(dict.languages)}">${langSwitch}</div><button class="menu-button icon-button" type="button" aria-controls="navigation" aria-expanded="false" data-i18n-aria="nav.menu" aria-label="${escapeHtml(dict['nav.menu'])}">${icon('menu')}</button></div></div></header>

<main id="main">
  <section id="home" class="hero">
    <div class="hero-waves" aria-hidden="true"></div>
    <div class="container hero-shell">
      <div class="hero-grid">
        <div class="hero-copy">
          <span class="eyebrow hero-eyebrow">${icon('rocket')}${t('hero.badge')}</span>
          <h1>${t('hero.title')}<br><span class="hero-highlight" data-i18n="hero.highlight">${dict['hero.highlight']}</span></h1>
          ${t('hero.description', 'p', 'class="hero-description"')}
          <div class="hero-buttons desktop-hero-buttons">
            <a class="button button-primary" href="#contact">${icon('rocket')}${t('hero.quote')}</a>
            <a class="button button-outline whatsapp-link" target="_blank" rel="noopener noreferrer" href="https://wa.me/${phone}">${icon('whatsapp')}${t('hero.whatsapp')}</a>
          </div>
        </div>
        <div class="hero-visual">
          <div class="portrait-blob" aria-hidden="true"></div>
          <picture class="portrait-source">
            <source type="image/webp" srcset="${portraitSources}" sizes="${portraitSizes}">
            <img class="founder" src="/assets/images/founder.png" width="720" height="900" fetchpriority="high" decoding="async" data-i18n-alt="hero.alt" alt="${escapeHtml(dict['hero.alt'])}">
          </picture>
          <span class="floating-tech tech-chip-1" aria-hidden="true">${icon('code')}</span>
          <span class="floating-tech tech-chip-2" aria-hidden="true">${icon('layers')}</span>
          <span class="floating-tech tech-chip-3" aria-hidden="true">${icon('shield')}</span>
        </div>
      </div>

      <div class="hero-pills">
        <span class="hero-pill">${icon('pencil')}${t('hero.pill.1')}</span>
        <span class="hero-pill">${icon('bolt')}${t('hero.pill.2')}</span>
        <span class="hero-pill">${icon('shield')}${t('hero.pill.3')}</span>
      </div>

      <div class="stats-bar" role="region" data-i18n-aria="stats.label" aria-label="${escapeHtml(dict['stats.label'])}">
        ${realStats.map(s => `<div class="stat-item">${icon(s.icon)}<strong class="stat-value" id="${s.id}" dir="ltr">${s.value}</strong>${t(s.labelKey, 'span', 'class="stat-label"')}</div>`).join('')}
      </div>

      <div class="hero-buttons mobile-hero-buttons">
        <a class="button button-primary" href="#contact">${icon('rocket')}${t('hero.quote')}</a>
        <a class="button button-outline whatsapp-link" target="_blank" rel="noopener noreferrer" href="https://wa.me/${phone}">${icon('whatsapp')}${t('hero.whatsapp')}</a>
      </div>
    </div>
  </section>

  <section id="services" class="section container reveal">
    <div class="section-heading">
      ${t('services.label', 'span', 'class="eyebrow"')}
      ${t('services.title', 'h2')}
    </div>
    <div class="services-grid">
      <a class="service-card" href="#contact" data-service="landing">
        <div class="service-copy">${t('service.landing', 'h3')}${t('service.landing.description', 'p')}</div>
        <span class="service-icon-box">${icon('laptop')}</span>
      </a>
      <a class="service-card" href="#contact" data-service="ecommerce">
        <div class="service-copy">${t('service.ecommerce', 'h3')}${t('service.ecommerce.description', 'p')}</div>
        <span class="service-icon-box">${icon('cart')}</span>
      </a>
      <a class="service-card" href="#contact" data-service="web">
        <div class="service-copy">${t('service.custom', 'h3')}${t('service.custom.description', 'p')}</div>
        <span class="service-icon-box">${icon('code')}</span>
      </a>
      <a class="service-card" href="#portfolio" data-portfolio-filter="restaurants-cafes">
        <div class="service-copy">${t('service.digitalMenu', 'h3')}${t('service.digitalMenu.description', 'p')}</div>
        <span class="service-icon-box">${icon('qr')}</span>
      </a>
    </div>
  </section>

  <section id="technologies" class="section container reveal" aria-labelledby="tech-heading">
    <div class="tech-banner">
      <div class="tech-banner-intro">
        ${techLaptopSvg}
        ${t('tech.title', 'h2', 'id="tech-heading" class="tech-title"')}
      </div>
      <div class="tech-marquee" role="region" data-i18n-aria="tech.label" aria-label="${escapeHtml(dict['tech.label'])}">
        <div class="tech-track">
          ${techIcons.map(item => renderTechTile(item, false)).join('')}
          ${techIcons.map(item => renderTechTile(item, true)).join('')}
        </div>
      </div>
    </div>
  </section>

  <section id="why-us" class="section container why-section reveal">
    ${sectionLineHeading('why.title')}
    <div class="why-strip">
      <article class="why-item">${icon('shield')}${t('why.1', 'h3')}</article>
      <article class="why-item">${icon('grid')}${t('why.2', 'h3')}</article>
      <article class="why-item">${icon('bolt')}${t('why.3', 'h3')}</article>
      <article class="why-item">${icon('headset')}${t('why.4', 'h3')}</article>
    </div>
  </section>

  <link rel="stylesheet" href="/css/sections.min.css">
  <section id="portfolio" class="section portfolio-section reveal">
    <div class="container">
      <div class="portfolio-heading">
        <div class="portfolio-title-pill">
          <span class="burst burst-start" aria-hidden="true"></span>
          ${icon('layers', 'portfolio-title-icon')}
          ${t('portfolio.title', 'h2')}
          <span class="burst burst-end" aria-hidden="true"></span>
        </div>
        ${t('portfolio.description', 'p', 'class="portfolio-subtitle"')}
      </div>
    </div>

    <div class="coverflow-wrap" role="region" data-i18n-aria="portfolio.carouselLabel" aria-label="${escapeHtml(dict['portfolio.carouselLabel'])}">
      <button type="button" class="cf-arrow cf-prev" data-i18n-aria="portfolio.prev" aria-label="${escapeHtml(dict['portfolio.prev'])}">${icon('chevron-left')}</button>
      <div class="cf-stage" tabindex="0">
        <div class="cf-track">
          ${projects.map(renderSlide).join('')}
        </div>
      </div>
      <button type="button" class="cf-arrow cf-next" data-i18n-aria="portfolio.next" aria-label="${escapeHtml(dict['portfolio.next'])}">${icon('chevron-right')}</button>
    </div>

    <div class="cf-pagination">
      <div class="cf-dots" role="tablist" data-i18n-aria="portfolio.carouselLabel" aria-label="${escapeHtml(dict['portfolio.carouselLabel'])}">
        ${projects.map((p, idx) => `<button type="button" class="cf-dot" role="tab" data-cf-dot="${idx}" aria-selected="${idx === 0 ? 'true' : 'false'}" aria-label="${escapeHtml(dict['portfolio.slideLabel'] + ' ' + p.name)}"></button>`).join('')}
      </div>
      <span id="cf-counter" class="cf-counter" dir="ltr" aria-live="polite">1 / ${projects.length}</span>
    </div>

    <div class="container portfolio-gallery-action">
      <button type="button" id="portfolio-toggle" class="button button-primary portfolio-all-btn" aria-expanded="false" aria-controls="portfolio-gallery-panel">
        <span class="portfolio-toggle-label" data-i18n="portfolio.viewAll">${dict['portfolio.viewAll']}</span>
        ${icon('grid')}
      </button>
    </div>

    <div class="container portfolio-gallery-panel" id="portfolio-gallery-panel" hidden>
      <div class="portfolio-filters" role="group" data-i18n-aria="portfolio.filter.label" aria-label="${escapeHtml(dict['portfolio.filter.label'])}">${portfolioFilters}</div>
      <p id="portfolio-count" class="portfolio-count" aria-live="polite">${dict['portfolio.countAll'].replace('{total}', String(uniqueProjectsCount))}</p>
      ${t('portfolio.newTab', 'span', 'id="portfolio-new-tab" class="portfolio-sr-only"')}
      <div class="portfolio-grid">${projects.map(renderProject).join('')}</div>
    </div>
  </section>

  <section id="testimonials" class="section container testimonials-section reveal">
    ${sectionLineHeading('testimonials.title')}
    <div class="testimonials-summary" aria-live="polite">
      <span class="testimonials-summary-stars" aria-hidden="true">${summaryStars}</span>
      <span class="testimonials-summary-score">${summaryScore}</span>
      <span class="testimonials-summary-meta">${summaryMeta}</span>
    </div>
    <div class="testimonials-carousel">
      <div class="testimonials-viewport">
        <div class="testimonials-track" data-count="${displayTestimonials.length}">
          ${displayTestimonials.map(renderTestimonial).join('')}
        </div>
      </div>
      <div class="testimonials-controls" role="group" data-i18n-aria="testimonials.controlsLabel" aria-label="${escapeHtml(dict['testimonials.controlsLabel'])}">
        <button type="button" class="testimonial-nav testimonial-prev" data-i18n-aria="testimonials.prev" aria-label="${escapeHtml(dict['testimonials.prev'])}" disabled>${icon('chevron')}</button>
        <div class="testimonials-dots"></div>
        <button type="button" class="testimonial-nav testimonial-next" data-i18n-aria="testimonials.next" aria-label="${escapeHtml(dict['testimonials.next'])}">${icon('chevron')}</button>
      </div>
    </div>
  </section>

  <section id="process" class="section container process-section reveal">
    ${sectionLineHeading('process.title')}
    <ol class="process-grid">
      <li class="process-card"><span class="step-badge">01</span>${icon('message')}<div>${t('process.1', 'h3')}${t('process.1b', 'p')}</div></li>
      <li class="process-card"><span class="step-badge">02</span>${icon('pencil')}<div>${t('process.2', 'h3')}${t('process.2b', 'p')}</div></li>
      <li class="process-card"><span class="step-badge">03</span>${icon('code')}<div>${t('process.3', 'h3')}${t('process.3b', 'p')}</div></li>
      <li class="process-card"><span class="step-badge">04</span>${icon('calendar')}<div>${t('process.4', 'h3')}${t('process.4b', 'p')}</div></li>
    </ol>
  </section>

  <div class="container bottom-grid">
    <section id="faq" class="faq-section reveal">
      <div class="section-heading">
        ${t('faq.label', 'span', 'class="eyebrow"')}
        ${t('faq.title', 'h2')}
      </div>
      <div class="faq-list">
        ${['clock', 'cart', 'database', 'search'].map((x, i) => `<article class="faq-item"><h3><button type="button" id="faq-button-${i}" aria-expanded="false" aria-controls="faq-panel-${i}">${icon(x)}${t('faq.' + (i + 1))}${icon('chevron', 'faq-chevron')}</button></h3><div class="faq-answer" id="faq-panel-${i}" role="region" aria-labelledby="faq-button-${i}" inert><div>${t('faq.' + (i + 1) + 'b', 'p')}</div></div></article>`).join('')}
      </div>
    </section>

    <section id="contact" class="contact-card reveal">
      <div class="contact-heading">${icon('mail')}<div>${t('contact.title', 'h2')}${t('contact.description', 'p')}</div></div>
      <form id="quote-form" novalidate>
        <div class="form-row">${field('name', 'form.name')}${field('contact-detail', 'form.contact')}</div>
        <div class="form-row">
          <label class="field" for="project-type">${t('form.type')}<select id="project-type" name="type" required aria-describedby="project-type-error"><option value="" data-i18n="form.choose">${dict['form.choose']}</option>${serviceTypes.map(x => t('service.' + x, 'option', `value="${x}"`)).join('')}</select><span id="project-type-error" class="field-error" aria-live="polite"></span></label>
          <label class="field" for="budget">${t('form.budget')}<select id="budget" name="budget">${[0, 1, 2, 3, 4].map(n => t('form.budget' + n, 'option', `value="${n}"`)).join('')}</select></label>
        </div>
        <label class="field" for="message">${t('form.message')}<textarea id="message" name="message" rows="3" required maxlength="2000" data-i18n-placeholder="form.placeholder" placeholder="${escapeHtml(dict['form.placeholder'])}" aria-describedby="message-error"></textarea><span id="message-error" class="field-error" aria-live="polite"></span></label>
        <button class="button button-primary submit-button" type="submit">${icon('whatsapp')}${t('form.submit')}</button>
        ${t('form.note', 'p', 'class="form-note"')}
        <p id="form-status" role="status"></p>
        <a id="message-fallback" class="message-fallback" target="_blank" rel="noopener noreferrer" hidden data-i18n="form.open">${dict['form.open']}</a>
      </form>
    </section>
  </div>

  <section class="section container cta-section reveal" aria-labelledby="cta-heading">
    <div class="cta-banner">
      ${ctaRocketSvg}
      <div class="cta-copy">
        ${t('cta.title', 'h2', 'id="cta-heading"')}
        ${t('cta.description', 'p')}
      </div>
      <a class="cta-whatsapp-btn whatsapp-link" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}${t('cta.button')}</a>
    </div>
  </section>
</main>

<footer class="site-footer">
  <div class="container footer-grid">
    <div class="footer-brand-col"><a class="brand-link" href="#home">${brand(true)}</a>${t('footer.description', 'p', 'class="footer-description"')}</div>
    <nav class="footer-nav" aria-label="${escapeHtml(dict['nav.label'])}">${['home', 'services', 'portfolio', 'faq'].map(x => t('nav.' + x, 'a', `href="#${x}"`)).join('')}</nav>
    <div class="footer-contact"><a class="whatsapp-link" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}<bdi dir="ltr">${phoneDisplay}</bdi></a>${t('footer.location', 'p')}</div>
  </div>
  <div class="container copyright">© <span id="year">2026</span> Stackova · ${t('footer.rights')} · <button type="button" class="cookie-prefs-btn" data-consent-open data-i18n="consent.footer">${dict['consent.footer']}</button></div>
</footer>

<a class="floating-whatsapp whatsapp-link" href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer" data-i18n-aria="whatsapp" aria-label="${escapeHtml(dict.whatsapp)}">${icon('whatsapp')}</a>
<script>window.STACKOVA_PROJECTS = ${JSON.stringify(projects).replace(/</g, '\\u003c')};</script><script type="application/ld+json">${buildJsonLd(locale, dict)}</script>
</body></html>`;

  const outPath = path.join(root, locale.outFile);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html);
  console.log(`Built ${locale.outFile} (${canonical})`);
};

for (const locale of LOCALES) renderPage(locale);

// Auto-generate sitemap.xml with only canonical, public, indexable URLs and reciprocal hreflang alternates.
const today = new Date().toISOString().slice(0, 10);
const altLinksXml = [
  ...LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${SITE_URL}${l.path}"/>`),
  `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_URL}/"/>`
].join('\n');

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LOCALES.map(l => `  <url>
    <loc>${SITE_URL}${l.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${l.code === 'fr' ? '1.0' : '0.9'}</priority>
${altLinksXml}
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(root, 'sitemap.xml'), sitemapXml);
console.log('Built sitemap.xml');

// Auto-generate robots.txt referencing the official canonical sitemap.
const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(path.join(root, 'robots.txt'), robotsTxt);
console.log('Built robots.txt');

// Publish only public website files; server.js and development tools are not assets.
// Pinning a static output also prevents an inferred SPA/Express framework fallback.
const output = path.join(root, 'dist');
fs.mkdirSync(output, { recursive: true });
for (const entry of ['index.html', '404.html', 'ar', 'en', 'assets', 'public', 'css', 'js', 'favicon.ico', 'robots.txt', 'sitemap.xml']) {
  fs.cpSync(path.join(root, entry), path.join(output, entry), { recursive: true });
}
console.log('Built dist/ (public static files only)');
