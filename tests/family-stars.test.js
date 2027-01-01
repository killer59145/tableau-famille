const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
assert(html.includes('<option value="0">Sans étoiles</option>'), 'Le planificateur doit proposer Sans étoiles');
assert(js.includes('function hasFamilyHugoStars'), 'La règle étoiles Famille doit être presente');
assert(html.includes('id="mission-completion-modal"'), 'La validation de mission doit avoir sa modale');
assert(html.includes('id="mission-completion-participants"'), 'La sélection multiple des participants doit exister');
assert(!js.includes('Mission réussie • +${mStars}'), 'L’ancienne attribution automatique doit être retirée');

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.tasks = [{ id: 'f1', title: 'Ranger ensemble', owner: 'Famille', stars: 2, recurrence: 'daily', done: false, createdDate: todayISO() }];
    state.hugo.routines = []; state.hugo.stars = 0; state.hugo.totalStars = 0; state.hugo.wallet = 0;
    spawnStars = () => {}; showToast = () => {}; saveState = () => true; pushUndoSnapshot = () => {};
    renderDashboard = () => {}; renderAllTasksPage = () => {}; renderKidSpace = () => {};
    syncHugoTasksBidirectional('tasks');
    const task = state.tasks[0];
    const routine = state.hugo.routines[0];
    const before = {
      involved: isHugoInvolved(task),
      stars: getHugoTaskStars(task),
      routines: state.hugo.routines.length,
      scheduled: isRoutineScheduledToday(routine, todayDayIndex(), todayISO()),
      owner: task.owner,
    };
    toggleTaskCheck(task);
    const parent = { done: task.done, routineDone: routine.done, stars: state.hugo.stars, owner: task.owner };
    toggleHugoTaskDone(routine, false);
    const undo = { done: task.done, stars: state.hugo.stars };
    toggleHugoTaskDone(routine, true);
    const hugo = { done: task.done, stars: state.hugo.stars, routines: state.hugo.routines.length };
    return { before, parent, undo, hugo };
  })()`);
  assert(result.before.involved, 'Une tâche Famille avec étoiles doit être dans l’univers Hugo');
  assertEqual(result.before.stars, 2, 'La tâche Famille doit conserver ses étoiles');
  assertEqual(result.before.routines, 1, 'La tâche Famille doit avoir une routine Hugo');
  assert(result.before.scheduled, 'La routine Famille doit être planifiée dans l’univers Hugo');
  assertEqual(result.before.owner, 'Famille', 'La tâche doit rester attribuée à Famille');
  assert(result.parent.done && result.parent.routineDone, 'La coche parent doit synchroniser la tâche et la routine');
  assertEqual(result.parent.stars, 2, 'Un parent qui coche doit créditer Hugo');
  assertEqual(result.parent.owner, 'Famille', 'La coche parent ne doit pas changer le responsable');
  assertEqual(result.undo.stars, 0, 'Décocher doit retirer les étoiles');
  assertEqual(result.hugo.stars, 2, 'Hugo qui coche doit recréditer les étoiles');
  assertEqual(result.hugo.routines, 1, 'Les coches ne doivent pas créer de routine en double');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.tasks = [{ id: 'once', title: 'Tâche Famille ponctuelle', owner: 'Famille', stars: 3, recurrence: 'once', dueDate: todayISO(), done: false }];
    state.hugo.routines = [];
    syncHugoTasksBidirectional('tasks');
    const routine = state.hugo.routines[0];
    return {
      routines: state.hugo.routines.length,
      scheduled: isRoutineScheduledToday(routine, todayDayIndex(), todayISO()),
      beforeDay: isRoutineScheduledToday(routine, todayDayIndex(), addDaysISO(todayISO(), -1)),
      owner: state.tasks[0].owner,
    };
  })()`);
  assertEqual(result.routines, 1, 'Une tâche Famille ponctuelle doit avoir une routine Hugo');
  assert(result.scheduled, 'Une tâche Famille ponctuelle doit apparaître le jour prévu dans l’univers Hugo');
  assertEqual(result.beforeDay, false, 'Une tâche Famille ponctuelle ne doit pas apparaître avant sa date prévue');
  assertEqual(result.owner, 'Famille', 'La tâche ponctuelle doit rester attribuée à Famille');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.tasks = [
      { id: 'plain', title: 'Tâche Famille simple', owner: 'Famille', recurrence: 'once', done: false },
      { id: 'papa', title: 'Tâche Papa', owner: 'Papa', stars: 2, recurrence: 'once', done: false },
    ];
    state.hugo.routines = []; state.hugo.stars = 0; state.hugo.totalStars = 0;
    spawnStars = () => {}; showToast = () => {}; saveState = () => true; pushUndoSnapshot = () => {};
    renderDashboard = () => {}; renderAllTasksPage = () => {}; renderKidSpace = () => {};
    syncHugoTasksBidirectional('tasks');
    const plain = state.tasks.find((task) => task.id === 'plain');
    const papa = state.tasks.find((task) => task.id === 'papa');
    toggleTaskCheck(papa);
    return {
      plainInvolved: isHugoInvolved(plain),
      papaInvolved: isHugoInvolved(papa),
      papaStars: getHugoTaskStars(papa),
      papaDone: papa.done,
      stars: state.hugo.stars,
      routines: state.hugo.routines.length,
    };
  })()`);
  assertEqual(result.plainInvolved, false, 'Une tâche Famille sans étoiles ne doit pas entrer dans l’univers Hugo');
  assertEqual(result.papaInvolved, false, 'Une tâche Papa avec une valeur résiduelle ne doit pas devenir une tâche Hugo');
  assertEqual(result.papaStars, 0, 'Les étoiles ne doivent pas être attribuées à une tâche Papa');
  assert(result.papaDone, 'La tâche Papa doit toujours pouvoir être cochée normalement');
  assertEqual(result.stars, 0, 'Cocher une tâche Papa ne doit pas créditer Hugo');
  assertEqual(result.routines, 0, 'Les tâches sans lien Hugo ne doivent pas créer de routine');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const elements = {
      'tp-owner': { value: 'Famille' },
      'tp-hugo-stars': { value: '0' },
    };
    document = { getElementById: (id) => elements[id] || null };
    tpMode = 'once'; tpRotationEnabled = false; tpRotationOwners = [];
    const familyZero = plannerStarValue();
    const familyInvolved = plannerHugoInvolved();
    elements['tp-hugo-stars'].value = '3';
    const familyThree = plannerStarValue();
    elements['tp-owner'].value = 'Hugo';
    elements['tp-hugo-stars'].value = '0';
    const hugoZero = plannerStarValue();
    return { familyZero, familyInvolved, familyThree, hugoZero };
  })()`);
  assertEqual(result.familyZero, 0, 'Une tâche Famille doit pouvoir rester sans étoiles');
  assert(result.familyInvolved, 'Le choix des étoiles doit être disponible pour Famille');
  assertEqual(result.familyThree, 3, 'Une tâche Famille doit pouvoir recevoir jusqu’à 3 étoiles');
  assertEqual(result.hugoZero, 1, 'Une tâche Hugo doit conserver au moins une étoile');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const copy = normalizeImportedState({ tasks: [{ id: 'f1', title: 'Sauvegarde', owner: 'Famille', stars: 2, recurrence: 'once', done: false }] });
    return { stars: copy.tasks[0].stars, owner: copy.tasks[0].owner };
  })()`);
  assertEqual(result.stars, 2, 'Les étoiles Famille doivent survivre à une sauvegarde');
  assertEqual(result.owner, 'Famille', 'La sauvegarde doit conserver le responsable Famille');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.tasks = [{ id: 'f1', title: 'Routine Famille', owner: 'Famille', stars: 2, recurrence: 'daily', done: false }];
    state.hugo.routines = [];
    syncHugoTasksBidirectional('tasks');
    state.hugo.routines = [];
    syncHugoTasksBidirectional('routines');
    return {
      tasks: state.tasks.length,
      stars: state.tasks[0]?.stars,
      link: state.tasks[0]?.hugoRoutineId,
      routines: state.hugo.routines.length,
    };
  })()`);
  assertEqual(result.tasks, 1, 'Supprimer une routine ne doit pas supprimer la tâche Famille');
  assertEqual(result.stars, undefined, 'Retirer la routine doit retirer les étoiles de la tâche Famille');
  assertEqual(result.link, undefined, 'Retirer la routine doit détacher la tâche Famille');
  assertEqual(result.routines, 0, 'La routine supprimée ne doit pas être recréée');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.tasks = [{ id: 'f1', title: 'Tâche terminée', owner: 'Famille', stars: 2, recurrence: 'once', done: true }];
    state.hugo.routines = []; state.hugo.stars = 2; state.hugo.totalStars = 2;
    spawnStars = () => {}; showToast = () => {};
    syncHugoTasksBidirectional('tasks');
    const removed = deleteTaskWithStarConsistency('f1');
    return { removed, tasks: state.tasks.length, stars: state.hugo.stars, total: state.hugo.totalStars };
  })()`);
  assert(result.removed, 'La tâche Famille terminée doit pouvoir être supprimée');
  assertEqual(result.tasks, 0, 'La suppression doit retirer la tâche');
  assertEqual(result.stars, 0, 'Supprimer une tâche terminée doit retirer ses étoiles');
  assertEqual(result.total, 0, 'Le total des étoiles doit aussi être corrigé');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    state.missionCompletions = []; state.missionIndex = 0;
    state.hugo.stars = 0; state.hugo.totalStars = 0; state.hugo.wallet = 0;
    spawnStars = () => {}; showToast = () => {}; saveState = () => true; pushUndoSnapshot = () => {};
    renderDashboard = () => {}; renderKidSpace = () => {};
    const empty = completeMission([], 3, 'test');
    const withoutHugo = completeMission(['Papa', 'Maman'], 3, 'test');
    const afterWithoutHugo = state.hugo.stars;
    const withHugo = completeMission(['Papa', 'Hugo'], 3, 'test');
    return {
      empty, withoutHugo, withHugo, afterWithoutHugo,
      stars: state.hugo.stars,
      total: state.hugo.totalStars,
      count: state.missionCompletions.length,
      participants: withHugo.participants,
    };
  })()`);
  assertEqual(result.empty, null, 'Une mission sans participant ne doit pas être validée');
  assertEqual(result.withoutHugo.hugoStars, 0, 'Hugo absent ne doit recevoir aucune étoile');
  assertEqual(result.afterWithoutHugo, 0, 'Une mission sans Hugo ne doit pas créditer son compteur');
  assertEqual(result.withHugo.hugoStars, 3, 'Hugo présent doit pouvoir recevoir trois étoiles');
  assertEqual(result.stars, 3, 'Les étoiles choisies doivent être créditées');
  assertEqual(result.total, 3, 'Le total des étoiles doit suivre le choix');
  assertEqual(result.count, 2, 'Seules les validations valides doivent être enregistrées');
  assertEqual(result.participants.length, 2, 'La mission doit conserver plusieurs participants');
}

{
  const { sandbox } = createSandbox();
  const result = runApp(sandbox, `;(() => {
    const copy = normalizeImportedState({ missionCompletions: [
      { participants: ['Papa'], hugoStars: 3 },
      { participants: ['Hugo'], hugoStars: 9 },
      null,
    ] });
    return copy.missionCompletions.map((entry) => ({ participants: entry.participants, stars: entry.hugoStars }));
  })()`);
  assertEqual(result.length, 2, 'Les entrées invalides doivent être ignorées');
  assertEqual(result[0].stars, 0, 'Une sauvegarde sans Hugo ne doit pas lui attribuer d’étoiles');
  assertEqual(result[1].stars, 3, 'Les étoiles Hugo doivent être bornées entre zéro et trois');
}
