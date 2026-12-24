// Verifie que les elements que le JS recherche par getElementById existent
// dans index.html ou dans les templates HTML de script.js.
// Exclusions documentees : elements crees a la vole (openSheet) ou optionnels
// (codes avec garde `if (el)`).

const { ROOT, fs, path, assert } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

const usedIds = new Set([...js.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]));
const definedIds = new Set(
  [...(html + js).matchAll(/id="([^"]+)"/g)].map((m) => m[1]).filter((id) => !id.includes('${'))
);
// IDs crees dynamiquement via openSheet('...')
for (const m of js.matchAll(/openSheet\('([^']+)'\)/g)) definedIds.add(m[1]);
// Elements optionnels (gardes if (el)) ou crees dynamiquement sans id litteral.
const OPTIONAL_OR_DYNAMIC = new Set([
  'kid-adventure-stats',
  'kid-adventure-milestones',
  'kid-adventure-earned-badges',
]);

const missing = [...usedIds].filter((id) => !definedIds.has(id) && !OPTIONAL_OR_DYNAMIC.has(id));
assert(missing.length === 0,
  'IDs utilises par getElementById mais absents du HTML : ' + missing.sort().join(', '));

// Equilibre des balises structurelles dans index.html.
for (const tag of ['div', 'section', 'details', 'form', 'select']) {
  const open = (html.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length;
  const close = (html.match(new RegExp(`</${tag}>`, 'g')) || []).length;
  assert(open === close, `Balises <${tag}> desequilibrees dans index.html (${open} ouvertures / ${close} fermetures)`);
}
