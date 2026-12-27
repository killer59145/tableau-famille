const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
assert(html.includes('id="tab-family"'), 'Le nouvel onglet Maison & famille doit exister');
assert(html.includes('data-tab="family"'), 'Le bouton de navigation Maison & famille doit exister');
assert(html.includes('id="family-entry-modal"'), 'La modale des carnets doit exister');
assert(html.includes('id="family-print-sheet"'), 'La feuille de planning imprimable doit exister');

{
  const { sandbox } = createSandbox({ storedState: { tasks: [] } });
  const result = runApp(sandbox, `;(() => ({
    keys: Object.keys(state.familyHub).sort().join(','),
    maintenance: Array.isArray(state.familyHub.maintenance),
  }))()`);
  assertEqual(result.keys, 'bills,birthdays,contacts,health,maintenance,recipes', 'Tous les carnets doivent être initialisés');
  assert(result.maintenance, 'Une ancienne sauvegarde doit recevoir un carnet d’entretien vide');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = emptyFamilyHub();
    const unsafe = normalizeFamilyHub({ maintenance: [{ id: 'm1', name: 'Chaudière', photo: 'javascript:alert(1)' }] });
    const created = upsertFamilyEntry('bills', '', { name: 'Électricité', amount: '84.50', dueDate: '2026-12-31', paid: false, notes: '<b>test</b>' }, '');
    const invalid = upsertFamilyEntry('contacts', '', { name: '', category: 'Médecin', phone: '', notes: '' });
    const toggled = toggleFamilyFlag('bills', created.id, 'paid');
    const entryHtml = familyEntryHtml('bills', created);
    const removed = deleteFamilyEntry('bills', created.id);
    return {
      unsafePhoto: unsafe.maintenance[0].photo,
      amount: created.amount,
      invalidRejected: invalid === null,
      toggled: toggled && created.paid === true,
      escaped: entryHtml.includes('&lt;b&gt;test&lt;/b&gt;') && !entryHtml.includes('<b>test</b>'),
      removed: removed && state.familyHub.bills.length === 0,
    };
  })()`);
  assertEqual(result.unsafePhoto, '', 'Une photo importée doit être une image de données sûre');
  assertEqual(result.amount, '84.50', 'Le montant de la facture doit être conservé');
  assert(result.invalidRejected, 'Un contact sans nom doit être refusé');
  assert(result.toggled, 'Le statut payé/à payer doit pouvoir être changé');
  assert(result.escaped, 'Les notes doivent être échappées dans les fiches');
  assert(result.removed, 'Une fiche doit pouvoir être supprimée');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = emptyFamilyHub();
    const photo = 'data:image/jpeg;base64,AAAA';
    const recipe = upsertFamilyEntry('recipes', '', { name: 'Soupe', ingredients: 'Légumes', steps: 'Cuire' }, photo);
    const edited = upsertFamilyEntry('recipes', recipe.id, { name: 'Soupe aux légumes', ingredients: 'Légumes', steps: 'Cuire doucement' });
    return { photoKept: edited.photo === photo, name: edited.name, count: state.familyHub.recipes.length };
  })()`);
  assert(result.photoKept, 'Modifier une recette sans changer sa photo doit la conserver');
  assertEqual(result.name, 'Soupe aux légumes', 'La modification d’une fiche doit être enregistrée');
  assertEqual(result.count, 1, 'La modification ne doit pas créer de doublon');
}

{
  const fixture = {
    tasks: [],
    familyHub: {
      recipes: [{ id: 'r1', name: 'Soupe', ingredients: 'Légumes', steps: 'Cuire', photo: 'data:image/jpeg;base64,AAAA' }],
      health: [{ id: 'h1', person: 'Hugo', name: 'Contrôle', date: '2026-12-28', contact: '06 12 34 56 78', notes: 'À noter' }],
    },
  };
  const { sandbox } = createSandbox({ storedState: fixture });
  const result = runApp(sandbox, `;(() => {
    const copy = normalizeImportedState(JSON.parse(JSON.stringify(state)));
    return { recipe: copy.familyHub.recipes[0]?.name, health: copy.familyHub.health[0]?.name, photo: copy.familyHub.recipes[0]?.photo };
  })()`);
  assertEqual(result.recipe, 'Soupe', 'Les recettes doivent survivre à une sauvegarde/import');
  assertEqual(result.health, 'Contrôle', 'Le carnet de santé doit survivre à une sauvegarde/import');
  assertEqual(result.photo, 'data:image/jpeg;base64,AAAA', 'La photo doit survivre à une sauvegarde/import');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const iso = '2026-12-28';
    state.tasks = [{ id: 'p1', title: 'Tâche <urgent>', owner: 'Papa', recurrence: 'once', dueDate: iso, done: false }];
    state.meals = [{ day: 'Lundi', lunch: 'Pâtes < Maison', dinner: 'Soupe' }];
    state.agenda = [{ id: 'a1', title: 'Dentiste', date: iso, time: '09:30', who: 'Hugo', recurrence: 'once' }];
    state.familyHub = emptyFamilyHub();
    upsertFamilyEntry('health', '', { person: 'Hugo', name: 'Contrôle', date: iso, time: '10:00', contact: '06 12 34 56 78', notes: '' });
    const planning = buildFamilyPlanningHtml(iso);
    return {
      task: planning.includes('Tâche &lt;urgent&gt;'),
      meal: planning.includes('Pâtes &lt; Maison'),
      event: planning.includes('Dentiste'),
      health: planning.includes('Contrôle'),
      escaped: !planning.includes('<urgent>'),
    };
  })()`);
  assert(result.task && result.meal && result.event && result.health, 'Le planning doit contenir tâches, repas, rendez-vous et santé');
  assert(result.escaped, 'Le planning doit échapper le contenu saisi');
}
