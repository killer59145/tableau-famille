const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

assert(js.includes('data-sk-buy-delete'), 'Les articles à racheter doivent avoir un bouton de suppression individuelle');
assert(js.includes('associatedStockCodes'), 'Les codes-barres associés doivent être disponibles dans la fiche produit');
assert(js.includes('data-sk-open="${escapeHtml(x.id)}" aria-label="Voir les codes-barres"'), 'La fiche produit doit être accessible par un bouton codes-barres');
assert(js.includes('data-t="qty"') && js.includes('data-t="qty-more"') && js.includes('data-t="unit"'), 'La page À ranger doit permettre de changer quantité et unité');

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.stock = []; state.products = {}; state.groceries = [];
    const code = '3274080001005';
    stockAdd('Produit ' + code, code, 'placard');
    stockAdd('CRISTALINE Eau De Source 6x1.5L · Cristaline', code, 'placard');
    mergeDuplicates();
    const entry = stockList()[0];
    return { count: stockList().length, name: entry.name, qty: entry.qty, codes: associatedStockCodes(entry) };
  })()`);
  assertEqual(result.count, 1, 'Un code inconnu puis connu ne doit pas créer deux lignes');
  assert(result.name.includes('CRISTALINE'), 'Le nom connu doit remplacer le nom générique');
  assertEqual(result.qty, 2, 'Les deux scans du même code doivent être regroupés');
  assert(result.codes.includes('3274080001005'), 'Le code-barres doit rester associé au produit');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const code = '3274080001005';
    state.stock = [
      { id: 'generic', name: 'Produit ' + code, code, place: 'placard', qty: 1, unit: 'pièce', expiry: '', openedAt: '', openDays: 30, todo: true },
      { id: 'known', name: 'CRISTALINE Eau De Source 6x1.5L · Cristaline', code, codes: ['0000000000001'], place: 'frigo', qty: 2, unit: 'bouteille', expiry: '', openedAt: '', openDays: 3, todo: true },
      { id: 'other', name: 'Autre produit', code: '9999999999999', place: 'placard', qty: 4, unit: 'pièce', expiry: '', openedAt: '', openDays: 30 },
    ];
    state.products = {}; state.groceries = [{ id: 'g1', text: 'Produit ' + code, checked: false, stockKey: 'n:produit ' + code }];
    mergeDuplicates();
    const entry = stockList().find((x) => x.id !== 'other');
    return { count: stockList().length, name: entry.name, qty: entry.qty, unit: entry.unit, codes: associatedStockCodes(entry), grocery: state.groceries[0]?.text };
  })()`);
  assertEqual(result.count, 2, 'Seules les références partageant le code doivent fusionner');
  assert(result.name.includes('CRISTALINE'), 'La fusion doit conserver le nom connu');
  assertEqual(result.qty, 3, 'La fusion doit additionner les quantités');
  assertEqual(result.unit, 'bouteille', 'La fusion doit conserver une unité exploitable');
  assert(result.codes.includes('0000000000001'), 'La fusion doit réunir tous les codes associés');
  assert(result.grocery.includes('CRISTALINE'), 'La liste à racheter doit suivre le nom après fusion');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const code = '3274080001005';
    state.stock = [{ id: 'generic', name: 'Produit ' + code, code, place: 'placard', qty: 1, unit: 'pièce', expiry: '', openedAt: '', openDays: 30, todo: true }];
    state.products = {};
    state.groceries = [{ id: 'g1', text: 'Produit ' + code, checked: false, stockKey: 'n:produit ' + code }];
    const kept = applyProductName(code, 'CRISTALINE Eau De Source 6x1.5L · Cristaline');
    return { count: stockList().length, name: kept.name, grocery: state.groceries[0].text, stockKey: state.groceries[0].stockKey };
  })()`);
  assertEqual(result.count, 1, 'La résolution du nom ne doit pas dupliquer le produit');
  assert(result.name.includes('CRISTALINE'), 'Le nom résolu doit être appliqué au stock');
  assert(result.grocery.includes('CRISTALINE'), 'La liste à racheter doit suivre le nom résolu');
  assert(result.stockKey.startsWith('n:cristaline'), 'La clé de la liste à racheter doit être mise à jour');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.stock = []; state.products = {}; state.groceries = [];
    const code = '3274080001005';
    const entry = stockAdd('CRISTALINE Eau De Source 6x1.5L · Cristaline', code, 'placard');
    entry.codes = ['0000000000001'];
    productMemory()['0000000000001'] = { name: entry.name };
    setStockQuantity(entry, 6, 'bouteille');
    return { qty: entry.qty, unit: entry.unit, memoryUnit: productMemory()[code].unit, codes: associatedStockCodes(entry) };
  })()`);
  assertEqual(result.qty, 6, 'La quantité d’un pack doit pouvoir être corrigée à 6');
  assertEqual(result.unit, 'bouteille', 'L’unité doit pouvoir passer en bouteilles');
  assertEqual(result.memoryUnit, 'bouteille', 'L’unité corrigée doit être mémorisée pour les scans suivants');
  assert(result.codes.includes('0000000000001'), 'La fiche doit afficher tous les codes associés');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.stock = []; state.products = {};
    state.groceries = [
      { id: 'bad', text: 'Produit 123', checked: false, stockKey: 'n:produit 123' },
      { id: 'keep', text: 'Pain', checked: false },
      { id: 'done', text: 'Lait', checked: true },
    ];
    const removed = removeGroceryItem('bad');
    const missing = removeGroceryItem('bad');
    return { removed, missing, ids: state.groceries.map((g) => g.id) };
  })()`);
  assert(result.removed === true, 'Un article à racheter doit pouvoir être supprimé individuellement');
  assert(result.missing === false, 'Une suppression déjà faite ne doit pas échouer');
  assertEqual(result.ids.join(','), 'keep,done', 'Les autres articles et les articles cochés doivent être conservés');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.stock = []; state.products = {}; state.groceries = [];
    lookupProduct = async () => '';
    const code = '3274080001005';
    const total = importScanItems([
      { code, name: 'CRISTALINE Eau De Source 6x1.5L · Cristaline', qty: 1 },
      { code, name: 'Produit ' + code, qty: 2 },
    ]);
    const entry = stockList()[0];
    return { total, count: stockList().length, qty: entry.qty, name: entry.name };
  })()`);
  assertEqual(result.total, 3, 'L’import doit conserver les quantités du scan');
  assertEqual(result.count, 1, 'L’import doit regrouper les lignes portant le même code');
  assertEqual(result.qty, 3, 'Les quantités importées doivent être additionnées sur la ligne unique');
  assert(result.name.includes('CRISTALINE'), 'L’import doit conserver le nom connu plutôt que le nom générique');
}
