// Tests de l'ambiance saisonniere (v5.1).

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

// Les 4 saisons sont correctement detectees.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => ({
      hiver: currentSeason(new Date(2026, 0, 15)),
      printemps: currentSeason(new Date(2026, 3, 15)),
      ete: currentSeason(new Date(2026, 6, 15)),
      automne: currentSeason(new Date(2026, 9, 15)),
    }))()
  `);
  assertEqual(r.hiver, 'hiver', 'Janvier = hiver');
  assertEqual(r.printemps, 'printemps', 'Avril = printemps');
  assertEqual(r.ete, 'ete', 'Juillet = ete');
  assertEqual(r.automne, 'automne', 'Octobre = automne');
}

// Par defaut, l'ambiance saisonniere est active.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, 'DEFAULT_STATE.seasonDecor');
  assertEqual(r, true, 'seasonDecor doit etre active par defaut');
}

// Le decor ne s affine que si l'option est active.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.seasonDecor = false;
      const off = renderSeasonDecor();
      state.seasonDecor = true;
      const on = renderSeasonDecor();
      return { off, on };
    })()
  `);
  assertEqual(r.off, 0, 'Desactive : aucune decoration');
  assertEqual(r.on, 10, 'Active : 10 decorations');
}
