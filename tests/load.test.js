const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

const FIXTURE = {
  tasks: [{ id: 't-fix', title: 'TEST_FIXTURE_TASK', owner: 'Papa', done: false, date: '2026-01-01' }],
  customMembers: [{ name: 'Léa', color: '#ff0000' }],
};

// Regression v4.88 : une erreur d'initialisation renvoyait l'etat par defaut
// et ecrasait les donnees sauvegardees. Les donnees doivent etre rechargees.
{
  const { sandbox } = createSandbox({ storedState: FIXTURE });
  const r = runApp(sandbox, `
    ;(() => ({
      fixture: state.tasks.some((t) => t.title === 'TEST_FIXTURE_TASK'),
      member: state.customMembers.some((m) => m.name === 'Léa'),
    }))()
  `);
  assert(r.fixture, 'La tâche sauvegardée doit être rechargée au démarrage');
  assert(r.member, 'Le membre de famille personnalisé doit être rechargé');
}

// En cas d'erreur de lecture, les donnees brutes doivent être preservées (cle _RECOVERY).
{
  const { sandbox, localStorage } = createSandbox({ storedState: FIXTURE });
  runApp(sandbox, `
    ;(() => {
      localStorage.setItem(STORAGE_KEY, '{json corrompu');
      loadState();
    })()
  `);
  assertEqual(localStorage.getItem('DASHBOARD_TABLETTE_FAMILLE_RECOVERY'), '{json corrompu',
    'Les données brutes corrompues doivent être preservées dans la cle de recovery');
}

// saveState doit signaler un echec (quota) au lieu d'echouer en silence.
{
  const { sandbox, localStorage } = createSandbox({ storedState: FIXTURE });
  const r = runApp(sandbox, `
    ;(() => {
      const orig = localStorage.setItem;
      localStorage.setItem = () => { throw new Error('quota'); };
      const onQuota = saveState();
      localStorage.setItem = orig;
      const onSuccess = saveState();
      return { onQuota, onSuccess };
    })()
  `);
  assertEqual(r.onQuota, false, 'saveState doit renvoyer false quand le stockage est plein');
  assertEqual(r.onSuccess, true, 'saveState doit renvoyer true en cas de succes');
}
