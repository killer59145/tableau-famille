// Tests du projet annexe « Scan courses » (scan-courses/) :
// syntaxe, PWA (manifest + service worker + icones), fonctions v4,
// et compatibilite des formats d'echange avec l'appli tablette (script.js).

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

// Manifest PWA valide et icones presentes.
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8'));
assert(manifest.name && manifest.short_name, 'Manifest : nom present');
assert(manifest.display === 'standalone', 'Manifest : mode standalone (installation)');
for (const icon of manifest.icons) {
  assert(fs.existsSync(path.join(dir, icon.src)), 'Icone manquante : ' + icon.src);
}
assert(/<link rel="manifest"/.test(html), 'index.html reference le manifest');
assert(/serviceWorker\.register\('sw\.js'\)/.test(html), 'Service worker enregistre');
assert(/beforeinstallprompt/.test(html), 'Bouton install PWA present');

// Fonctionnalites v3.
assert(/confirm-modal/.test(html) && /confirm-recap/.test(html), 'Confirmation avant envoi avec recapitulatif');
assert(/Supprimer/.test(inline[1]), 'Bouton supprimer sur les articles scannes');
assert(/#0C1316/.test(html) && /#00bba7/.test(html), 'Couleurs harmonisees avec le dashboard');

// v4 : menu reglages et nouvelles fonctions.
assert(/id="settings-modal"/.test(html), 'Menu reglages present');
for (const id of ['set-sound', 'set-vibration', 'set-big', 'set-history', 'set-theme']) {
  assert(html.includes('id="' + id + '"'), 'Reglage manquant : ' + id);
}
assert(/applyConstraints\(\{advanced:\[\{torch:/.test(inline[1]), 'Torche (flash) implementee');
assert(/id="last-scan"/.test(html) && /showLast/.test(inline[1]), 'Gros affichage du dernier produit');
assert(/id="shop-progress"/.test(html) && /renderProgress/.test(inline[1]), 'Progression de la liste de courses');
assert(/body\.light/.test(html) && /data\.settings\.theme/.test(inline[1]), 'Theme clair avec reglage');
assert(/id="history-modal"/.test(html) && /archiveHistory/.test(inline[1]), 'Historique des courses');
assert(/<datalist id="name-suggestions"/.test(html), 'Suggestions de noms au scan manuel');
assert(/beep\(\)/.test(inline[1]) && /data\.settings\.sound/.test(inline[1]), 'Son de scan configurable');

// v5 : catalogue hors ligne et nomination des produits inconnus.
assert(/CATALOG_KEY/.test(inline[1]) && /saveCatalog/.test(inline[1]), 'Catalogue produits hors ligne present');
assert(/catalog\[item\.code\]/.test(inline[1]), 'Le catalogue est consulte au scan');
assert(/id="name-modal"/.test(html) && /askName/.test(inline[1]), 'Proposition de nom pour produit inconnu');
assert(/catalog-count/.test(html), 'Compteur du catalogue dans les reglages');

// Compatibilite des formats d'echange avec l'appli tablette (les deux cotes).
assert(/type:\s*'scan-courses'/.test(inline[1]), 'Le telephone envoie bien le type scan-courses');
assert(/checked:/.test(inline[1]) && /items:data\.items/.test(inline[1]), 'Le telephone envoie items + checked');
assert(/d\.type!=='courses-liste'/.test(inline[1]), 'Le telephone attend bien le type courses-liste');
assert(/data\?\.type !== 'scan-courses'/.test(tablet), 'La tablette attend bien le type scan-courses (import stock)');
assert(/type: 'courses-liste'/.test(tablet), 'La tablette produit bien le type courses-liste (export liste)');
assert(/data\.checked/.test(tablet) || /done\.has\(g\.id\)/.test(tablet), 'La tablette coche les articles a partir de checked');

// v6 : hors-ligne renforce, interface cuisine, historique des achats.
const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
assert(/mode === 'navigate'/.test(sw), 'Service worker : reseau d abord pour les pages');
assert(/scan-courses-v7/.test(sw), 'Cache service worker mis a jour');
assert(html.includes('id="net-status"') && /updateNetStatus/.test(inline[1]), 'Indicateur hors-ligne');
assert(/min-height:52px/.test(html), 'Gros boutons pour la cuisine');
assert(/archiveHistory\(\);data\.items=\[\]/.test(inline[1]), 'Archivage avant de vider les scans');
assert(/acheté\(s\)/.test(inline[1]), 'Historique avec nombre d achates');
assert(/<small>v7<\/small>/.test(html), 'Version mobile v7');
assert(html.includes('id="clear"') && html.includes('Vider les scans'), 'Bouton visible pour vider les scans');
assert(/data\.items=\[\];data\.last=null;data\.id=/.test(inline[1]), 'Vidage des scans avec nouveau lot');
assert(/La liste de courses sera conservée/.test(inline[1]), 'Le vidage conserve la liste de courses');
