// 3D circular Coverflow portfolio carousel + full filterable project gallery.
// Single source of truth: window.STACKOVA_PROJECTS (injected from assets/projects.json at build time).
(() => {
  const projects = Array.isArray(window.STACKOVA_PROJECTS) ? window.STACKOVA_PROJECTS : [];
  const projectMap = new Map(projects.map(project => [project.id, project]));
  const uniqueCount = new Set(projects.map(p => p.url)).size;

  // Keep Hero stats counter synchronized with the real unique project count.
  const statProjects = document.getElementById('stat-projects');
  if (statProjects && uniqueCount > 0) {
    statProjects.textContent = String(uniqueCount);
  }

  // ===== 3D Coverflow Carousel =====
  const stage = document.querySelector('#portfolio .cf-stage');
  const slides = Array.from(document.querySelectorAll('#portfolio .cf-slide'));
  const dotsWrap = document.querySelector('#portfolio .cf-dots');
  const dots = Array.from(document.querySelectorAll('#portfolio .cf-dot'));
  const counterEl = document.getElementById('cf-counter');
  const prevBtn = document.querySelector('#portfolio .cf-prev');
  const nextBtn = document.querySelector('#portfolio .cf-next');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const total = slides.length;
  // Center featured STACKOVR COD AI on initial load (index 0 in priority order).
  let active = slides.findIndex(s => s.dataset.projectId === 'stackovr-cod-ai');
  if (active < 0) active = 0;

  let autoplayTimer = null;
  let nearStage = !('IntersectionObserver' in window);
  let onScreen = nearStage;
  let isInteracting = false;
  let pointerStartX = null;
  let pointerDeltaX = 0;
  let dragged = false;

  function shortestOffset(index, current, count) {
    let diff = index - current;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  }

  function layoutSlides() {
    if (!stage || total === 0 || !nearStage) return;
    const width = stage.clientWidth || 390;
    const dot = dots[active];
    const dotLeft = dotsWrap && dot
      ? dot.offsetLeft - dotsWrap.clientWidth / 2 + dot.clientWidth / 2
      : null;
    const isMobile = width < 768;
    const isTablet = width >= 768 && width < 1024;
    const stepX = isMobile ? Math.round(width * 0.43) : isTablet ? 245 : 285;
    const outerX = isMobile ? Math.round(width * 0.78) : isTablet ? 430 : 510;

    slides.forEach((slide, idx) => {
      const diff = shortestOffset(idx, active, total);
      const abs = Math.abs(diff);
      // Two neighbours are visible on each side, one more is next in line.
      slide.classList.toggle('is-near', abs <= 3);
      if (nearStage && abs <= 3) {
        const image = slide.querySelector('img[data-src]');
        if (image) {
          image.src = image.dataset.src;
          image.removeAttribute('data-src');
        }
      }

      slide.classList.toggle('is-active', diff === 0);
      slide.classList.toggle('is-visible', abs <= 2);
      slide.setAttribute('aria-hidden', String(diff !== 0));

      if (diff === 0) {
        slide.style.zIndex = '5';
        slide.style.opacity = '1';
        slide.style.filter = 'none';
        slide.style.transform = 'translate(-50%, -50%) translateX(0px) translateZ(60px) rotateY(0deg) scale(1)';
      } else if (abs === 1) {
        const dir = diff > 0 ? 1 : -1;
        slide.style.zIndex = '4';
        slide.style.opacity = '0.96';
        slide.style.filter = 'brightness(0.95)';
        slide.style.transform = `translate(-50%, -50%) translateX(${dir * stepX}px) translateZ(-40px) rotateY(${dir * -15}deg) scale(0.82)`;
      } else if (abs === 2 && !isMobile) {
        const dir = diff > 0 ? 1 : -1;
        slide.style.zIndex = '2';
        slide.style.opacity = '0.45';
        slide.style.filter = 'brightness(0.88)';
        slide.style.transform = `translate(-50%, -50%) translateX(${dir * outerX}px) translateZ(-120px) rotateY(${dir * -24}deg) scale(0.68)`;
      } else {
        const dir = diff > 0 ? 1 : -1;
        slide.style.zIndex = '1';
        slide.style.opacity = '0';
        slide.style.filter = 'none';
        slide.style.transform = `translate(-50%, -50%) translateX(${dir * (outerX + 100)}px) translateZ(-180px) rotateY(${dir * -28}deg) scale(0.6)`;
      }
    });

    dots.forEach((dot, idx) => {
      dot.setAttribute('aria-selected', String(idx === active));
    });

    if (counterEl) {
      counterEl.textContent = `${active + 1} / ${total}`;
    }

    if (dotLeft !== null) {
      dotsWrap.scrollTo({ left: Math.max(0, dotLeft), behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }

  function goToSlide(index) {
    if (total === 0) return;
    nearStage = true;
    active = ((index % total) + total) % total;
    layoutSlides();
  }

  function step(delta) {
    goToSlide(active + delta);
  }

  function stopAutoplay() {
    if (autoplayTimer) {
      clearInterval(autoplayTimer);
      autoplayTimer = null;
    }
  }

  function startAutoplay() {
    stopAutoplay();
    if (!onScreen || document.hidden || reducedMotion || isInteracting || total <= 1) return;
    autoplayTimer = setInterval(() => step(1), 4000);
  }

  function pauseTemporarily() {
    stopAutoplay();
    clearTimeout(pauseTemporarily._t);
    pauseTemporarily._t = setTimeout(() => {
      isInteracting = false;
      startAutoplay();
    }, 5500);
  }

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      isInteracting = true;
      step(-1);
      pauseTemporarily();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      isInteracting = true;
      step(1);
      pauseTemporarily();
    });
  }

  dots.forEach((dot, idx) => {
    dot.addEventListener('click', () => {
      isInteracting = true;
      goToSlide(idx);
      pauseTemporarily();
    });
  });

  slides.forEach((slide, idx) => {
    slide.addEventListener('click', e => {
      if (dragged) {
        e.preventDefault();
        return;
      }
      if (idx !== active) {
        e.preventDefault();
        isInteracting = true;
        goToSlide(idx);
        pauseTemporarily();
      }
    });
  });

  if (stage) {
    stage.addEventListener('pointerenter', () => {
      isInteracting = true;
      stopAutoplay();
    });
    stage.addEventListener('pointerleave', () => {
      isInteracting = false;
      startAutoplay();
    });
    stage.addEventListener('focusin', () => {
      isInteracting = true;
      stopAutoplay();
    });
    stage.addEventListener('focusout', () => {
      isInteracting = false;
      startAutoplay();
    });

    stage.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
        pauseTemporarily();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
        pauseTemporarily();
      }
    });

    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('a')) return;
      pointerStartX = e.clientX;
      pointerDeltaX = 0;
      dragged = false;
      isInteracting = true;
      stopAutoplay();
      stage.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', e => {
      if (pointerStartX === null) return;
      pointerDeltaX = e.clientX - pointerStartX;
      if (Math.abs(pointerDeltaX) > 10) dragged = true;
    }, { passive: true });

    const finishDrag = () => {
      if (pointerStartX === null) return;
      stage.classList.remove('is-dragging');
      if (Math.abs(pointerDeltaX) >= 42) {
        step(pointerDeltaX < 0 ? 1 : -1);
      }
      pointerStartX = null;
      pointerDeltaX = 0;
      setTimeout(() => { dragged = false; }, 60);
      pauseTemporarily();
    };

    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAutoplay();
    else startAutoplay();
  });

  if (stage && 'IntersectionObserver' in window) {
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearStage = true;
      preload.disconnect();
      layoutSlides();
    }, { rootMargin: '250px 0px' });
    preload.observe(stage);
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      startAutoplay();
    }).observe(stage);
  }
  let resizeFrame;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(layoutSlides);
  }, { passive: true });
  layoutSlides();
  startAutoplay();

  // ===== Full Filterable Gallery Panel =====
  const galleryPanel = document.getElementById('portfolio-gallery-panel');
  const toggleBtn = document.getElementById('portfolio-toggle');
  const countEl = document.getElementById('portfolio-count');
  const filterButtons = Array.from(document.querySelectorAll('#portfolio .filter-button[data-filter]'));
  const cards = Array.from(document.querySelectorAll('#portfolio .project-card[data-project]'));
  let galleryOpen = false;
  let currentFilter = 'all';

  function updateCount(shown) {
    if (!countEl) return;
    const totalCount = uniqueCount || cards.length;
    if (currentFilter === 'all') {
      countEl.textContent = t('portfolio.countAll').replace('{total}', String(totalCount));
    } else {
      countEl.textContent = t('portfolio.countFiltered')
        .replace('{shown}', String(shown))
        .replace('{total}', String(totalCount));
    }
  }

  function updateToggleLabel() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute('aria-expanded', String(galleryOpen));
    const labelEl = toggleBtn.querySelector('.portfolio-toggle-label');
    const key = galleryOpen ? 'portfolio.hideAll' : 'portfolio.viewAll';
    if (labelEl) {
      labelEl.dataset.i18n = key;
      labelEl.textContent = t(key);
    }
    const visibleCards = cards.filter(card => !card.hidden).length;
    updateCount(visibleCards);
  }

  function setGalleryOpen(open, scrollIntoView = false) {
    if (!galleryPanel) return;
    galleryOpen = open;
    galleryPanel.hidden = !open;
    updateToggleLabel();
    if (open) {
      cards.forEach(card => {
        if (!card.hidden && card.classList.contains('will-reveal')) {
          card.classList.add('is-visible');
        }
      });
      if (scrollIntoView) {
        galleryPanel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  function applyFilter(filter) {
    currentFilter = filter;
    filterButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });
    let shown = 0;
    cards.forEach(card => {
      const entry = projectMap.get(card.dataset.project);
      const categories = entry && Array.isArray(entry.filters)
        ? entry.filters
        : (card.dataset.categories || '').split(/\s+/).filter(Boolean);
      const visible = filter === 'all' || categories.includes(filter);
      card.hidden = !visible;
      if (visible) {
        shown += 1;
        if (card.classList.contains('will-reveal')) {
          card.classList.add('is-visible');
        }
      }
    });
    updateCount(shown);
  }

  const trackPortfolio = (name, params) => {
    if (window.STACKOVA_ANALYTICS && typeof window.STACKOVA_ANALYTICS.track === 'function') {
      window.STACKOVA_ANALYTICS.track(name, params);
    }
  };

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const nextOpen = !galleryOpen;
      setGalleryOpen(nextOpen, nextOpen);
      trackPortfolio('view_all_projects', { expanded: nextOpen, lang: window.currentLanguage || 'fr' });
    });
  }

  document.querySelectorAll('#portfolio .cf-cta, #portfolio .project-link').forEach(link => {
    link.addEventListener('click', () => {
      const slide = link.closest('.cf-slide');
      const card = link.closest('.project-card');
      const projectId = (slide && slide.dataset.projectId) || (card && card.dataset.project) || '';
      const entry = projectMap.get(projectId);
      const rawCategory = entry && entry.category ? String(entry.category).replace(/^portfolio\.category\./, '') : '';
      trackPortfolio('project_view', {
        project_id: projectId,
        project_name: entry ? entry.name : projectId,
        project_category: rawCategory,
        source: slide ? 'carousel' : 'gallery',
        lang: window.currentLanguage || 'fr'
      });
    });
  });

  filterButtons.forEach(button => {
    button.addEventListener('click', () => applyFilter(button.dataset.filter));
  });

  // Allow service cards (like Digital Menu) to open the full gallery pre-filtered
  document.querySelectorAll('[data-portfolio-filter]').forEach(link => {
    link.addEventListener('click', () => {
      const filter = link.dataset.portfolioFilter;
      applyFilter(filter);
      setGalleryOpen(true, true);
    });
  });

  document.addEventListener('languagechange', updateToggleLabel);
  applyFilter('all');
  updateToggleLabel();

  // Image error fallback for real screenshot images only (ignore COD AI branded logo mark)
  document.querySelectorAll('#portfolio .project-image:not(.is-cod-ai) img, #portfolio .cf-media:not(.is-cod-ai) img').forEach(image => {
    const showPlaceholder = () => {
      const preview = image.closest('.project-image, .cf-media');
      if (!preview || preview.classList.contains('is-placeholder')) return;
      preview.classList.add('is-placeholder');
      image.src = '/assets/images/portfolio/screenshot-unavailable.svg';
      image.alt = '';
      image.removeAttribute('data-i18n-alt');
      if (preview.classList.contains('project-image')) {
        const status = document.createElement('span');
        status.className = 'screenshot-status';
        status.dataset.i18n = 'portfolio.screenshotMissing';
        status.textContent = t('portfolio.screenshotMissing');
        preview.append(status);
      }
    };
    image.addEventListener('error', showPlaceholder, { once: true });
    if (!image.hasAttribute('data-src') && image.complete && image.naturalWidth === 0) showPlaceholder();
  });
})();
