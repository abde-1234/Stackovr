(() => {
  const root = document.documentElement;
  const menu = document.querySelector('.menu-button');
  const navigation = document.querySelector('.navigation');
  const pathLang = /^\/ar(?:\/|$)/.test(location.pathname) ? 'ar' : (/^\/en(?:\/|$)/.test(location.pathname) ? 'en' : null);
  const initialLang = pathLang || (window.translations[root.lang] ? root.lang : 'fr');
  window.currentLanguage = initialLang;
  window.t = key => window.translations[window.currentLanguage][key] || key;
  const track = (name, params) => {
    if (window.STACKOVA_ANALYTICS && typeof window.STACKOVA_ANALYTICS.track === 'function') {
      window.STACKOVA_ANALYTICS.track(name, params);
    }
  };
  function closeMenu(returnFocus = false) {
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', t('nav.menu'));
    const use = menu.querySelector('use');
    if (use) use.setAttribute('href', '#i-menu');
    navigation.classList.remove('is-open');
    if (returnFocus) menu.focus();
  }
  window.setLanguage = lang => {
    if (!window.translations[lang]) return;
    const previous = window.currentLanguage;
    window.currentLanguage = lang;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
    for (const [data,attr] of [['i18nAria','aria-label'],['i18nAlt','alt'],['i18nPlaceholder','placeholder']]) {
      document.querySelectorAll(`[data-${data.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}]`).forEach(el=>el.setAttribute(attr,t(el.dataset[data])));
    }
    document.title = t('meta.title');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = t('meta.description');
    for (const prefix of ['og','twitter']) {
      for (const type of ['title','description']) {
        const meta = document.querySelector(`meta[${prefix==='og'?'property':'name'}="${prefix}:${type}"]`);
        if (meta) meta.content = t('meta.'+type);
      }
    }
    document.querySelectorAll('[data-lang]').forEach(el => {
      const active = el.dataset.lang === lang;
      if (el.tagName === 'A') {
        if (active) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      } else {
        el.setAttribute('aria-pressed', String(active));
      }
    });
    try { localStorage.setItem('stackova-language', lang); } catch { /* File mode/private browsing may disallow storage. */ }
    closeMenu();
    if (previous !== lang) track('language_change', { from: previous, to: lang, lang });
    document.dispatchEvent(new CustomEvent('languagechange'));
  };
  document.querySelectorAll('[data-lang]').forEach(el => el.addEventListener('click', e => {
    const targetLang = el.dataset.lang;
    if (el.tagName === 'A' && location.protocol !== 'file:') {
      if (targetLang === window.currentLanguage) {
        e.preventDefault();
        return;
      }
      try { localStorage.setItem('stackova-language', targetLang); } catch {}
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        track('language_change', { from: window.currentLanguage, to: targetLang, lang: targetLang });
      } else {
        window.STACKOVA_ANALYTICS?.languageNavigation(window.currentLanguage, targetLang);
      }
      return;
    }
    e.preventDefault();
    setLanguage(targetLang);
  }));
  menu.addEventListener('click',()=>{
    const open=menu.getAttribute('aria-expanded')!=='true';
    menu.setAttribute('aria-expanded',String(open));
    menu.setAttribute('aria-label',t(open?'nav.close':'nav.menu'));
    const use=menu.querySelector('use');
    if(use) use.setAttribute('href',open?'#i-close':'#i-menu');
    navigation.classList.toggle('is-open',open);
  });
  navigation.querySelectorAll('a').forEach(el=>el.addEventListener('click',()=>closeMenu()));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true') closeMenu(true);});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-header')) closeMenu();});
  matchMedia('(min-width: 1101px)').addEventListener('change',()=>closeMenu());
  document.querySelectorAll('[data-service]').forEach(el=>el.addEventListener('click',()=>{
    document.getElementById('project-type').value=el.dataset.service;
    document.getElementById('project-type').dispatchEvent(new Event('change'));
    track('service_click', { service: el.dataset.service, lang: window.currentLanguage });
  }));
  document.querySelectorAll('[data-portfolio-filter]').forEach(el=>el.addEventListener('click',()=>{
    track('service_click', { service: el.dataset.portfolioFilter, lang: window.currentLanguage });
  }));
  document.querySelectorAll('.faq-item button').forEach(button=>button.addEventListener('click',()=>{
    const open=button.getAttribute('aria-expanded')!=='true';
    document.querySelectorAll('.faq-item button').forEach(other=>{
      const expanded=other===button&&open;
      other.setAttribute('aria-expanded',String(expanded));
      const panel=document.getElementById(other.getAttribute('aria-controls'));
      panel.inert=!expanded;
      panel.classList.toggle('is-open',expanded);
    });
  }));
  const header = document.querySelector('.site-header');
  const sections = ['home','services','why-us','portfolio','process','faq','contact']
    .map(id => document.getElementById(id)).filter(Boolean);
  let currentSection;
  const updateScroll = () => {
    let active = 'home';
    if (scrollY > 0) {
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= 160) active = section.id;
      }
    }
    header.classList.toggle('is-scrolled', scrollY > 20);
    if (active === currentSection) return;
    currentSection = active;
    navigation.querySelectorAll('a').forEach(a => {
      if (a.hash === '#' + active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  };
  let ticking = false;
  function scheduleScrollUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      updateScroll();
    });
  }
  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('pageshow', scheduleScrollUpdate);
  navigation.querySelector('a[href="#home"]')?.setAttribute('aria-current', 'location');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Use the browser's first intersection snapshot instead of forcing a layout.
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (isIntersecting || boundingClientRect.bottom <= 0) {
          if (target.classList.contains('will-reveal')) target.classList.add('is-visible');
          observer.unobserve(target);
        } else {
          target.classList.add('will-reveal');
        }
      }
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    const motion = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('motion-paused', !entry.isIntersecting);
    });
    document.querySelectorAll('.hero-visual, .tech-marquee').forEach(el => motion.observe(el));
  }
  document.getElementById('year').textContent=new Date().getFullYear();
})();
