import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

async function exists(relative) { await access(new URL(relative, root)); }

test('PWA manifest identity, relative GitHub Pages paths, standalone display, and generated icons', async () => {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  assert.equal(manifest.name, 'StudySprint');
  assert.equal(manifest.short_name, 'StudySprint');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.id, './');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#090E18');
  assert.equal(manifest.background_color, '#090E18');
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(!icon.src.startsWith('/'), icon.src);
    if (!icon.src.startsWith('http')) await exists(icon.src.replace(/^\.\//, ''));
  }
});

test('document and stylesheet/script/module references are relative; no accidental repository-root absolute paths', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  assert.ok(html.includes('<title>StudySprint — Smart Study Planner</title>'));
  assert.ok(html.includes('name="viewport"'));
  assert.ok(html.includes('rel="manifest" href="./manifest.json"'));
  assert.ok(html.includes('src="./js/app.js"'));
  assert.ok(!html.includes('href="/')); assert.ok(!html.includes('src="/'));
  const sourceFiles = ['js/app.js', 'js/ui/dashboard.js', 'js/ui/forms.js', 'js/ui/history.js'];
  for (const file of sourceFiles) {
    const source = await readFile(new URL(file, root), 'utf8');
    assert.ok(!source.includes('src="/')); assert.ok(!source.includes('href="/'));
  }
});

test('service worker precaches every app-shell asset; all entries resolve in repository', async () => {
  const sw = await readFile(new URL('sw.js', root), 'utf8');
  const shell = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/)?.[1];
  assert.ok(shell, 'APP_SHELL array');
  const entries = [...shell.matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.ok(entries.length >= 25);
  assert.ok(entries.includes('./')); assert.ok(entries.includes('./index.html')); assert.ok(entries.includes('./sw.js') === false); // active SW already installed
  for (const file of ['css/main.css','css/components.css','css/responsive.css','js/app.js','js/config.js','js/core/date-utils.js','js/core/id.js','js/core/storage.js','js/core/validation.js','js/modules/analytics.js','js/modules/demo-data.js','js/modules/filters.js','js/modules/goal-manager.js','js/modules/insights.js','js/modules/review-scheduler.js','js/modules/study-manager.js','js/modules/topic-manager.js','js/ui/components.js','js/ui/dashboard.js','js/ui/forms.js','js/ui/history.js','js/ui/more.js','js/ui/navigation.js','js/ui/plan.js','js/ui/review.js','js/ui/settings.js','js/ui/topics.js']) assert.ok(entries.includes(`./${file}`), `cache ${file}`);
  for (const entry of entries) {
    if (entry === './') { await exists('index.html'); continue; }
    await exists(entry.replace(/^\.\//, ''));
  }
});

test('service worker uses correct registration scope, offline navigation fallback, cache activation, no external request interception', async () => {
  const [sw, app] = await Promise.all([readFile(new URL('sw.js', root), 'utf8'), readFile(new URL('js/app.js', root), 'utf8')]);
  assert.ok(app.includes("register('./sw.js', { scope: './', updateViaCache: 'none' })"));
  assert.ok(sw.includes("caches.match(absolute('./index.html'))"));
  assert.ok(sw.includes('caches.delete'));
  assert.ok(sw.includes('clients.claim'));
  assert.ok(sw.includes("key.startsWith('studysprint-')"));
  assert.ok(sw.includes('url.origin !== self.location.origin'));
  assert.ok(sw.includes('CACHE_NAME'));
});

test('GitHub Pages workflow tests + deploys repository root; no credentials; nojekyll; no backend runtime dependency', async () => {
  const workflow = await readFile(new URL('.github/workflows/deploy.yml', root), 'utf8');
  assert.ok(workflow.includes('actions/checkout@v7'));
  assert.ok(workflow.includes('actions/configure-pages@v6'));
  assert.ok(workflow.includes('actions/upload-pages-artifact@v5'));
  assert.ok(workflow.includes('actions/deploy-pages@v5'));
  assert.ok(workflow.includes('pages: write')); assert.ok(workflow.includes('id-token: write'));
  assert.ok(workflow.includes('npm ci')); assert.ok(workflow.includes('npm test'));
  assert.ok(workflow.includes('path: .'));
  assert.ok(!/\b(?:GITHUB_TOKEN|GH_TOKEN|PASSWORD|SECRET|API_KEY)\s*[:=]\s*\S+/i.test(workflow));
  await exists('.nojekyll');
  const pkg = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
  assert.equal(pkg.dependencies, undefined); // jsdom is development-only; browser app has no runtime package.
});
