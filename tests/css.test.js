// Regression v4.97 : style.css etait compile une fois puis jamais mis a jour,
// ce qui laissait des classes utilitaires manquantes (calendrier casse, etc.).
// Ce test echoue si une classe utilisee dans le HTML/JS est absente de style.css.

const { ROOT, fs, path, assert } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');

const classes = new Set();
const TOKEN = /^[a-zA-Z][a-zA-Z0-9\-:\/\[\]\.%#]*$/;
function addClasses(str) {
  for (const c of str.split(/\s+/)) {
    if (c && TOKEN.test(c) && !c.includes('${')) classes.add(c);
  }
}

for (const src of [html, js]) {
  for (const m of src.matchAll(/class="([^"]*)"/g)) addClasses(m[1]);
  for (const m of src.matchAll(/className\s*=\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)/g)) {
    const body = m[1].slice(1, -1);
    addClasses(body);
    for (const q of body.matchAll(/['"]([a-zA-Z][a-zA-Z0-9\-:\/\[\]\.%#]*)['"]/g)) classes.add(q[1]);
  }
  for (const m of src.matchAll(/classList\.(?:add|remove|toggle|contains)\('([^']+)'/g)) addClasses(m[1]);
}

function escapeSelector(cls) {
  return cls.replace(/([ !"#$%&'()*+,.\/:;<=>?@\[\\\]^`{|}~])/g, '\\$1');
}

// Hooks JS sans style intentionnel, et bruit de extraction (acces membres, mots du code).
const JS_HOOKS = new Set(['kid-view-panel', 'kid-view-pill', 'kid-moment-btn']);
const STANDALONE = new Set([
  'hidden', 'grid', 'flex', 'block', 'inline', 'inline-block', 'relative', 'absolute',
  'fixed', 'sticky', 'static', 'italic', 'bold', 'truncate', 'capitalize', 'uppercase',
  'lowercase', 'underline', 'no-underline', 'overflow-hidden', 'overflow-y-auto',
  'overflow-x-auto', 'whitespace-nowrap', 'select-none', 'contents', 'visible', 'invisible',
]);
function isNoise(cls) {
  if (JS_HOOKS.has(cls)) return true;
  if (/^[\w$]+\.[\w$]+$/.test(cls)) return true;
  if (!cls.includes('-') && !STANDALONE.has(cls)) return true;
  return false;
}

const missing = [...classes].filter((cls) =>
  !css.includes('.' + escapeSelector(cls)) && !css.includes('.' + cls) && !isNoise(cls)
);
assert(missing.length === 0,
  'Classes utilitaires utilisees mais absentes de style.css : ' + missing.sort().join(', '));

// Equilibre des accolades CSS.
let balance = 0;
for (const ch of css) {
  if (ch === '{') balance++;
  if (ch === '}') balance--;
}
assert(balance === 0, 'Accolades CSS desequilibrees');
