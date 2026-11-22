// Project links use native anchors and work without JavaScript.
// Failed screenshots become explicit placeholders rather than broken images.
(() => {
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
