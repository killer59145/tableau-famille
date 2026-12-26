// Scan camera en option (v6.15) : bouton, modale, liberation de la camera, code invalide.

const { ROOT, fs, path, createSandbox, runApp, assert } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

assert(html.includes('id="btn-stock-camera"'), 'Bouton scan camera present');
assert(html.includes('id="stock-camera-modal"'), 'Modale camera presente');
assert(html.includes('id="stock-camera-video"'), 'Element video present');
assert(html.includes('id="stock-camera-close"'), 'Bouton fermer present');
assert(js.includes('BarcodeDetector'), 'Detection codes-barres utilisee');
assert(js.includes('getUserMedia'), 'Acces camera utilise');
assert(js.includes('.getTracks()'), 'Pistes camera liberees a la fermeture');
assert(js.includes('handleScan(code)'), 'Code scanne transmis a handleScan');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const before = stockList().length;
      handleScan('123');
      closeStockCamera();
      return { before, after: stockList().length };
    })()
  `);
  assert(r.after === r.before, 'Code invalide : stock inchange');
}

// Scan multiple (v6.16) : bouton, lot, validation des codes, mode single inchange.
assert(html.includes('id="btn-stock-camera-multi"'), 'Bouton scan multiple present');
assert(html.includes('id="stock-camera-batch"'), 'Zone de lot presente');
assert(html.includes('id="stock-camera-finish"'), 'Bouton terminer present');
assert(js.includes('finishStockCamera'), 'Validation du lot presente');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const valid = isValidScanCode('3760020502602');
      const invalid = isValidScanCode('123');
      const withLetters = isValidScanCode('abc3760020502602');
      stockCameraMulti = true;
      stockCameraBatch = [];
      const a = addScannedCode('3760020502602');
      const b = addScannedCode('123');
      const c = addScannedCode('3760020502603');
      const n = stockCameraBatch.length;
      const first = stockCameraBatch[0];
      stockCameraMulti = false;
      const single = addScannedCode('3760020502604');
      const nSingle = stockCameraBatch.length;
      closeStockCamera();
      const nAfterClose = stockCameraBatch.length;
      return { valid, invalid, withLetters, a, b, c, n, first, single, nSingle, nAfterClose };
    })()
  `);
  assert(r.valid === '3760020502602', 'Code EAN13 valide');
  assert(r.invalid === null, 'Code trop court refuse');
  assert(r.withLetters === '3760020502602', 'Lettres ignorees');
  assert(r.a === true && r.c === true, 'Ajouts valides en mode multiple');
  assert(r.b === false, 'Code invalide non ajoute');
  assert(r.n === 2, 'Deux produits dans le lot');
  assert(r.first === '3760020502602', 'Premier code du lot correct');
  assert(r.single === false, 'Mode single : ajout refuse');
  assert(r.nSingle === 2, 'Mode single : lot inchange');
  assert(r.nAfterClose === 0, 'Fermeture : lot vide');
}
