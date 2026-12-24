// Single source of truth for site identity, verified WhatsApp number, and optional SEO/analytics IDs.
// Run `node scripts/build.mjs` after changing these values to refresh generated HTML, sitemap, and robots.txt.
window.STACKOVA_CONFIG = Object.freeze({
  siteUrl: 'https://www.stackovr.com',
  whatsapp: '212708978645',
  // Set only when verified in Google Search Console (or use GOOGLE_SITE_VERIFICATION env var at build time).
  googleSiteVerification: '',
  // Verified GA4 Web Stream Measurement ID (Stackova Web). Blocked until explicit visitor consent.
  gaMeasurementId: 'G-BYGBPJVXG8'
});
