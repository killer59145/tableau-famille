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
