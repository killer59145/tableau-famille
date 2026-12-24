// Tests du projet annexe « Scan courses » (scan-courses/) :
// syntaxe, PWA (manifest + service worker + icônes), et surtout
// compatibilite des formats d'echange avec l'appli tablette (script.js).

const { ROOT, fs, path, assert } = require('./helpers');
const vm = require('vm');

const dir = path.join(ROOT, 'scan-courses');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const tablet = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

// Syntaxe du script inline de l'appli telephone et du service worker.
const inline = html.match(/<script>([\s\S]*?)<\/script>/);
assert(inline, 'Script inline present dans scan-courses/index.html');
new vm.Script(inline[1], { filename: 'scan-courses-inline.js' });
new vm.Script(fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), { filename: 'sw.js' });

// Manifest PWA valide et icônes presentes.
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8'));
assert(manifest.name && manifest.short_name, 'Manifest : nom present');
assert(manifest.display === 'standalone', 'Manifest : mode standalone (installation)');
for (const icon of manifest.icons) {
  assert(fs.existsSync(path.join(dir, icon.src)), 'Icône manquante : ' + icon.src);
}
assert(/<link rel="manifest"/.test(html), 'index.html référence le manifest');
assert(/serviceWorker\.register\('sw\.js'\)/.test(html), 'Service worker enregistré');
assert(/beforeinstallprompt/.test(html), 'Bouton install PWA présent');

// Les 4 amélioratons demands.
assert(/confirm-modal/.test(html) && /confirm-recap/.test(html), 'Confirmation avant envoi avec récapitulatif');
assert(/Supprimer/.test(inline[1]), 'Bouton supprimer sur les articles scannés');
assert(/#0C1316/.test(html) && /#00bba7/.test(html), 'Couleurs harmonisées avec le dashboard');

// Compatibilité des formats d'échange avec l'appli tablette (les deux côtés).
assert(/type:\s*'scan-courses'/.test(inline[1]), 'Le téléphone envoie bien le type scan-courses');
assert(/checked:/.test(inline[1]) && /items:data\.items/.test(inline[1]), 'Le téléphone envoie items + checked');
assert(/d\.type!=='courses-liste'/.test(inline[1]), 'Le téléphone attend bien le type courses-liste');
assert(/data\?\.type !== 'scan-courses'/.test(tablet), 'La tablette attend bien le type scan-courses (import stock)');
assert(/type: 'courses-liste'/.test(tablet), 'La tablette produit bien le type courses-liste (export liste)');
assert(/data\.checked/.test(tablet) || /done\.has\(g\.id\)/.test(tablet), 'La tablette coche les articles à partir de checked');
