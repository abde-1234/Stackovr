// Reusable testimonials registry, dynamic genuine-review rating calculation, and responsive RTL-aware carousel.
(() => {
  const testimonials = [
    {
      id: 'demo-1',
      published: false,
      isDemo: true,
      verified: false,
      initials: '01',
      avatar: null,
      authorKey: 'testimonials.demo.1.author',
      businessKey: null,
      categoryKey: 'portfolio.category.medical',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.demo.1.quote'
    },
    {
      id: 'demo-2',
      published: false,
      isDemo: true,
      verified: false,
      initials: '02',
      avatar: null,
      authorKey: 'testimonials.demo.2.author',
      businessKey: null,
      categoryKey: 'portfolio.category.digitalMenu',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.demo.2.quote'
    },
    {
      id: 'demo-3',
      published: false,
      isDemo: true,
      verified: false,
      initials: '03',
      avatar: null,
      authorKey: 'testimonials.demo.3.author',
      businessKey: null,
      categoryKey: 'portfolio.category.realEstate',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.demo.3.quote'
    },
    {
      id: 'demo-4',
      published: false,
      isDemo: true,
      verified: false,
      initials: '04',
      avatar: null,
      authorKey: 'testimonials.demo.4.author',
      businessKey: null,
      categoryKey: 'service.business',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.demo.4.quote'
    }
  ];

  function computeRatingSummary(items) {
    const genuine = items.filter(item => item.published === true && item.isDemo !== true);
    const total = genuine.length;
    if (total === 0) {
      return { total: 0, average: null, isDemoOnly: true };
    }
    const clampedSum = genuine.reduce((sum, item) => sum + Math.min(5, Math.max(1, Number(item.rating) || 0)), 0);
    return {
      total,
      average: Number((clampedSum / total).toFixed(1)),
      isDemoOnly: false
    };
  }

  window.STACKOVA_TESTIMONIALS = Object.freeze(testimonials);
  window.STACKOVA_TESTIMONIAL_STATS = Object.freeze(computeRatingSummary(testimonials));

  const section = document.getElementById('testimonials');
  if (!section) return;

  const track = section.querySelector('.testimonials-track');
  const cards = Array.from(section.querySelectorAll('.testimonial-card'));
  const prevBtn = section.querySelector('.testimonial-prev');
  const nextBtn = section.querySelector('.testimonial-next');
  const dotsWrap = section.querySelector('.testimonials-dots');
  const summaryEl = section.querySelector('.testimonials-summary');

  function updateSummaryText() {
    if (!summaryEl) return;
    const stats = window.STACKOVA_TESTIMONIAL_STATS;
    const scoreEl = summaryEl.querySelector('.testimonials-summary-score');
    const metaEl = summaryEl.querySelector('.testimonials-summary-meta');
    if (stats.total === 0) {
      if (scoreEl) scoreEl.textContent = '0 / 5';
      if (metaEl) metaEl.textContent = t('testimonials.summary.none');
    } else {
      if (scoreEl) scoreEl.textContent = `${stats.average} / 5`;
      if (metaEl) metaEl.textContent = t('testimonials.summary.count').replace('{count}', String(stats.total));
    }
  }

  let currentIndex = 0;

  function getCardsPerView() {
    if (window.innerWidth <= 767) return 1;
    if (window.innerWidth <= 1100) return 2;
    return 3;
  }

  function getMaxIndex() {
    return Math.max(0, cards.length - getCardsPerView());
  }

  function renderDots(maxIndex) {
    if (!dotsWrap) return;
    const needed = maxIndex + 1;
    if (dotsWrap.children.length !== needed) {
      dotsWrap.innerHTML = '';
      for (let i = 0; i < needed; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'testimonial-dot';
        dot.dataset.slide = String(i);
        dot.setAttribute('aria-label', `${t('testimonials.dot')} ${i + 1}`);
        dot.addEventListener('click', () => goTo(i));
        dotsWrap.append(dot);
      }
    }
    Array.from(dotsWrap.children).forEach((dot, idx) => {
      dot.setAttribute('aria-pressed', String(idx === currentIndex));
      dot.setAttribute('aria-label', `${t('testimonials.dot')} ${idx + 1}`);
    });
  }

  function updateCarousel() {
    if (!track || cards.length === 0) return;
    const maxIndex = getMaxIndex();
    if (currentIndex > maxIndex) currentIndex = maxIndex;
    if (currentIndex < 0) currentIndex = 0;

    const firstCard = cards[0];
    const gap = parseFloat(getComputedStyle(track).gap) || 0;
    const step = firstCard.getBoundingClientRect().width + gap;
    const isRtl = document.documentElement.dir === 'rtl';
    const offset = (isRtl ? 1 : -1) * currentIndex * step;
    track.style.transform = `translate3d(${offset}px, 0, 0)`;

    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    if (nextBtn) nextBtn.disabled = currentIndex >= maxIndex;
    renderDots(maxIndex);
  }

  function goTo(index) {
    const maxIndex = getMaxIndex();
    currentIndex = Math.max(0, Math.min(maxIndex, index));
    updateCarousel();
  }

  if (prevBtn) prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goTo(currentIndex + 1));

  // Touch swipe support on mobile/tablet
  let touchStartX = null;
  const viewport = section.querySelector('.testimonials-viewport');
  if (viewport) {
    viewport.addEventListener('touchstart', e => {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });
    viewport.addEventListener('touchend', e => {
      if (touchStartX === null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) < 40) return;
      const isRtl = document.documentElement.dir === 'rtl';
      const forward = isRtl ? dx > 0 : dx < 0;
      goTo(currentIndex + (forward ? 1 : -1));
    }, { passive: true });
  }

  window.addEventListener('resize', updateCarousel, { passive: true });
  document.addEventListener('languagechange', () => {
    updateSummaryText();
    updateCarousel();
  });

  updateSummaryText();
  updateCarousel();
})();
