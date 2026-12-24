// Optional, consent-gated GA4 analytics helper.
// Remains completely dormant unless a real G-XXXXXXXXXX ID is configured AND the visitor grants consent.
// Never sends PII (name, email, phone, or free-text message content).
(() => {
  const CONSENT_KEY = 'stackova-analytics-consent';
  const cfg = window.STACKOVA_CONFIG || {};
  const metaEl = document.querySelector('meta[name="ga-measurement-id"]');
  const rawId = String((metaEl && metaEl.content) || cfg.gaMeasurementId || '').trim();
  const measurementId = /^G-[A-Z0-9]+$/.test(rawId) ? rawId : '';
  let loaded = false;

  const ALLOWED_EVENTS = new Set([
    'whatsapp_click',
    'contact_form_submit',
    'project_view',
    'view_all_projects',
    'service_click',
    'language_change'
  ]);

  const ALLOWED_PARAMS = new Set([
    'placement',
    'project_type',
    'budget_range',
    'project_id',
    'source',
    'expanded',
    'service',
    'from',
    'to',
    'lang'
  ]);

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY) || 'pending'; } catch { return 'pending'; }
  }

  function hasConsent() {
    return getConsent() === 'granted';
  }

  function sanitizeParams(params) {
    const clean = {};
    if (!params || typeof params !== 'object') return clean;
    for (const [key, value] of Object.entries(params)) {
      if (!ALLOWED_PARAMS.has(key)) continue;
      if (typeof value === 'boolean' || typeof value === 'number') {
        clean[key] = value;
      } else if (typeof value === 'string') {
        clean[key] = value.slice(0, 64);
      }
    }
    return clean;
  }

  function loadGtag() {
    if (loaded || !measurementId || !hasConsent()) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { anonymize_ip: true });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.append(script);
  }

  function track(eventName, params = {}) {
    if (!ALLOWED_EVENTS.has(eventName)) return;
    if (!measurementId || !hasConsent()) return;
    loadGtag();
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, sanitizeParams(params));
    }
  }

  function grantConsent() {
    try { localStorage.setItem(CONSENT_KEY, 'granted'); } catch { /* Storage unavailable. */ }
    loadGtag();
  }

  function denyConsent() {
    try { localStorage.setItem(CONSENT_KEY, 'denied'); } catch { /* Storage unavailable. */ }
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', { analytics_storage: 'denied' });
    }
  }

  window.STACKOVA_ANALYTICS = Object.freeze({
    enabled: Boolean(measurementId),
    getConsent,
    hasConsent,
    grantConsent,
    denyConsent,
    track
  });

  if (measurementId && hasConsent()) loadGtag();
})();
