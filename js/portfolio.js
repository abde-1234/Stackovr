// Reusable portfolio project registry, dynamic category filtering, and image error fallback.
// Project links use native anchors and work without JavaScript.
(() => {
  const projects = [
    {
      id: 'clean-dnia',
      title: { fr: 'Clean Dnia', ar: 'Clean Dnia', en: 'Clean Dnia' },
      category: 'portfolio.category.servicesLanding',
      filters: ['landing-pages', 'websites'],
      image: 'public/images/portfolio/clean-dnia.webp',
      url: 'https://clian-dnia.vercel.app/'
    },
    {
      id: 'car-morocco-rental',
      title: { fr: 'Car Morocco Rental', ar: 'Car Morocco Rental', en: 'Car Morocco Rental' },
      category: 'portfolio.category.carRental',
      filters: ['websites'],
      image: 'public/images/portfolio/car-morocco-rental.webp',
      url: 'https://car-morocco-rental.vercel.app/'
    },
    {
      id: 'dental-clinic',
      title: { fr: 'Cabinet Dentaire', ar: 'عيادة طب الأسنان', en: 'Dental Clinic' },
      category: 'portfolio.category.medical',
      filters: ['landing-pages', 'websites'],
      image: 'public/images/portfolio/dental-clinic.webp',
      url: 'https://dental-clinic-zgi2.vercel.app/'
    },
    {
      id: 'sana-dor',
      title: { fr: 'SANA D’OR Café & Restaurant', ar: 'SANA D’OR مقهى ومطعم', en: 'SANA D’OR Café & Restaurant' },
      category: 'portfolio.category.digitalMenu',
      filters: ['digital-menus'],
      image: 'public/images/portfolio/sana-dor.webp',
      url: 'https://sana-dor-digital-menu.vercel.app/'
    },
    {
      id: 'atlas-prestige',
      title: { fr: 'Atlas Prestige Immo', ar: 'أطلس بريستيج للعقارات', en: 'Atlas Prestige Immo' },
      category: 'portfolio.category.realEstate',
      filters: ['real-estate', 'websites'],
      image: 'public/images/portfolio/atlas-prestige.webp',
      url: 'https://atlas-prestige-immo-xch.vercel.app/'
    },
    {
      id: 'juff',
      title: { fr: 'Juff Coffee', ar: 'Juff Coffee', en: 'Juff Coffee' },
      category: 'portfolio.category.cafe',
      filters: ['digital-menus'],
      image: 'public/images/projects/juff-coffee.webp',
      url: 'https://juff-coffee-ma.vercel.app/'
    },
    {
      id: 'embera',
      title: { fr: 'Embera QR Menu', ar: 'Embera QR Menu', en: 'Embera QR Menu' },
      category: 'portfolio.category.restaurant',
      filters: ['digital-menus'],
      image: 'public/images/projects/embera-qr-menu.webp',
      url: 'https://embera-qr-menu.vercel.app/'
    },
    {
      id: 'smart',
      title: { fr: 'Smart QR Menu', ar: 'Smart QR Menu', en: 'Smart QR Menu' },
      category: 'portfolio.category.cafe',
      filters: ['digital-menus'],
      image: 'public/images/projects/smart-qr-menu.webp',
      url: 'https://smart-qr-menu-sandy.vercel.app/'
    },
    {
      id: 'azuria',
      title: { fr: 'Azuria QR Menu', ar: 'Azuria QR Menu', en: 'Azuria QR Menu' },
      category: 'portfolio.category.website',
      filters: ['digital-menus', 'websites'],
      image: 'public/images/projects/azuria-qr-menu.webp',
      url: 'https://azuria-qr-menu.vercel.app/'
    },
    {
      id: 'crispyo',
      title: { fr: 'Crispyo Digital Menu', ar: 'Crispyo Digital Menu', en: 'Crispyo Digital Menu' },
      category: 'portfolio.category.food',
      filters: ['digital-menus'],
      image: 'public/images/projects/crispyo-menu.webp',
      url: 'https://crispyo-menu-digitahhl.vercel.app/'
    }
  ];

  window.STACKOVA_PROJECTS = Object.freeze(projects);
  const projectMap = new Map(projects.map(project => [project.id, project]));

  const filterButtons = Array.from(document.querySelectorAll('#portfolio .filter-button[data-filter]'));
  const cards = Array.from(document.querySelectorAll('#portfolio .project-card[data-project]'));

  function applyFilter(filter) {
    filterButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });
    cards.forEach(card => {
      const entry = projectMap.get(card.dataset.project);
      const categories = entry ? entry.filters : (card.dataset.categories || '').split(/\s+/).filter(Boolean);
      const visible = filter === 'all' || categories.includes(filter);
      card.hidden = !visible;
      if (visible && card.classList.contains('will-reveal')) {
        card.classList.add('is-visible');
      }
    });
  }

  filterButtons.forEach(button => {
    button.addEventListener('click', () => applyFilter(button.dataset.filter));
  });

  document.querySelectorAll('#portfolio .project-image img').forEach(image => {
    const showPlaceholder = () => {
      const preview = image.closest('.project-image');
      if (preview.classList.contains('is-placeholder')) return;
      preview.classList.add('is-placeholder');
      image.src = 'assets/images/portfolio/screenshot-unavailable.svg';
      image.alt = '';
      image.removeAttribute('data-i18n-alt');
      const status = document.createElement('span');
      status.className = 'screenshot-status';
      status.dataset.i18n = 'portfolio.screenshotMissing';
      status.textContent = t('portfolio.screenshotMissing');
      preview.append(status);
    };
    image.addEventListener('error', showPlaceholder, { once: true });
    if (image.complete && image.naturalWidth === 0) showPlaceholder();
  });
})();
