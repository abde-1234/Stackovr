(() => {
  const root = document.documentElement;
  const menu = document.querySelector('.menu-button');
  const navigation = document.querySelector('.navigation');
  window.currentLanguage = 'fr';
  window.t = key => window.translations[window.currentLanguage][key] || key;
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
    window.currentLanguage = lang;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n));
    for (const [data,attr] of [['i18nAria','aria-label'],['i18nAlt','alt'],['i18nPlaceholder','placeholder']]) {
      document.querySelectorAll(`[data-${data.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())}]`).forEach(el=>el.setAttribute(attr,t(el.dataset[data])));
    }
    document.title = t('meta.title');
    document.querySelector('meta[name="description"]').content = t('meta.description');
    for (const prefix of ['og','twitter']) for (const type of ['title','description']) document.querySelector(`meta[${prefix==='og'?'property':'name'}="${prefix}:${type}"]`).content=t('meta.'+type);
    document.querySelectorAll('[data-lang]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.lang===lang)));
    try { localStorage.setItem('stackova-language', lang); } catch { /* File mode/private browsing may disallow storage. */ }
    closeMenu();
    document.dispatchEvent(new CustomEvent('languagechange'));
  };
  document.querySelectorAll('[data-lang]').forEach(el=>el.addEventListener('click',()=>setLanguage(el.dataset.lang)));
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
  document.querySelectorAll('[data-service]').forEach(el=>el.addEventListener('click',()=>{document.getElementById('project-type').value=el.dataset.service; document.getElementById('project-type').dispatchEvent(new Event('change'));}));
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
  const updateScroll=()=>{
    document.querySelector('.site-header').classList.toggle('is-scrolled',scrollY>20);
    let active='home';
    for(const id of ['home','services','why-us','portfolio','process','faq','contact']){const el=document.getElementById(id);if(el&&el.getBoundingClientRect().top<=160) active=id;}
    navigation.querySelectorAll('a').forEach(a=>{if(a.hash==='#'+active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  };
  let ticking=false; window.addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(()=>{updateScroll();ticking=false;});ticking=true;}},{passive:true}); updateScroll();
  if('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:0.08});
    document.querySelectorAll('.reveal').forEach(el=>{el.classList.add('will-reveal');observer.observe(el);});
  }
  document.getElementById('year').textContent=new Date().getFullYear();
  let lang='fr'; try{lang=localStorage.getItem('stackova-language')||'fr';}catch{}
  setLanguage(window.translations[lang]?lang:'fr');
})();
