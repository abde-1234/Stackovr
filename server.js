const express = require('express');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const rootDir = __dirname;

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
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
  res.status(404).type('text/plain; charset=utf-8').send('404 Not Found');
});

app.listen(PORT, HOST, () => {
  console.log(`Stackova server listening on http://${HOST}:${PORT}`);
});
