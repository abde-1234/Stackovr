const express = require('express');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const rootDir = path.join(__dirname, 'dist');

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Match production canonical redirects, including query strings.
app.use((req, res, next) => {
  if (['stackovr.com', 'stackovr.vercel.app'].includes(req.hostname)) {
    return res.redirect(308, `https://www.stackovr.com${req.originalUrl}`);
  }
  const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  if (/^\/(?:index(?:\.html)?)$/.test(req.path)) return res.redirect(308, '/' + query);
  const lang = req.path.match(/^\/(ar|en)(?:\/index(?:\.html)?|\.html|\/)$/);
  if (lang) return res.redirect(308, '/' + lang[1] + query);
  if (req.path.length > 1 && req.path.endsWith('/')) return res.redirect(308, req.path.replace(/\/+$/, '') + query);
  if (req.path === '/404' || req.path === '/404.html') return res.status(404).sendFile(path.join(rootDir, '404.html'));
  next();
});

// Explicit multilingual SEO routes (matching Vercel cleanUrls behavior with no redirect loops)
app.get('/ar', (req, res) => {
  res.sendFile(path.join(rootDir, 'ar', 'index.html'));
});
app.get('/ar/', (req, res) => {
  res.sendFile(path.join(rootDir, 'ar', 'index.html'));
});
app.get('/en', (req, res) => {
  res.sendFile(path.join(rootDir, 'en', 'index.html'));
});
app.get('/en/', (req, res) => {
  res.sendFile(path.join(rootDir, 'en', 'index.html'));
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml; charset=utf-8');
  res.sendFile(path.join(rootDir, 'sitemap.xml'));
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain; charset=utf-8');
  res.sendFile(path.join(rootDir, 'robots.txt'));
});

app.use(express.static(rootDir, {
  extensions: ['html'],
  index: 'index.html',
  redirect: false,
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(rootDir, 'index.html'));
});

// Return a real HTTP 404 status for unknown routes instead of a soft 404
app.use((req, res) => {
  res.status(404).sendFile(path.join(rootDir, '404.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Stackova server listening on http://${HOST}:${PORT}`);
});
