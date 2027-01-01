const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
assert(html.includes('id="tab-family"'), 'Le nouvel onglet Maison & famille doit exister');
assert(!html.includes('id="btn-open-family"'), 'Le bouton maison de l’en-tête doit être retiré');
assert(!html.includes('id="btn-open-mobilite"'), 'Le raccourci direct Mobilité doit être retiré de l’en-tête');
assert(html.includes('data-tab="family"'), 'Le bouton de navigation Maison & famille doit exister');
assert(html.includes('id="family-entry-modal"'), 'La modale des carnets doit exister');
assert(!html.includes('family-print-sheet'), 'L’impression du planning doit être supprimée');
assert(!js.includes('printFamilyPlanning'), 'Le code d’impression doit être supprimé');
assert(js.includes("tab === 'mobilite'") && js.includes("openMobilitePage('accueil')"), 'Le sous-menu Mobilité doit ouvrir directement son tableau de bord');
assert(js.includes('button.dataset.homeProfile') && js.includes('openHomeProfileUniverse(button.dataset.homeProfile)'), 'Les pastilles Maison & famille doivent utiliser les liens du dashboard principal');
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
  assertEqual(result.groups, 'bord,maison,famille,mobilite', 'Maison & famille doit avoir le tableau de bord, Maison, Foyer et Mobilité');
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
    const shortcutsHtml = familyProfileShortcutsHtml();
    return {
      defaultTab: familyHubTab,
      bills: stats.bills.length,
      health: stats.health.length,
      maintenance: stats.maintenance.length,
      birthdays: stats.birthdays.length,
      contacts: stats.contacts,
      total: stats.bills.reduce((sum, entry) => sum + Number(entry.amount), 0),
      noKpis: !html.includes('family-kpis') && !html.includes('Actions rapides'),
      noDuplicateCards: !html.includes('Factures & Budget') && !html.includes('Rendez-vous à venir'),
      badges: html.includes('family-card-badge') && html.includes('à venir') && html.includes('à prévoir') && html.includes('enregistré'),
      keptCards: html.includes('Prochains anniversaires') && html.includes('Mobilité') && html.includes('Contacts & Urgences') && html.includes('Entretien'),
      birthdayAdd: html.includes('data-family-add="birthdays"'),
      profileShortcuts: shortcutsHtml.includes('data-home-profile="Hugo"') && shortcutsHtml.includes('data-home-profile="Pom-Pom"') && shortcutsHtml.includes('data-family-add-profile="1"'),
      profileMarkup: shortcutsHtml.includes('home-profile-button') && shortcutsHtml.includes('home-profile-photo') && shortcutsHtml.includes('home-add-member'),
      noFilterState: typeof familyDashboardProfileFilter === 'undefined',
      mobiliteAction: html.includes('data-family-open-mobilite="accueil"'),
      singleMobiliteLink: (html.match(/Ouvrir Mobilité/g) || []).length === 1,
      emergency: html.includes('112 / SAMU'),
      maintenanceFilters: html.includes('data-family-maintenance-filter') && html.includes('Ouvrir le carnet commun'),
      nextYear: familyNextBirthday('2000-01-01', '2026-12-31'),
    };
  })()`);
  assertEqual(result.defaultTab, 'bord', 'La page Maison & famille doit ouvrir sur son tableau de bord');
  assertEqual(result.bills, 2, 'Seules les factures non payées doivent compter');
  assertEqual(result.health, 1, 'Seuls les rendez-vous à venir doivent compter');
  assertEqual(result.maintenance, 1, 'Seuls les prochains entretiens doivent compter');
  assertEqual(result.birthdays, 2, 'Tous les prochains anniversaires doivent compter, sans limite de 30 jours');
  assertEqual(result.contacts, 2, 'Le nombre de contacts doit alimenter le tableau de bord');
  assertEqual(result.total, 50, 'Le total des factures à payer doit être exact');
  assert(result.noKpis, 'Les compteurs KPI et la barre Actions rapides doivent être supprimés du tableau de bord');
  assert(result.noDuplicateCards, 'Les cartes Factures & Budget et Rendez-vous a venir ne doivent pas etre dupliquees dans Maison & famille');
  assert(result.badges, 'Les cartes conservees doivent afficher des badges de statut compacts');
  assert(result.keptCards, 'Les cartes Entretien, Prochains anniversaires, Mobilite et Contacts & Urgences doivent rester');
  assert(result.birthdayAdd, 'La carte anniversaires doit garder son bouton + Ajouter');
  assert(result.profileShortcuts, 'Les pastilles Hugo, Pom-Pom et le bouton + doivent reprendre les raccourcis du dashboard');
  assert(result.profileMarkup, 'Les pastilles doivent utiliser le markup et les classes du dashboard principal');
  assert(result.noFilterState, 'Le filtre du tableau de bord doit être retiré');
  assert(result.mobiliteAction, 'Le bouton Mobilité doit ouvrir l’écran Mobilité');
  assert(result.singleMobiliteLink, 'Le tableau de bord ne doit pas dupliquer le lien Mobilité');
  assert(result.emergency, 'Le contact d’urgence 112 / SAMU doit être visible');
  assert(result.maintenanceFilters, 'La carte Entretien doit garder ses filtres et le bouton Ouvrir le carnet commun');
  assertEqual(result.nextYear, '2027-01-01', 'Un anniversaire passé doit être reporté à l’année suivante');
}

{
  const { sandbox, localStorage } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({ maintenance: [{ id: 'home-1', name: 'Chaudière', category: 'Chauffage', cost: '120', lastService: '2026-01-01', nextService: '2026-02-01' }] });
    state.mobilite.maintenance = [{ id: 'vehicle-1', vehicleId: 'veh-clio', type: 'Vidange', date: '2026-01-02', cost: '248', garage: 'Garage' }];
    const entries = familySharedMaintenanceEntries();
    familySharedMaintenanceFilter = 'vehicle';
    const vehicleHtml = familySharedMaintenanceCard();
    familySharedMaintenanceFilter = 'home';
    const homeHtml = familySharedMaintenanceCard();
    mobiliteBudgetSync();
    mobiliteBudgetSync();
    saveState();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const normalized = normalizeImportedState(saved);
    const linked = state.budget.depenses.filter((entry) => entry.source === 'mobilite' || entry.source === 'maison');
    return {
      count: entries.length,
      vehicleOnly: vehicleHtml.includes('Vidange') && !vehicleHtml.includes('Chaudière'),
      homeOnly: homeHtml.includes('Chaudière') && !homeHtml.includes('Vidange'),
      hub: familyUniverseHtml().includes('pas de pages séparées') && familyUniverseHtml().includes('data-family-open-mobilite="vehicules"'),
      linked: linked.length,
      total: linked.reduce((sum, entry) => sum + entry.montant, 0),
      homeSource: linked.find((entry) => entry.source === 'maison')?.source,
      vehicleSource: linked.find((entry) => entry.source === 'mobilite')?.source,
      savedCount: saved.budget.depenses.filter((entry) => entry.source === 'maison' || entry.source === 'mobilite').length,
      normalizedCount: normalized.budget.depenses.filter((entry) => entry.source === 'maison' || entry.source === 'mobilite').length,
    };
  })()`);
  assertEqual(result.count, 2, 'Le carnet commun doit rassembler Maison et Véhicules');
  assert(result.vehicleOnly, 'Le filtre Véhicules doit masquer l’entretien de la maison');
  assert(result.homeOnly, 'Le filtre Maison doit masquer l’entretien du véhicule');
  assert(result.hub, 'Mobilité doit être un sous-menu de l’espace commun, sans page par membre');
  assertEqual(result.linked, 2, 'Les deux entretiens doivent être synchronisés sans doublon');
  assertEqual(result.total, 368, 'Le Budget doit additionner les deux sources');
  assertEqual(result.homeSource, 'maison', 'L’entretien de la maison doit garder sa source');
  assertEqual(result.vehicleSource, 'mobilite', 'L’entretien du véhicule doit garder sa source');
  assertEqual(result.savedCount, 2, 'Les sources doivent être conservées dans la sauvegarde');
  assertEqual(result.normalizedCount, 2, 'Les sources doivent survivre à la réimportation');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'bord';
    renderFamilyHub();
    const dashboard = root.innerHTML;
    familyHubTab = 'mobilite';
    renderFamilyHub();
    return {
      dashboardShortcuts: dashboard.includes('family-profile-shortcuts') && dashboard.includes('data-home-profile="Hugo"'),
      mobilityShortcuts: root.innerHTML.includes('family-profile-shortcuts') && root.innerHTML.includes('data-family-jump="settings"'),
      filterRemoved: !root.innerHTML.includes('data-family-dashboard-profile') && !root.innerHTML.includes('family-dashboard-filter'),
      intermediatePage: root.innerHTML.includes('family-universe-grid'),
    };
  })()`);
  assert(result.dashboardShortcuts, 'Les raccourcis profils doivent être visibles sur le tableau de bord');
  assert(result.mobilityShortcuts, 'Les raccourcis profils et le bouton + doivent rester dans la barre Maison & famille');
  assert(result.filterRemoved, 'Le filtre doit être entièrement retiré de la barre Maison & famille');
  assertEqual(result.intermediatePage, false, 'L’ancienne page intermédiaire Foyer/Mobilité ne doit plus être rendue');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({
      maintenance: [
        { id: 'm1', name: 'Chaudière', category: 'Appareils', nextService: '2026-02-01' },
        { id: 'm2', name: 'VMC', category: 'Garanties', warranty: '12/2027' },
      ],
      bills: [
        { id: 'b1', name: 'Électricité', category: 'Énergies', amount: '84.50', paid: false },
        { id: 'b2', name: 'Box Internet', category: 'Internet / Box', amount: '30', paid: true, document: 'data:application/pdf;base64,AAAA' },
      ],
    });
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'maison';
    renderFamilyHub();
    const all = root.innerHTML;
    familyMaisonFilters.maintenance = 'Garanties';
    renderFamilyHub();
    const filtered = root.innerHTML;
    return {
      maintenanceTitle: all.includes('Équipements &amp; Entretien'),
      billsTitle: all.includes('Contrats &amp; Factures Maison'),
      syncAgenda: all.includes('Synchro Agenda ✓'),
      syncBudget: all.includes('Synchro Budget ✓'),
      statusBadges: all.includes('1 à prévoir') && all.includes('1 à payer'),
      maintenanceFilters: ['Tous', 'Appareils', 'Garanties', 'Réparations', 'Planning', 'Projets'].every((label) => all.includes(label)),
      billsFilters: ['Énergies', 'Internet / Box', 'Assurance Habitation', 'Factures &amp; Pièces Jointes'].every((label) => all.includes(label)),
      footerMaintenance: all.includes('Rappels &amp; Planning') && all.includes('1 révision programmée') && all.includes('Synchronisé avec l’Agenda général ✓'),
      footerBills: all.includes('Coffre-fort &amp; Justificatifs') && all.includes('1 document') && all.includes('synchronisées avec Budget ✓'),
      addButtons: (all.match(/data-family-add=/g) || []).length === 2,
      docBadge: all.includes('📎 Justificatif'),
      filterWorks: filtered.includes('VMC') && !filtered.includes('Chaudière'),
      emptyTextSync: true,
    };
  })()`);
  assert(result.maintenanceTitle, 'La carte Équipements & Entretien doit être présente dans l’onglet Maison');
  assert(result.billsTitle, 'La carte Contrats & Factures Maison doit être présente');
  assert(result.syncAgenda && result.syncBudget, 'Les badges Synchro Agenda et Synchro Budget doivent être affichés');
  assert(result.statusBadges, 'Les badges de statut à prévoir / à payer doivent être affichés');
  assert(result.maintenanceFilters && result.billsFilters, 'Les filtres de chaque carte doivent être présents sur une ligne');
  assert(result.footerMaintenance, 'Le bandeau Rappels & Planning synchronisé Agenda doit être affiché');
  assert(result.footerBills, 'Le bandeau Coffre-fort & Justificatifs synchronisé Budget doit être affiché');
  assert(result.addButtons, 'Chaque carte doit avoir son bouton + Ajouter en haut à droite');
  assert(result.docBadge, 'Un justificatif PDF doit être accessible depuis la ligne de facture');
  assert(result.filterWorks, 'Le filtre par catégorie doit filtrer les entrées de la carte');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({ maintenance: [], bills: [] });
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'maison';
    renderFamilyHub();
    const all = root.innerHTML;
    return {
      maintenanceEmpty: all.includes('Aucun équipement, entretien ou projet en cours') && all.includes('synchronisés avec Agenda, Tâches et Budget'),
      billsEmpty: all.includes('Aucun contrat ou facture enregistré') && all.includes('synchronisés avec l’onglet Budget'),
      zeroBadges: all.includes('0 à prévoir') && all.includes('0 à payer'),
      zeroFooter: all.includes('0 révision programmée') && all.includes('0 document'),
    };
  })()`);
  assert(result.maintenanceEmpty, 'L’état vide Entretien doit mentionner la synchro avec l’Agenda général');
  assert(result.billsEmpty, 'L’état vide Factures doit mentionner la synchro avec Budget sans doublon');
  assert(result.zeroBadges, 'Les badges de statut doivent afficher 0 à prévoir / 0 à payer à vide');
  assert(result.zeroFooter, 'Les bandeaux doivent afficher 0 révision programmée et 0 document');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({
      contacts: [
        { id: 'c1', name: 'Dr Martin', category: 'Médecins', phone: '0102030405' },
        { id: 'c2', name: 'Mamie', category: 'Famille & Proches', phone: '0601020304' },
      ],
      birthdays: [
        { id: 'a1', person: 'Wendy', date: '1990-01-18', gift: 'Livre', bought: false },
        { id: 'a2', person: 'Flavy', date: '1999-07-28', gift: '', bought: true },
      ],
      health: [{ id: 'h1', person: 'Papa', name: 'RDV', date: '2026-02-01' }],
    });
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'famille';
    renderFamilyHub();
    const all = root.innerHTML;
    familyFoyerFilters.birthdays = 'bought';
    renderFamilyHub();
    const boughtOnly = root.innerHTML;
    familyFoyerFilters.birthdays = 'all';
    familyFoyerFilters.contacts = 'Médecins';
    renderFamilyHub();
    const doctorsOnly = root.innerHTML;
    return {
      contactsTitle: all.includes('Carnet d&#x27;adresses') || all.includes("Carnet d'adresses"),
      birthdaysTitle: all.includes('Anniversaires &amp; Cadeaux'),
      noHealth: !all.includes('Santé de la famille'),
      contactsBadge: all.includes('2 enregistrés'),
      birthdaysBadge: all.includes('2 à venir'),
      contactFilters: ['Tous', 'Famille &amp; Proches', 'Médecins', 'Artisans', 'Urgences'].every((label) => all.includes(label)),
      birthdayFilters: ['À venir', 'Idées cadeaux', 'Achetés'].every((label) => all.includes(label)),
      urgencesBar: all.includes('Urgences : 112 (SAMU/Secours) · Centre Anti-poison · Médecin de garde'),
      budgetBar: all.includes('synchronisés avec l’onglet Budget ✓'),
      birthdayCard: all.includes('family-birthday-card') && all.includes('data-family-open-edit="birthdays"'),
      birthdayMeta: all.includes('(37 ans)') && all.includes('Prochain : 18/01/2027'),
      birthdayStatus: all.includes('Cadeau à prévoir') && all.includes('Cadeau acheté'),
      buyButton: all.includes('Marquer acheté'),
      noPermanentEditDelete: !all.includes('family-birthday-card') || !/family-birthday-card[\\s\\S]*?data-family-delete="birthdays"/.test(all.split('family-birthday-card')[1] || ''),
      addButtons: (all.match(/data-family-add=/g) || []).length === 2,
      boughtFilterWorks: boughtOnly.includes('Flavy') && !boughtOnly.includes('Wendy'),
      contactFilterWorks: doctorsOnly.includes('Dr Martin') && !doctorsOnly.includes('>Mamie<'),
    };
  })()`);
  assert(result.contactsTitle && result.birthdaysTitle, 'Les cartes Carnet d’adresses et Anniversaires & Cadeaux doivent être présentes');
  assert(result.noHealth, 'Le bloc Santé de la famille doit être supprimé de l’onglet Foyer');
  assert(result.contactsBadge && result.birthdaysBadge, 'Les badges de statut dynamique doivent être affichés');
  assert(result.contactFilters && result.birthdayFilters, 'Les filtres des deux cartes doivent être présents');
  assert(result.urgencesBar, 'Le bandeau Urgences 112 / anti-poison / médecin de garde doit être affiché');
  assert(result.budgetBar, 'Le bandeau de synchronisation Budget cadeaux doit être affiché');
  assert(result.birthdayCard && result.birthdayMeta && result.birthdayStatus && result.buyButton, 'Les fiches anniversaire doivent être allègées (nom, âge, prochain, état, Marquer acheté)');
  assert(result.noPermanentEditDelete, 'Les fiches anniversaire ne doivent pas afficher Modifier/Supprimer en permanence');
  assert(result.addButtons, 'Chaque carte Foyer doit avoir son bouton + Ajouter');
  assert(result.boughtFilterWorks && result.contactFilterWorks, 'Les filtres par catégorie/statut doivent filtrer les entrées');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({ contacts: [], birthdays: [] });
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'famille';
    renderFamilyHub();
    const all = root.innerHTML;
    return {
      emptyContacts: all.includes('Aucun contact enregistré'),
      emptyBirthdays: all.includes('Aucun anniversaire enregistré'),
      zeroBadge: all.includes('0 enregistré') && all.includes('0 à venir'),
    };
  })()`);
  assert(result.emptyContacts && result.emptyBirthdays, 'Les états vides Clairs doivent être affichés');
  assert(result.zeroBadge, 'Les badges doivent afficher 0 enregistré / 0 à venir à vide');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.familyHub = normalizeFamilyHub({
      maintenance: [
        { id: 'm1', name: 'Toiture', category: 'Projets', status: 'Devis en cours', estimate: '2500', nextService: '2026-03-01', document: 'data:application/pdf;base64,AAAA' },
        { id: 'm2', name: 'Chaudière', category: 'Appareils' },
      ],
      bills: [],
    });
    const root = { innerHTML: '' };
    document = { getElementById: (id) => id === 'tab-family' ? root : null };
    familyHubTab = 'maison';
    renderFamilyHub();
    const all = root.innerHTML;
    familyMaisonFilters.maintenance = 'Projets';
    renderFamilyHub();
    const projectsOnly = root.innerHTML;
    return {
      projectsFilter: all.includes('Projets'),
      projectHint: all.includes('Devis reliés à Budget') && all.includes('plannings à l’Agenda') && all.includes('étapes aux Tâches'),
      planningFooter: all.includes('Rappels &amp; Planning') && all.includes('Synchronisé avec l’Agenda général ✓'),
      projectCard: projectsOnly.includes('Toiture') && !projectsOnly.includes('Chaudière'),
      projectStatus: all.includes('Devis en cours'),
      projectDoc: all.includes('📎 Justificatif'),
      projectEstimate: all.includes('2 500,00') || all.includes('2500'),
    };
  })()`);
  assert(result.projectsFilter, 'Le filtre Projets doit être présent dans la carte Entretien');
  assert(result.projectHint, 'Le repère projets (devis Budget, plannings Agenda, étapes Tâches) doit être affiché en bas de carte');
  assert(result.planningFooter, 'Le bandeau Rappels & Planning synchronisé Agenda doit rester affiché');
  assert(result.projectCard, 'Le filtre Projets doit n’afficher que les projets de travaux');
  assert(result.projectStatus, 'Le statut du projet (Devis en cours) doit être affiché');
  assert(result.projectDoc, 'La pièce jointe du projet doit être accessible');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const root = { innerHTML: '' };
    const fields = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
    const hint = { textContent: '', classList: { toggle: () => {} } };
    const del = { classList: { toggle: () => {} } };
    const modal = { classList: { remove: () => {}, add: () => {} } };
    const inputs = {
      'family-entry-module': { value: '' }, 'family-entry-id': { value: '' },
      'family-entry-title': { textContent: '' }, 'family-entry-submit': { textContent: '' },
      'family-entry-fields': fields, 'family-entry-sync-hint': hint, 'family-entry-delete': del,
      'family-entry-modal': modal, 'family-entry-photo-preview': { innerHTML: '', classList: { toggle: () => {} } },
    };
    document = { getElementById: (id) => inputs[id] || null };
    state.familyHub = normalizeFamilyHub({ maintenance: [], bills: [], contacts: [], birthdays: [], health: [] });
    openFamilyEditor('maintenance');
    const maintenanceHint = hint.textContent;
    const conditionalRendered = fields.innerHTML.includes('data-conditional-field="Projets"');
    openFamilyEditor('bills');
    const billsHint = hint.textContent;
    return { maintenanceHint, billsHint, conditionalRendered };
  })()`);
  assert(result.conditionalRendered, 'Le champ Statut doit être conditionnel au type Projets dans le formulaire');
  assert(result.maintenanceHint.includes('Budget') && result.maintenanceHint.includes('Agenda') && result.maintenanceHint.includes('Tâches'), 'La modale Entretien doit indiquer la synchronisation Budget / Agenda / Tâches');
  assert(result.billsHint.includes('Budget'), 'La modale Factures doit indiquer la synchronisation avec Budget');
}
