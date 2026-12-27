// Validate against downloaded official schemas without publishing or deploying.
// Usage: node scripts/validate-configuration.mjs <vercel-schema.json> <schemaorg-vocabulary.json>
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
const baseline = process.env.QA_BASELINE || '5113a7dd581036a86ea69d66cdf214446d95d427';
const output = path.resolve(root, process.env.QA_OUTPUT || 'validation');
const require = createRequire(path.join(root, 'tools/screenshots/package.json'));
const Ajv = require('ajv');
const { getTransformedRoutes } = require('@vercel/routing-utils');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const report = { date: new Date().toISOString(), configuration: {}, schema: [], integrity: {} };
const config = read(path.join(root, 'vercel.json'));
const ajv = new Ajv({ schemaId: 'auto', allErrors: true, format: false });
ajv.addMetaSchema(require('ajv/lib/refs/json-schema-draft-04.json'));
const officialSchema = read(process.argv[2]);
// The published schema mixes numeric exclusiveMinimum into unused draft-04
// function trigger definitions. Validate every configured top-level property
// against its unchanged official definition, excluding those unused branches.
const usedSchema = { ...officialSchema, properties: Object.fromEntries(Object.entries(officialSchema.properties).filter(([key]) => key in config)) };
assert.ok(ajv.validate(usedSchema, config), JSON.stringify(ajv.errors));
const transformed = getTransformedRoutes(config);
assert.equal(transformed.error, null);
const routes = transformed.routes;
assert.equal(routes.at(-1).status, 404);

// Exercise the route order emitted by Vercel's official routing utility.
// This is a local routing check, not an edge deployment certification.
function resolve(url, host = 'www.stackovr.com') {
  const pathname = new URL(url, 'https://' + host).pathname;
  const headers = {};
  for (const route of routes) {
    if (route.handle === 'filesystem') {
      const file = path.join(root, 'dist', pathname);
      if (fs.existsSync(file) && fs.statSync(file).isFile()) return { status: 200, dest: pathname, headers };
      continue;
    }
    if (route.has?.some(h => h.type === 'host' && h.value !== host)) continue;
    const regex = new RegExp(route.src);
    if (!regex.test(pathname)) continue;
    const expand = text => pathname.replace(regex, text);
    for (const [key, value] of Object.entries(route.headers || {})) headers[key] = expand(value);
    if (route.continue) continue;
    return { status: route.status || 200, dest: route.dest && expand(route.dest), headers };
  }
  throw new Error('Unmatched URL: ' + url);
}
const matrix = [
  ['/', 200, '/index.html'], ['/ar', 200, '/ar/index.html'], ['/en', 200, '/en/index.html'],
  ['/missing', 404, '/404.html'], ['/ar/missing', 404, '/404.html'], ['/missing.js', 404, '/404.html'],
  ['/server.js', 404, '/404.html'], ['/404', 404, '/404.html'], ['/404.html', 404, '/404.html'],
  ['/robots.txt', 200, '/robots.txt'], ['/sitemap.xml', 200, '/sitemap.xml'], ['/js/main.js', 200, '/js/main.js']
];
for (const [url, status, dest] of matrix) {
  const value = resolve(url);
  assert.equal(value.status, status, url);
  assert.equal(value.dest, dest, url);
  assert.equal(value.headers['X-Content-Type-Options'], 'nosniff');
  if (status === 200) assert.ok(fs.existsSync(path.join(root, 'dist', dest)));
}
for (const host of ['stackovr.com', 'stackovr.vercel.app']) {
  for (const url of ['/', '/ar', '/missing', '/js/main.js']) {
    const value = resolve(url, host);
    assert.equal(value.status, 308);
    assert.equal(value.headers.Location, 'https://www.stackovr.com' + url);
  }
}
for (const [url, target] of [['/index.html', '/'], ['/ar/', '/ar'], ['/en/index.html', '/en'], ['/ar.html', '/ar']]) {
  const value = resolve(url);
  assert.equal(value.status, 308);
  assert.equal(value.headers.Location, target);
}
assert.equal(resolve('/', 'preview.example.vercel.app').status, 200);
assert.match(resolve('/css/bundle.min.css').headers['Cache-Control'], /max-age=86400/);
report.configuration = { jsonSchemaValid: true, vercelRoutingUtilityValid: true, cases: 25, routes };

