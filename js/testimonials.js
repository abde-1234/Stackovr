// Reusable testimonials registry, dynamic genuine-review rating calculation, and responsive RTL-aware carousel.
(() => {
  const testimonials = [
    {
      id: 'client-audio-1',
      published: true,
      isDemo: false,
      verified: true,
      initials: 'TM',
      avatar: 'public/images/testimonials/triomar-logo.webp',
      authorKey: 'testimonials.client1.author',
      businessKey: null,
      categoryKey: 'testimonials.client1.category',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.client1.quote',
      audio: 'public/assets/aistudio/WhatsApp_Audio_2026-12-12_at_16.48.54_c7645ee2.ogg'
    },
    {
      id: 'client-audio-2',
      published: true,
      isDemo: false,
      verified: true,
      initials: 'C2',
      avatar: null,
      authorKey: 'testimonials.client2.author',
      businessKey: null,
      categoryKey: 'testimonials.client2.category',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.client2.quote',
      audio: 'public/assets/aistudio/WhatsApp_Audio_2026-12-24_at_17.12.47_0d10eea3.ogg'
    },
    {
      id: 'client-audio-3',
      published: true,
      isDemo: false,
      verified: true,
      initials: 'C3',
      avatar: null,
      authorKey: 'testimonials.client3.author',
      businessKey: null,
      categoryKey: 'testimonials.client3.category',
      rating: 5,
      date: null,
      quoteKey: 'testimonials.client3.quote',
      audio: 'public/assets/aistudio/WhatsApp_Audio_2026-12-24_at_17.10.34_6c4bb9fa.ogg'
    },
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
  const controls = section.querySelector('.testimonials-controls');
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
      if (scoreEl) scoreEl.textContent = `${stats.average.toFixed(1)} / 5`;
      if (metaEl) {
        metaEl.textContent = stats.total === 1
          ? t('testimonials.summary.one')
          : t('testimonials.summary.count').replace('{count}', String(stats.total));
      }
    }
  }

  let currentIndex = 0;

  const mobile = matchMedia('(max-width: 767px)');
  const tablet = matchMedia('(max-width: 1024px)');
  function getCardsPerView() {
    let view = 3;
    if (mobile.matches) view = 1;
    else if (tablet.matches) view = 2;
    return Math.min(cards.length || 1, view);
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
    if (controls) controls.hidden = maxIndex === 0;
    if (currentIndex > maxIndex) currentIndex = maxIndex;
    if (currentIndex < 0) currentIndex = 0;

    let offset = 0;
    if (currentIndex !== 0) {
      const gap = parseFloat(getComputedStyle(track).gap) || 0;
      const step = cards[0].getBoundingClientRect().width + gap;
      const isRtl = document.documentElement.dir === 'rtl';
      offset = (isRtl ? 1 : -1) * currentIndex * step;
    }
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

  function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  const audioElements = Array.from(section.querySelectorAll('.testimonial-audio-element'));
  if ('IntersectionObserver' in window) {
    const prepareAudio = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      prepareAudio.disconnect();
      audioElements.forEach(audio => { audio.preload = 'metadata'; });
    }, { rootMargin: '400px 0px' });
    prepareAudio.observe(section);
  }
  const playerUpdaters = [];
  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

  section.querySelectorAll('.testimonial-audio-wrap[data-audio-player]').forEach(wrap => {
    const audio = wrap.querySelector('.testimonial-audio-element');
    if (!audio) return;

    const player = document.createElement('div');
    player.className = 'testimonial-player';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'testimonial-play-btn';
    playBtn.innerHTML = PLAY_SVG;

    const seek = document.createElement('input');
    seek.type = 'range';
    seek.className = 'testimonial-seek';
    seek.min = '0';
    seek.max = '100';
    seek.step = '0.1';
    seek.value = '0';

    const time = document.createElement('span');
    time.className = 'testimonial-time';
    time.textContent = '0:00 / 0:00';

    const speeds = [1, 1.5, 2];
    let speedIdx = 0;
    const speedBtn = document.createElement('button');
    speedBtn.type = 'button';
    speedBtn.className = 'testimonial-speed-btn';
    speedBtn.textContent = '1x';

    const syncUI = () => {
      const playing = !audio.paused && !audio.ended;
      playBtn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
      playBtn.setAttribute('aria-label', t(playing ? 'testimonials.audio.pause' : 'testimonials.audio.play'));
      seek.setAttribute('aria-label', t('testimonials.audio.seek'));

      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      const cur = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
      const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
      seek.value = String(pct);
      seek.style.setProperty('--progress', `${pct}%`);
      time.textContent = `${formatDuration(cur)} / ${formatDuration(dur)}`;
    };

    playBtn.addEventListener('click', () => {
      if (audio.paused || audio.ended) {
        audioElements.forEach(other => {
          if (other !== audio && !other.paused) other.pause();
        });
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    });

    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(seek.value) / 100) * audio.duration;
      }
      syncUI();
    });

    speedBtn.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % speeds.length;
      audio.playbackRate = speeds[speedIdx];
      speedBtn.textContent = `${speeds[speedIdx]}x`;
    });

    let playTracked = false;
    audio.addEventListener('play', () => {
      if (playTracked) return;
      playTracked = true;
      const card = wrap.closest('[data-testimonial]');
      const testimonialId = card ? card.getAttribute('data-testimonial') || '' : '';
      if (window.STACKOVA_ANALYTICS && typeof window.STACKOVA_ANALYTICS.track === 'function') {
        window.STACKOVA_ANALYTICS.track('testimonial_play', {
          testimonial_id: testimonialId,
          testimonial_category: 'whatsapp_voice',
          lang: window.currentLanguage || 'fr'
        });
      }
    });
    audio.addEventListener('ended', () => { playTracked = false; });

    ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended'].forEach(ev => {
      audio.addEventListener(ev, syncUI);
    });

    player.append(playBtn, seek, time, speedBtn);
    wrap.append(player);
    wrap.classList.add('is-enhanced');
    playerUpdaters.push(syncUI);
    syncUI();
  });

  window.addEventListener('resize', updateCarousel, { passive: true });
  document.addEventListener('languagechange', () => {
    updateSummaryText();
    updateCarousel();
    playerUpdaters.forEach(fn => fn());
  });

  updateSummaryText();
  updateCarousel();
})();
