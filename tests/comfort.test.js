const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

// Preferences confort par defaut apres le demarrage.
{
  const { sandbox, docEl } = createSandbox();
  runApp(sandbox, ';(() => {})()');
  assertEqual(docEl.getAttribute('data-accent'), 'teal', 'Accent par defaut : teal');
  assertEqual(docEl.style.fontSize, '', 'Taille de texte par defaut : normale');
  assert(!docEl.classList.contains('high-contrast'), 'Contraste renforce desactive par defaut');
}

// applyComfortPrefs applique l'accent, la taille du texte et le contraste.
{
  const { sandbox, docEl } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.accentColor = 'rose';
      state.textSize = 'large';
      state.highContrast = true;
      applyComfortPrefs();
      const large = document.documentElement.style.fontSize;
      state.textSize = 'xlarge';
      applyComfortPrefs();
      return {
        accent: document.documentElement.getAttribute('data-accent'),
        large,
        xlarge: document.documentElement.style.fontSize,
        contrast: document.documentElement.classList.contains('high-contrast'),
      };
    })()
  `);
  assertEqual(r.accent, 'rose', 'Accent rose applique');
  assertEqual(r.large, '18px', 'Taille Grand = 18px');
  assertEqual(r.xlarge, '20px', 'Taille Tres grand = 20px');
  assert(r.contrast, 'Contraste renforce actif');
}

// La normalisation des imports preservation les preferences valides
// et retombe sur les defauts pour les valeurs invalides.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const ok = normalizeImportedState({ accentColor: 'amber', textSize: 'xlarge', soundEnabled: false, highContrast: true, tasks: [] });
      const bad = normalizeImportedState({ accentColor: 'bogus', textSize: 'huge' });
      return {
        ok: ok.accentColor === 'amber' && ok.textSize === 'xlarge' && ok.soundEnabled === false && ok.highContrast === true,
        bad: bad.accentColor === 'teal' && bad.textSize === 'normal' && bad.soundEnabled === true && bad.highContrast === false,
      };
    })()
  `);
  assert(r.ok, 'Les preferences valides doivent etre preservees a l import');
  assert(r.bad, 'Les valeurs invalides doivent retomber sur les defauts');
}

// Le son des rappels : muet = aucun son, force = joue, active = joue.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.soundEnabled = false;
      const c0 = __getAudioCount();
      playReminderChime();
      const muted = __getAudioCount() === c0;
      playReminderChime(true);
      const forced = __getAudioCount() === c0 + 1;
      state.soundEnabled = true;
      playReminderChime();
      const enabled = __getAudioCount() === c0 + 2;
      return { muted, forced, enabled };
    })()
  `);
  assert(r.muted, 'Son coupe : aucun AudioContext ne doit etre cree');
  assert(r.forced, 'Le bouton Tester doit jouer le son meme si coupe');
  assert(r.enabled, 'Son active : le son doit etre joue');
}
