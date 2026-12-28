const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
assert(html.includes('id="tab-family"'), 'Le nouvel onglet Maison & famille doit exister');
assert(html.includes('data-tab="family"'), 'Le bouton de navigation Maison & famille doit exister');
assert(html.includes('id="family-entry-modal"'), 'La modale des carnets doit exister');
assert(!html.includes('family-print-sheet'), 'L’impression du planning doit être supprimée');
assert(!js.includes('printFamilyPlanning'), 'Le code d’impression doit être supprimé');
assert(html.includes('meals-lower-grid'), 'La page Repas doit avoir une structure réorganisée');
assert(html.includes('id="dish-steps"') && html.includes('id="dish-photo"'), 'Les recettes doivent avoir des étapes et une photo dans Repas');
assert((html.match(/<details open class="panel-card settings-disclosure"/g) || []).length >= 7, 'Les blocs des réglages doivent être ouverts');

{
  const { sandbox } = createSandbox({ storedState: { tasks: [] } });
  const result = runApp(sandbox, `;(() => ({
    keys: Object.keys(state.familyHub).sort().join(','),
    groups: FAMILY_HUB_GROUPS.map((group) => group.id).join(','),
    maintenance: Array.isArray(state.familyHub.maintenance),
  }))()`);
  assertEqual(result.keys, 'bills,birthdays,contacts,health,maintenance', 'Les cinq carnets restants doivent être initialisés');
  assertEqual(result.groups, 'bord,maison,famille', 'Maison & famille doit avoir un tableau de bord puis deux onglets');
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
    const recipe = { id: 'r1', name: 'Soupe', ingredients: 'Légumes\\nCarottes', steps: 'Cuire doucement', photo: 'data:image/jpeg;base64,AAAA' };
    const first = normalizeDishes({ dishes: [], familyHub: { recipes: [recipe] } });
    const second = normalizeDishes({ dishes: first, familyHub: { recipes: [recipe] } });
    const unsafe = normalizeDishes({ dishes: [{ id: 'd1', name: 'Plat', ingredients: [], photo: 'javascript:alert(1)' }] });
    return {
      count: first.length,
      id: first[0]?.id,
      ingredients: first[0]?.ingredients.join('|'),
      steps: first[0]?.steps,
      photo: first[0]?.photo,
      idempotent: second.length === 1,
      unsafePhoto: unsafe[0]?.photo,
    };
  })()`);
  assertEqual(result.count, 1, 'Une recette doit être migrée vers les plats');
  assertEqual(result.id, 'recipe-r1', 'La migration doit conserver un identifiant stable');
  assertEqual(result.ingredients, 'Légumes|Carottes', 'Les ingrédients migrés doivent devenir une liste');
  assertEqual(result.steps, 'Cuire doucement', 'Les étapes de la recette doivent être conservées');
  assertEqual(result.photo, 'data:image/jpeg;base64,AAAA', 'La photo de la recette doit être conservée');
  assert(result.idempotent, 'La migration ne doit pas créer de doublon');
  assertEqual(result.unsafePhoto, '', 'Une photo de plat importée doit être sûre');
}

{
  const fixture = {
    tasks: [{ id: 't1', title: 'Tâche', owner: 'Papa', recurrence: 'once', done: false }],
    profileNames: { Papa: 'Père', Hugo: 'Lucas' },
    familyHub: { bills: [{ id: 'b1', name: 'Eau', amount: '30', paid: true }] },
    dishes: [{ id: 'd1', name: 'Soupe', ingredients: ['Légumes'], steps: 'Cuire', photo: 'data:image/jpeg;base64,AAAA' }],
  };
  const { sandbox } = createSandbox({ storedState: fixture });
  const result = runApp(sandbox, `;(() => {
    const copy = normalizeImportedState(JSON.parse(JSON.stringify(state)));
    return {
      papa: copy.profileNames.Papa,
      hugo: copy.profileNames.Hugo,
      owner: copy.tasks.find((task) => task.id === 't1')?.owner,
      label: profileLabel('Papa'),
      bill: copy.familyHub.bills[0]?.name,
      dish: copy.dishes[0]?.name,
      steps: copy.dishes[0]?.steps,
    };
  })()`);
  assertEqual(result.papa, 'Père', 'Le nouveau prénom de Papa doit survivre à la sauvegarde');
  assertEqual(result.hugo, 'Lucas', 'Le nouveau prénom de Hugo doit survivre à la sauvegarde');
  assertEqual(result.owner, 'Papa', 'Le renommage ne doit pas modifier le responsable enregistré');
  assertEqual(result.label, 'Père', 'Le nom affiché doit utiliser le nouvel alias');
  assertEqual(result.bill, 'Eau', 'Les carnets doivent survivre à la sauvegarde');
  assertEqual(result.dish, 'Soupe', 'Les recettes doivent survivre à la sauvegarde');
  assertEqual(result.steps, 'Cuire', 'Les étapes doivent survivre à la sauvegarde');
}

{
  const { sandbox } = createSandbox({ storedState: { tasks: [{ id: 't1', title: 'Tâche', owner: 'Papa' }] } });
  const result = runApp(sandbox, `;(() => {
    renderOwnerControls = () => {};
    renderProfilesUI = () => {};
    renderAll = () => {};
    const duplicate = renameFixedOwner('Papa', 'Maman');
    const changed = renameFixedOwner('Papa', 'Père');
    return { duplicate, changed, label: profileLabel('Papa'), owner: state.tasks.find((task) => task.id === 't1')?.owner, saved: JSON.parse(localStorage.getItem(STORAGE_KEY)).profileNames.Papa };
  })()`);
  assertEqual(result.duplicate, false, 'Un prénom déjà utilisé doit être refusé');
  assertEqual(result.changed, true, 'Le renommage d’un profil doit fonctionner');
  assertEqual(result.label, 'Père', 'Le nouveau prénom doit être affiché');
  assertEqual(result.owner, 'Papa', 'Le renommage doit conserver l’identifiant interne');
  assertEqual(result.saved, 'Père', 'Le nouveau prénom doit être sauvegardé');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const today = todayISO();
    const soon = addDaysISO(today, 5);
    const later = addDaysISO(today, 60);
    const past = addDaysISO(today, -5);
    state.familyHub = normalizeFamilyHub({
      bills: [
        { id: 'b1', name: '<b>Électricité</b>', amount: '30', dueDate: past, paid: false },
        { id: 'b2', name: 'Eau', amount: '20', dueDate: soon, paid: false },
        { id: 'b3', name: 'Gaz', amount: '100', dueDate: soon, paid: true },
      ],
      health: [
        { id: 'h1', person: 'Hugo', name: 'Dentiste', date: soon, time: '17:30' },
        { id: 'h2', person: 'Papa', name: 'Ancien rendez-vous', date: past },
      ],
      maintenance: [
        { id: 'm1', name: 'Chaudière', nextService: soon, category: 'Chauffage' },
        { id: 'm2', name: 'Ancien entretien', nextService: past },
      ],
      birthdays: [
        { id: 'a1', person: 'Lucas', date: '2000-' + soon.slice(5), gift: 'Livre' },
        { id: 'a2', person: 'Plus tard', date: '2000-' + later.slice(5) },
      ],
      contacts: [{ id: 'c1', name: 'Dr Martin' }, { id: 'c2', name: 'Plombier' }],
    });
    const stats = familyDashboardStats();
    const html = familyDashboardHtml();
    return {
      defaultTab: familyHubTab,
      bills: stats.bills.length,
      health: stats.health.length,
      maintenance: stats.maintenance.length,
      birthdays: stats.birthdays.length,
      contacts: stats.contacts,
      total: stats.bills.reduce((sum, entry) => sum + Number(entry.amount), 0),
      overdue: html.includes('family-overdue'),
      escaped: html.includes('&lt;b&gt;Électricité&lt;/b&gt;') && !html.includes('<b>Électricité</b>'),
      quickActions: ['bills', 'maintenance', 'contacts', 'birthdays', 'health'].every((key) => html.includes('data-family-add="' + key + '"')),
      nextYear: familyNextBirthday('2000-01-01', '2026-12-31'),
    };
  })()`);
  assertEqual(result.defaultTab, 'bord', 'La page Maison & famille doit ouvrir sur son tableau de bord');
  assertEqual(result.bills, 2, 'Seules les factures non payées doivent compter');
  assertEqual(result.health, 1, 'Seuls les rendez-vous à venir doivent compter');
  assertEqual(result.maintenance, 1, 'Seuls les prochains entretiens doivent compter');
  assertEqual(result.birthdays, 1, 'Seuls les anniversaires des 30 prochains jours doivent compter');
  assertEqual(result.contacts, 2, 'Le nombre de contacts doit alimenter le tableau de bord');
  assertEqual(result.total, 50, 'Le total des factures à payer doit être exact');
  assert(result.overdue, 'Une échéance dépassée doit être visible');
  assert(result.escaped, 'Les noms des carnets doivent être échappés dans le tableau de bord');
  assert(result.quickActions, 'Chaque carnet doit avoir un ajout rapide');
  assertEqual(result.nextYear, '2027-01-01', 'Un anniversaire passé doit être reporté à l’année suivante');
}