const vocab = new Map(read(process.argv[3])['@graph'].map(item => [item['@id'], item]));
const list = value => value ? (Array.isArray(value) ? value : [value]) : [];
function ancestors(id, found = new Set()) {
  if (found.has(id)) return found;
  found.add(id);
  for (const parent of list(vocab.get(id)?.['rdfs:subClassOf'])) ancestors(parent['@id'], found);
  return found;
}
function validateNode(node, errors, trace = '$') {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((value, i) => validateNode(value, errors, `${trace}[${i}]`)); return; }
  const types = list(node['@type']).map(type => 'schema:' + type);
  for (const type of types) if (!vocab.has(type)) errors.push(`${trace}: unknown type ${type}`);
  const parents = new Set(types.flatMap(type => [...ancestors(type)]));
  for (const [key, value] of Object.entries(node)) {
    if (!key.startsWith('@') && types.length) {
      const property = vocab.get('schema:' + key);
      if (!property) errors.push(`${trace}: unknown property ${key}`);
      const domains = list(property?.['schema:domainIncludes']).map(domain => domain['@id']);
      if (domains.length && !domains.some(domain => parents.has(domain))) errors.push(`${trace}: ${key} invalid on ${types.join(', ')}`);
    }
    validateNode(value, errors, trace + '.' + key);
  }
}
for (const file of ['index.html', 'ar/index.html', 'en/index.html']) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const errors = [];
  validateNode(ld, errors);
  assert.deepEqual(errors, []);
  report.schema.push({ file, recognizedTypesAndPropertyDomains: true, errors });
}
const git = args => execFileSync('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
const files = git(['ls-files', 'assets', 'public', 'css']).toString().trim().split(/\r?\n/)
  .filter(file => /\.(png|webp|jpg|jpeg|svg|ogg|mp3|wav|m4a|css)$/i.test(file) && file !== 'css/bundle.min.css');
const normalizedText = data => data.toString().replace(/\r\n/g, '\n');
for (const file of files) {
  const original = git(['show', baseline + ':' + file]);
  const local = fs.readFileSync(path.join(root, file));
  assert.ok(/\.(css|svg)$/.test(file) ? normalizedText(original) === normalizedText(local) : original.equals(local), 'Changed preserved asset: ' + file);
}
const originalProjects = JSON.parse(git(['show', baseline + ':assets/projects.json']));
const projects = read(path.join(root, 'assets/projects.json'));
assert.equal(projects.length, 24);
originalProjects.find(p => p.id === 'elmezyany-bio').url = 'https://www.elmezyanybio.com/';
assert.deepEqual(projects, originalProjects);
assert.equal(normalizedText(git(['show', baseline + ':assets/testimonials.json'])), normalizedText(fs.readFileSync(path.join(root, 'assets/testimonials.json'))));
assert.equal(normalizedText(git(['show', baseline + ':package-lock.json'])), normalizedText(fs.readFileSync(path.join(root, 'package-lock.json'))));
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
const originalCss = git(['show', baseline + ':css/bundle.min.css']).toString();
const rebuiltCss = fs.readFileSync(path.join(root, 'css/bundle.min.css'), 'utf8');
let start = 0;
while (originalCss[start] === rebuiltCss[start] && start < originalCss.length) start++;
const added = rebuiltCss.slice(start, start + rebuiltCss.length - originalCss.length);
assert.equal(originalCss, rebuiltCss.slice(0, start) + rebuiltCss.slice(start + added.length));
assert.match(added, /^\.cookie-prefs-btn/);
report.integrity = {
  unchangedMediaAndCssSources: files.length,
  founderSha256: sha(fs.readFileSync(path.join(root, 'assets/images/founder.png'))),
  projects: 24, onlyProjectChange: 'Elmezyany Bio URL', testimonialsUnchanged: true,
  rootPackageLockUnchanged: true,
  cssBundle: { originalBytes: Buffer.byteLength(originalCss), newBytes: Buffer.byteLength(rebuiltCss), addedExistingConsentCssBytes: Buffer.byteLength(added) }
};
report.baseline = baseline;
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'configuration-results.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ schema: report.schema, integrity: report.integrity, routingCases: report.configuration.cases }, null, 2));
