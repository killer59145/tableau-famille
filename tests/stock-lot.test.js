// Lot v6.17 : unites, photo produit, rayon a l'ajout, synchro des listes en fusion.

const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const phone = fs.readFileSync(path.join(ROOT, 'scan-courses', 'index.html'), 'utf8');

assert(html.includes('id="stock-manual-unit"'), 'Select unite dans le formulaire manuel');
assert(html.includes('id="grocery-add-aisle"'), 'Select rayon a l ajout');
assert(html.includes('id="grocery-import"'), 'Bouton recevoir une liste');
assert(js.includes('data-f="unit"'), 'Select unite dans la ligne stock');
assert(js.includes('data-f="photo"'), 'Bouton photo dans la ligne stock');
assert(js.includes('fileToPhotoDataUrl'), 'Conversion photo presente');
assert(js.includes('mergeGroceryItems'), 'Fusion des listes presente');
assert(phone.includes('skipped'), 'Import telephone en fusion');
assert(phone.includes('shop:(data.shop||[]).map'), 'Export telephone inclut la liste courses');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.stock = []; state.products = {}; state.groceries = []; state.aisles = {};
      const e1 = stockAdd('Lait', '', 'frigo', 'litre');
      const e2 = stockAdd('Lait', '', 'frigo', 'litre');
      const unitDefault = newStockEntry('Pain', '', 'placard', 30).unit;
      productMemory()['n:café'] = { photo: 'data:image/jpeg;base64,xyz', unit: 'paquet' };
      const e3 = stockAdd('Café', '', 'placard');
      const photoOk = e3.photo === 'data:image/jpeg;base64,xyz';
      const unitOk = e3.unit === 'paquet';
      addGroceryItem('Lait', 'Frais');
      const aisleIdx = aisleOf('Lait');
      const rep1 = mergeGroceryItems([{ text: 'Lait', checked: false }, { text: 'Pain', aisle: 'Boulangerie' }]);
      const rep2 = mergeGroceryItems([{ text: 'Lait', checked: true }, { text: 'Pain', checked: true }]);
      return {
        qty: e1.qty, unit: e1.unit, same: e1 === e2, unitDefault, photoOk, unitOk, aisleIdx,
        rep1, rep2, groceries: state.groceries.length,
        laitChecked: state.groceries.find((g) => g.text === 'Lait').checked,
      };
    })()
  `);
  assertEqual(r.qty, 2, 'Deux ajouts du meme produit = quantite 2');
  assertEqual(r.unit, 'litre', 'Unite litre conservee');
  assert(r.same === true, 'Meme ligne de stock reutilisee');
  assertEqual(r.unitDefault, 'pièce', 'Unite par defaut = piece');
  assert(r.photoOk === true, 'Photo memoirisee reusee au prochain ajout');
  assert(r.unitOk === true, 'Unite memoirisee reusee au prochain ajout');
  assertEqual(r.aisleIdx, 3, 'Rayon Frais assigne a l ajout');
  assertEqual(r.rep1.added, 1, 'Fusion : un ajout');
  assertEqual(r.rep1.skipped, 1, 'Fusion : un doublon ignore');
  assertEqual(r.rep2.updated, 2, 'Fusion : deux cases cochees mises a jour');
  assertEqual(r.groceries, 2, 'Pas de doublon dans la liste');
  assert(r.laitChecked === true, 'Case Lait cochee apres fusion');
}
