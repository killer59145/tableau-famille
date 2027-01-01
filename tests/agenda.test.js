const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

assert(html.includes('agenda-page-header'), "L'en-tête épuré « Agenda » doit être présent en haut de l'onglet");
assert(html.includes('id="agenda-entry-modal"'), 'La modale de création/édition Agenda doit exister');
assert(html.includes('id="agenda-new-btn"'), 'Le bouton + Nouveau rendez-vous doit exister dans la carte Calendrier');
assert(html.includes('ag-list-hint'), 'La note discrète « Touchez un rendez-vous… » doit être présente');
assert(!html.includes('ag-form'), 'L\'ancienne colonne fixe de création du rendez-vous doit être supprimée');
assert(html.includes('id="agenda-delete-btn"'), 'La modale doit avoir un bouton Supprimer l\'événement');
assert(js.includes('ag-event-card') && js.includes('ag-event-chevron'), 'Les rendez-vous doivent être des cartes cliquables avec chevron');
assert(!js.includes('data-del-agenda'), 'Les boutons ✕ de suppression permanente doivent être supprimés des lignes');
assert(js.includes('animaux'), 'La catégorie Animaux doit être disponible pour les RDV Pom-Pom');

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const made = [];
    function makeEl(tag) {
      const el = {
        tag, innerHTML: '', className: '', textContent: '', value: '', children: [], dataset: {}, style: { setProperty() {} },
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        setAttribute(k, v) { this.dataset['attr-' + k] = v; },
        appendChild(c) { this.children.push(c); },
        addEventListener() {}, focus() {}, remove() {}, append() {}, prepend() {}, querySelector: () => null, querySelectorAll: () => [],
      };
      made.push(el);
      return el;
    }
    const byId = {};
    document = {
      getElementById: (id) => byId[id] || (byId[id] = makeEl(id)),
      createElement: (tag) => makeEl(tag),
      documentElement: makeEl('html'),
      body: makeEl('body'),
      querySelector: () => null,
      querySelectorAll: () => [],
    };
    state.agenda = [
      { id: 'a1', title: 'Orthophoniste', date: '2027-01-04', time: '13:00', who: 'Hugo', category: 'ecole', recurrence: 'once' },
      { id: 'a2', title: 'Foot', date: '2027-01-06', time: '17:00', who: 'Hugo', category: 'sport', recurrence: 'once' },
    ];
    byId['agenda-filter-who'] = makeEl('select'); byId['agenda-filter-who'].value = 'all';
    renderAgenda();
    const list = byId['agenda-all-list'];
    const cards = list.children.filter((c) => c.className === 'ag-event-card');
    const groups = list.children.filter((c) => c.className === 'ag-date-group');
    const firstCard = cards[0];
    renderAgendaMonth();
    const grid = byId['agenda-month-grid'];
    return {
      cardCount: cards.length,
      groupCount: groups.length,
      cardIsClickable: firstCard.dataset.editAgenda === 'a1' || firstCard.dataset['attr-role'] === 'button',
      cardHasChevron: firstCard.innerHTML.includes('ag-event-chevron'),
      cardHasBadge: firstCard.innerHTML.includes('ag-event-badge'),
      cardNoPermanentButtons: !firstCard.innerHTML.includes('>Modifier<') && !firstCard.innerHTML.includes('data-del-agenda'),
      groupIsAmber: groups.length > 0,
      gridHasDays: grid.innerHTML.includes('ag-day'),
      gridHasEvents: grid.innerHTML.includes('ag-day-ev') && grid.innerHTML.includes('data-edit-agenda'),
    };
  })()`);
  assertEqual(result.cardCount, 2, 'La liste doit afficher les deux rendez-vous à venir en cartes cliquables');
  assert(result.cardIsClickable, 'Chaque carte doit être cliquable (data-edit-agenda / role button)');
  assert(result.cardHasChevron && result.cardHasBadge, 'La carte doit avoir le chevron et le badge de catégorie');
  assert(result.cardNoPermanentButtons, 'La carte ne doit pas avoir de boutons Modifier/✕ permanents');
  assert(result.groupCount >= 1, 'Les rendez-vous doivent être groupés par date');
  assert(result.gridHasDays && result.gridHasEvents, 'La grille du calendrier doit afficher les jours et les événements cliquables');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const byId = {};
    function makeEl(id) {
      return {
        id, innerHTML: '', textContent: '', value: '', dataset: {}, style: { setProperty() {} },
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        setAttribute() {}, appendChild() {}, addEventListener() {}, focus() {}, remove() {}, append() {}, prepend() {}, querySelector: () => null, querySelectorAll: () => [],
      };
    }
    document = { getElementById: (id) => byId[id] || (byId[id] = makeEl(id)), createElement: (t) => makeEl(t), documentElement: makeEl('html'), body: makeEl('body'), querySelector: () => null, querySelectorAll: () => [] };
    state.agenda = [{ id: 'a1', title: 'Foot', date: '2027-01-06', time: '17:00', who: 'Hugo', category: 'sport', recurrence: 'once' }];
    startEditAgenda(state.agenda[0]);
    return {
      title: byId['agenda-title'].value,
      editId: byId['agenda-edit-id'].value,
      modalOpened: true,
      deleteVisible: true,
    };
  })()`);
  assertEqual(result.title, 'Foot', 'La modale d\'édition doit être pré-remplie avec le titre du rendez-vous');
  assertEqual(result.editId, 'a1', 'L\'id du rendez-vous doit être renseignée pour l\'édition');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    function makeEl(tag) {
      return {
        tag, innerHTML: '', className: '', textContent: '', value: '', children: [], dataset: {}, style: { setProperty() {} },
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        setAttribute(k, v) { this.dataset['attr-' + k] = v; },
        appendChild(c) { this.children.push(c); }, addEventListener() {}, focus() {}, remove() {}, append() {}, prepend() {},
        querySelector: () => null, querySelectorAll: () => [],
      };
    }
    const byId = {};
    document = {
      getElementById: (id) => byId[id] || (byId[id] = makeEl(id)),
      createElement: (tag) => makeEl(tag),
      documentElement: makeEl('html'), body: makeEl('body'),
      querySelector: () => null, querySelectorAll: () => [],
    };
    state.agenda = [{ id: 'a1', title: 'Vétérinaire (Pom-Pom)', date: '2027-01-22', time: '', who: 'Pom-Pom', category: 'animaux', recurrence: 'once' }];
    byId['agenda-filter-who'] = makeEl('select'); byId['agenda-filter-who'].value = 'all';
    renderAgenda();
    const list = byId['agenda-all-list'];
    const card = list.children.find((c) => c.className === 'ag-event-card');
    return {
      noDashDash: !card.innerHTML.includes('--:--'),
      hasTitle: card.innerHTML.includes('Vétérinaire (Pom-Pom)'),
      hasMeta: card.innerHTML.includes('ag-event-meta'),
      categoryAnimaux: card.innerHTML.includes('Animaux'),
    };
  })()`);
  assert(result.noDashDash, "Un rendez-vous sans heure ne doit pas afficher « --:-- »");
  assert(result.hasTitle && result.hasMeta && result.categoryAnimaux, 'La carte doit afficher le titre, la meta et le badge Animaux');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.dog = { ...(state.dog || {}), antipuceNext: '2027-02-01', vermifugeNext: '2027-02-01', groomingNext: '2027-02-05' };
    state.agenda = [];
    petRebuildSync();
    const antipuce = state.agenda.find((e) => String(e.id).includes('antipuce'));
    const grooming = state.agenda.find((e) => String(e.id).includes('grooming'));
    return { antipuceTime: antipuce ? antipuce.time : null, groomingTime: grooming ? grooming.time : null };
  })()`);
  assertEqual(result.antipuceTime, '10:00', 'Le rappel anti-puces doit avoir une heure par défaut 10:00');
  assertEqual(result.groomingTime, '14:00', 'Le rappel toilettage doit avoir une heure par défaut 14:00');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const petCat = getAgendaCategoryInfo('pet');
    const animauxCat = getAgendaCategoryInfo('animaux');
    state.dog = { ...(state.dog || {}), antipuceNext: '2027-02-01' };
    state.agenda = [];
    petRebuildSync();
    const synced = state.agenda.find((e) => String(e.id).includes('antipuce'));
    return {
      petIsAnimaux: petCat.badge.includes('Animaux'),
      animauxIsAnimaux: animauxCat.badge.includes('Animaux'),
      syncedCategory: synced ? synced.category : null,
      syncedBadge: synced ? getAgendaCategoryInfo(synced.category).badge : null,
    };
  })()`);
  assert(result.petIsAnimaux, "L'ancienne categorie 'pet' doit afficher le badge Animaux");
  assert(result.animauxIsAnimaux, "La categorie 'animaux' doit afficher le badge Animaux");
  assertEqual(result.syncedCategory, 'animaux', 'Les evenements synchronises Pom-Pom doivent avoir la categorie animaux');
  assert(result.syncedBadge.includes('Animaux'), 'Le badge des evenements Pom-Pom doit etre Animaux, pas General');
}

if (require.main === module) process.exit(0);
