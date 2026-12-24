// Tests du chiffrement des sauvegardes (AES-GCM + PBKDF2 via Web Crypto).

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

module.exports = (async () => {
  const { sandbox } = createSandbox();
  const r = await runApp(sandbox, `(async () => {
    const plain = JSON.stringify({ tasks: [{ title: 'Test' }], secret: 'données familiales' });
    const encrypted = await encryptBackupText(plain, 'motdepasse');
    const env = JSON.parse(encrypted);
    const roundtrip = await decryptBackupText(env, 'motdepasse');
    let wrongPasswordThrows = false;
    try { await decryptBackupText(env, 'mauvais'); } catch { wrongPasswordThrows = true; }
    let secondEncryptionDiffers = false;
    const encrypted2 = await encryptBackupText(plain, 'motdepasse');
    if (encrypted2 !== encrypted) secondEncryptionDiffers = true;
    return {
      format: env.format,
      complete: typeof env.salt === 'string' && env.salt.length > 0 && typeof env.iv === 'string' && env.iv.length > 0 && typeof env.data === 'string' && env.data.length > 0,
      roundtripOk: roundtrip === plain,
      wrongPasswordThrows,
      secondEncryptionDiffers,
      isEncrypted: isEncryptedBackup(env),
      notEncryptedForState: !isEncryptedBackup({ tasks: [] }) && !isEncryptedBackup(null),
    };
  })()`);

  assertEqual(r.format, 'tableau-famille-chiffre', 'Format du fichier chiffré');
  assert(r.complete, 'Enveloppe chiffrée complète (salt, iv, data)');
  assert(r.roundtripOk, 'Déchiffrement avec le bon mot de passe redonne le texte d’origine');
  assert(r.wrongPasswordThrows, 'Mauvais mot de passe : le déchiffrement doit échouer');
  assert(r.secondEncryptionDiffers, 'Deux chiffrements du même texte doivent différer (sel/IV aléatoires)');
  assert(r.isEncrypted, 'Détection du format chiffré à l’import');
  assert(r.notEncryptedForState, 'Un état normal ou null n’est pas détecté comme chiffré');
})();
