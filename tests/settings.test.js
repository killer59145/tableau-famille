// Reglages par onglets v6.12 : coerence entre les onglets JS et les panneaux HTML.

const { ROOT, fs, path, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

const m = js.match(/const SETTINGS_TABS = \[([\s\S]*?)\];/);
assert(m !== null, 'SETTINGS_TABS present dans script.js');
const ids = [...m[1].matchAll(/\['(\w+)'/g)].map((x) => x[1]);
assertEqual(ids.join(','), 'affichage,famille,applications,donnees', '4 onglets attendus');

const groups = [...html.matchAll(/data-settings-group="(\w+)"/g)].map((x) => x[1]);
assertEqual(groups.length, 7, '7 panneaux de reglages regroupes');
groups.forEach((g) => assert(ids.includes(g), 'Groupe sans onglet : ' + g));
['affichage', 'famille', 'applications', 'donnees'].forEach((id) =>
  assert(groups.includes(id), 'Onglet sans panneau : ' + id));

assert(html.includes('id="settings-tabs"'), 'Conteneur de navigation present');
assert(js.includes("state.activeTab === 'settings') renderSettingsTabs()"), 'Rendu appele lors de la navigation');
