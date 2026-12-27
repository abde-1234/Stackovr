// Consent-gated GA4 analytics helper (Google Consent Mode — Basic Mode).
// Blocks ALL Google Analytics scripts, requests, and cookies until explicit visitor consent.
// Never sends PII (names, emails, phones, WhatsApp links, or message content).
(() => {
  const CONSENT_KEY = 'stackova-analytics-consent';
  const GTAG_SCRIPT_ID = 'stackova-gtag-js';
  const cfg = window.STACKOVA_CONFIG || {};
  const metaEl = document.querySelector('meta[name="ga-measurement-id"]');
  const rawId = String((metaEl && metaEl.content) || cfg.gaMeasurementId || '').trim();
  const measurementId = /^G-[A-Z0-9]+$/.test(rawId) ? rawId : '';
  let loaded = false;
  let pageViewSent = false;
  let sessionConsent = null;

  const ALLOWED_EVENTS = new Set([
    'whatsapp_click',
    'contact_form_submit',
    'project_view',
    'view_all_projects',
    'service_click',
    'language_change',
    'testimonial_play'
  ]);

  const ALLOWED_PARAMS = new Set([
    'placement',
    'project_type',
    'budget_range',
    'project_id',
    'project_name',
    'project_category',
    'source',
    'expanded',
    'service',
    'from',
    'to',
    'lang',
    'testimonial_id',
    'testimonial_category'
  ]);

  const PII_VALUE_PATTERN = /(@|https?:\/\/|wa\.me|\+?\d[\d\s().-]{6,}\d)/i;

  function tr(key, fallback) {
    if (typeof window.t === 'function') {
      const value = window.t(key);
      if (value && value !== key) return value;
    }
    const lang = window.currentLanguage || document.documentElement?.lang || 'fr';
    const dict = (window.translations && (window.translations[lang] || window.translations.fr)) || {};
    return dict[key] || fallback;
  }

  function getConsent() {
    if (sessionConsent !== null) return sessionConsent;
    try {
      const value = localStorage.getItem(CONSENT_KEY);
      if (value === 'granted' || value === 'denied') return value;
      return 'pending';
    } catch {
      return 'pending';
    }
  }

  function hasConsent() {
    return getConsent() === 'granted';
  }

  function cleanLocation() {
    try {
      if (typeof location !== 'undefined' && location.origin && location.pathname) {
        return `${location.origin}${location.pathname}`;
      }
    } catch { /* Ignore */ }
    return '';
  }

  function cleanReferrer() {
    try {
      if (document.referrer) {
        const ref = new URL(document.referrer);
        return `${ref.origin}${ref.pathname}`;
      }
    } catch { /* Ignore invalid or empty referrer */ }
    return '';
  }

  function sanitizeParams(params) {
    const clean = {};
    if (!params || typeof params !== 'object') return clean;
    for (const [key, value] of Object.entries(params)) {
      if (!ALLOWED_PARAMS.has(key)) continue;
      if (typeof value === 'boolean' || typeof value === 'number') {
        clean[key] = value;
      } else if (typeof value === 'string') {
        const trimmed = value.trim().slice(0, 64);
        if (!trimmed || PII_VALUE_PATTERN.test(trimmed)) continue;
        clean[key] = trimmed;
      }
    }
    return clean;
  }

  function clearGaCookies() {
    try {
      if (typeof document.cookie !== 'string' || !document.cookie) return;
      const host = (typeof location !== 'undefined' && location.hostname) || '';
      const domains = ['', host];
      const parts = host.split('.');
      if (parts.length >= 2) {
        domains.push(`.${parts.slice(-2).join('.')}`);
      }
      const names = document.cookie
        .split(';')
        .map(pair => pair.split('=')[0].trim())
        .filter(name => name === '_ga' || name.startsWith('_ga_') || name === '_gid');
      for (const name of names) {
        for (const domain of domains) {
          const domAttr = domain ? `; domain=${domain}` : '';
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domAttr}; SameSite=Lax`;
        }
      }
    } catch { /* Cookie API unavailable */ }
  }

  function loadGtag() {
    if (!measurementId || !hasConsent()) return;
    window[`ga-disable-${measurementId}`] = false;
    if (loaded || document.getElementById(GTAG_SCRIPT_ID)) {
      return;
    }
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('consent', 'update', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    const loc = cleanLocation();
    const ref = cleanReferrer();
    window.gtag('config', measurementId, {
      send_page_view: false,
      anonymize_ip: true,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: loc,
      page_referrer: ref
    });
    if (!pageViewSent) {
      pageViewSent = true;
      window.gtag('event', 'page_view', {
        ...(loc ? { page_location: loc } : {}),
        page_title: document.title || '',
        ...(ref ? { page_referrer: ref } : {}),
        lang: window.currentLanguage || document.documentElement?.lang || 'fr'
      });
    }
    const script = document.createElement('script');
    script.id = GTAG_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.append(script);
  }

  function track(eventName, params = {}) {
    if (!ALLOWED_EVENTS.has(eventName)) return;
    if (!measurementId || !hasConsent()) return;
    if (window[`ga-disable-${measurementId}`] === true) return;
    loadGtag();
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, sanitizeParams(params));
    }
  }

  function grantConsent() {
    sessionConsent = 'granted';
    try { localStorage.setItem(CONSENT_KEY, 'granted'); } catch { /* Storage unavailable */ }
    loadGtag();
    hideBanner();
    closePreferences();
  }

  function denyConsent() {
    sessionConsent = 'denied';
    try { localStorage.setItem(CONSENT_KEY, 'denied'); } catch { /* Storage unavailable */ }
    if (measurementId) window[`ga-disable-${measurementId}`] = true;
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
    }
    clearGaCookies();
    hideBanner();
    closePreferences();
    // Removing a script node cannot stop Google's installed timers/listeners.
    // Disable GA first, then tear down the document on withdrawal.
    if (loaded && typeof location.reload === 'function') location.reload();
  }

  // ===== Accessible, Multilingual Consent Banner & Preferences Dialog =====
  let bannerEl = null;
  let dialogEl = null;
  let analyticsToggleEl = null;
  let lastFocused = null;

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === 'string') el.textContent = text;
    return el;
  }

  function syncUiText() {
    if (bannerEl) {
      bannerEl.setAttribute('aria-label', tr('consent.title', 'Confidentialité et cookies'));
      const title = bannerEl.querySelector('.consent-title');
      const text = bannerEl.querySelector('.consent-text');
      const accept = bannerEl.querySelector('[data-consent-accept]');
      const reject = bannerEl.querySelector('[data-consent-reject]');
      const manage = bannerEl.querySelector('[data-consent-manage]');
      if (title) title.textContent = tr('consent.title', 'Confidentialité');
      if (text) text.textContent = tr('consent.text', 'Nous utilisons Google Analytics uniquement avec votre accord.');
      if (accept) accept.textContent = tr('consent.accept', 'Tout accepter');
      if (reject) reject.textContent = tr('consent.reject', 'Refuser');
      if (manage) manage.textContent = tr('consent.manage', 'Gérer');
    }
    if (dialogEl) {
      dialogEl.setAttribute('aria-label', tr('consent.prefsTitle', 'Préférences de confidentialité'));
      const set = (sel, key, fb) => {
        const node = dialogEl.querySelector(sel);
        if (node) node.textContent = tr(key, fb);
      };
      set('.consent-dialog-title', 'consent.prefsTitle', 'Préférences de confidentialité');
      set('.consent-dialog-intro', 'consent.prefsIntro', 'Choisissez les cookies facultatifs que vous autorisez.');
      set('[data-label-essential]', 'consent.essentialTitle', 'Cookies essentiels');
      set('[data-desc-essential]', 'consent.essentialDesc', 'Indispensables au fonctionnement du site.');
      set('[data-badge-always]', 'consent.alwaysOn', 'Toujours actif');
      set('[data-label-analytics]', 'consent.analyticsTitle', 'Mesure d’audience (GA4)');
      set('[data-desc-analytics]', 'consent.analyticsDesc', 'Statistiques anonymes sans données personnelles.');
      set('[data-label-ads]', 'consent.adsTitle', 'Publicité & ciblage');
      set('[data-desc-ads]', 'consent.adsDesc', 'Désactivé en permanence sur Stackova.');
      set('[data-badge-off]', 'consent.alwaysOff', 'Désactivé');
      set('[data-consent-save]', 'consent.save', 'Enregistrer');
      set('[data-consent-reject-all]', 'consent.reject', 'Refuser');
      set('[data-consent-accept-all]', 'consent.accept', 'Tout accepter');
      const closeBtn = dialogEl.querySelector('.consent-close');
      if (closeBtn) closeBtn.setAttribute('aria-label', tr('consent.close', 'Fermer'));
    }
  }

  function buildBanner() {
    if (bannerEl || !document.body) return bannerEl;
    const wrap = make('aside', 'consent-banner');
    wrap.id = 'consent-banner';
    wrap.setAttribute('role', 'region');
    wrap.hidden = true;

    const copy = make('div', 'consent-copy');
    const title = make('strong', 'consent-title');
    const text = make('p', 'consent-text');
    copy.append(title, text);

    const actions = make('div', 'consent-actions');
    const acceptBtn = make('button', 'consent-btn consent-btn-primary');
    acceptBtn.type = 'button';
    acceptBtn.setAttribute('data-consent-accept', '');
    acceptBtn.addEventListener('click', grantConsent);

    const rejectBtn = make('button', 'consent-btn consent-btn-secondary');
    rejectBtn.type = 'button';
    rejectBtn.setAttribute('data-consent-reject', '');
    rejectBtn.addEventListener('click', denyConsent);

    const manageBtn = make('button', 'consent-btn consent-btn-link');
    manageBtn.type = 'button';
    manageBtn.setAttribute('data-consent-manage', '');
    manageBtn.addEventListener('click', () => openPreferences(manageBtn));

    actions.append(acceptBtn, rejectBtn, manageBtn);
    wrap.append(copy, actions);
    document.body.append(wrap);
    bannerEl = wrap;
    syncUiText();
    return bannerEl;
  }

  function buildPreferences() {
    if (dialogEl || !document.body) return dialogEl;
    const backdrop = make('div', 'consent-backdrop');
    backdrop.id = 'consent-preferences';
    backdrop.hidden = true;

    const panel = make('div', 'consent-dialog');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');

    const header = make('div', 'consent-dialog-header');
    const title = make('h2', 'consent-dialog-title');
    const closeBtn = make('button', 'consent-close', '×');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closePreferences);
    header.append(title, closeBtn);

    const intro = make('p', 'consent-dialog-intro');

    const list = make('div', 'consent-options');

    const makeRow = (labelAttr, descAttr, control) => {
      const row = make('div', 'consent-option');
      const info = make('div', 'consent-option-info');
      const lbl = make('strong', 'consent-option-title');
      lbl.setAttribute(labelAttr, '');
      const dsc = make('span', 'consent-option-desc');
      dsc.setAttribute(descAttr, '');
      info.append(lbl, dsc);
      row.append(info, control);
      return row;
    };

    const alwaysBadge = make('span', 'consent-pill is-on');
    alwaysBadge.setAttribute('data-badge-always', '');

    const switchLabel = make('label', 'consent-switch');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'consent-analytics-toggle';
    checkbox.setAttribute('aria-labelledby', 'consent-analytics-label');
    const slider = make('span', 'consent-slider');
    switchLabel.append(checkbox, slider);
    analyticsToggleEl = checkbox;

    const offBadge = make('span', 'consent-pill is-off');
    offBadge.setAttribute('data-badge-off', '');

    list.append(
      makeRow('data-label-essential', 'data-desc-essential', alwaysBadge),
      makeRow('data-label-analytics', 'data-desc-analytics', switchLabel),
      makeRow('data-label-ads', 'data-desc-ads', offBadge)
    );
    list.querySelector('[data-label-analytics]').id = 'consent-analytics-label';

    const footer = make('div', 'consent-dialog-actions');
    const saveBtn = make('button', 'consent-btn consent-btn-primary');
    saveBtn.type = 'button';
    saveBtn.setAttribute('data-consent-save', '');
    saveBtn.addEventListener('click', () => {
      if (analyticsToggleEl && analyticsToggleEl.checked) grantConsent();
      else denyConsent();
    });

    const rejectAllBtn = make('button', 'consent-btn consent-btn-secondary');
    rejectAllBtn.type = 'button';
    rejectAllBtn.setAttribute('data-consent-reject-all', '');
    rejectAllBtn.addEventListener('click', denyConsent);

    const acceptAllBtn = make('button', 'consent-btn consent-btn-link');
    acceptAllBtn.type = 'button';
    acceptAllBtn.setAttribute('data-consent-accept-all', '');
    acceptAllBtn.addEventListener('click', grantConsent);

    footer.append(saveBtn, rejectAllBtn, acceptAllBtn);
    panel.append(header, intro, list, footer);
    backdrop.append(panel);

    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closePreferences();
    });

    document.body.append(backdrop);
    dialogEl = backdrop;
    syncUiText();
    return dialogEl;
  }

  function showBanner() {
    if (!measurementId) return;
    const el = buildBanner();
    if (!el) return;
    syncUiText();
    el.hidden = false;
  }

  function hideBanner() {
    if (bannerEl) bannerEl.hidden = true;
  }

  function openPreferences(trigger = null) {
    if (!measurementId) return;
    lastFocused = trigger || document.activeElement || null;
    const el = buildPreferences();
    if (!el) return;
    if (analyticsToggleEl) analyticsToggleEl.checked = hasConsent();
    syncUiText();
    el.hidden = false;
    const closeBtn = el.querySelector('.consent-close');
    if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
  }

  function closePreferences() {
    if (!dialogEl || dialogEl.hidden) return;
    dialogEl.hidden = true;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
      lastFocused = null;
    }
  }

  function initUi() {
    if (!measurementId) return;
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('[data-consent-open]').forEach(btn => {
        btn.addEventListener('click', () => openPreferences(btn));
      });
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && dialogEl && !dialogEl.hidden) closePreferences();
        if (e.key === 'Tab' && dialogEl && !dialogEl.hidden) {
          const focusable = Array.from(dialogEl.querySelectorAll('button, input')).filter(el => !el.disabled);
          const first = focusable[0];
          const last = focusable.at(-1);
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
      document.addEventListener('languagechange', syncUiText);
    }
    if (getConsent() === 'pending') showBanner();
  }

  window.STACKOVA_ANALYTICS = Object.freeze({
    enabled: Boolean(measurementId),
    measurementId,
    getConsent,
    hasConsent,
    grantConsent,
    denyConsent,
    openPreferences,
    closePreferences,
    track
  });

  // Strict Basic Consent Mode: only load gtag if a valid ID is configured AND explicit consent was already granted.
  if (measurementId && hasConsent()) loadGtag();
  else {
    if (measurementId) window[`ga-disable-${measurementId}`] = true;
    clearGaCookies();
  }
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('storage', event => {
      if (event.key !== CONSENT_KEY && event.key !== null) return;
      sessionConsent = null;
      if (!hasConsent()) {
        if (measurementId) window[`ga-disable-${measurementId}`] = true;
        clearGaCookies();
        if (loaded && typeof location.reload === 'function') location.reload();
        else if (getConsent() === 'pending') showBanner();
        else hideBanner();
      } else {
        loadGtag();
        hideBanner();
      }
    });
  }
  if (typeof document.body !== 'undefined' && document.body) {
    initUi();
  } else if (typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', initUi);
  }
})();
