// Tests de la validation en avance des tâches récurrentes (v5.2).
// Verifie aussi que l'univers Hugo et la récurrence ne sont pas affectés.

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

const weeklyTask = {
  id: 'wc-1', title: 'Nettoyer les WC', owner: 'Maman', moment: 'jour',
  recurrence: 'weekly_interval', intervalWeeks: 1, done: false, createdDate: '2026-01-01',
};

// Completion en avance : enregistrement qui/quand + occurrence.done.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [{ ...${JSON.stringify(weeklyTask)} }];
      const futureIso = '2099-01-02';
      const ok = completeOccurrenceInAdvance('wc-1', futureIso, 'Papa');
      const c = state.tasks[0].completions[futureIso];
      return {
        ok,
        by: c && c.by,
        hasAt: Boolean(c && c.at),
        done: isOccurrenceDone(state.tasks[0], futureIso),
        advance: Boolean(getAdvanceCompletion(state.tasks[0], futureIso)),
      };
    })()
  `);
  assert(r.ok, 'La completion en avance doit réussir');
  assertEqual(r.by, 'Papa', 'La personne doit être enregistrée');
  assert(r.hasAt, 'La date/heure d\'exécution doit être enregistrée');
  assert(r.done, 'L\'occurrence doit être marquée comme faite');
  assert(r.advance, 'Une completion antérieure à la date prévue = en avance');
}

// Pas « en avance » si fait le jour même de l'occurrence.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const t = { ...${JSON.stringify(weeklyTask)}, completions: { '2026-01-09': { by: 'Papa', at: '2026-01-09T08:00:00.000Z' } } };
      return { advance: getAdvanceCompletion(t, '2026-01-09'), done: isOccurrenceDone(t, '2026-01-09') };
    })()
  `);
  assertEqual(r.advance, null, 'Fait le jour même : pas « en avance »');
  assert(r.done, 'L\'occurrence reste marquée comme faite');
}

// L'historique journalier compte une occurrence faite en avance comme faite.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const iso = todayISO();
      const t = { ...${JSON.stringify(weeklyTask)}, recurrence: 'daily', completions: {} };
      t.completions[iso] = { by: 'Papa', at: new Date().toISOString() };
      const rows = buildDayRecord([t], iso);
      return { d: rows.length ? rows[0].d : -1 };
    })()
  `);
  assertEqual(r.d, 1, 'L\'historique doit compter l\'occurrence comme faite');
}

// Le rollover journalier préserve les completions (récurrence intacte).
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [{ ...${JSON.stringify(weeklyTask)}, done: true }];
      state.tasks[0].completions = { '2099-01-02': { by: 'Papa', at: '2026-01-07T10:00:00.000Z' } };
      state.lastTaskDate = yesterdayISO();
      applyDailyRolloverIfNeeded(state, todayISO());
      const t = state.tasks[0];
      return {
        kept: Boolean(t.completions && t.completions['2099-01-02']),
        reset: t.done === false,
        hugoIntact: Array.isArray(state.hugo.routines) && state.hugo.routines.length > 0,
      };
    })()
  `);
  assert(r.kept, 'Les completions doivent survivre au rollover journalier');
  assert(r.reset, 'Le flag done journalier doit se réinitialiser comme avant');
  assert(r.hugoIntact, 'Les routines Hugo doivent rester intactes');
}

// Normalisation import/export : completions valides conservées, invalides rejetées.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const normalized = normalizeImportedState({ tasks: [{
        ...${JSON.stringify(weeklyTask)},
        completions: {
          '2026-01-09': { by: 'Papa', at: '2026-01-07T10:00:00.000Z' },
          'cle-invalide': { by: 'X' },
        },
      }] });
      const c = normalized.tasks[0].completions || {};
      return { valid: Boolean(c['2026-01-09']), invalidDropped: !c['cle-invalide'], by: c['2026-01-09'] && c['2026-01-09'].by };
    })()
  `);
  assert(r.valid, 'La completion valide doit être conservée à l\'import');
  assert(r.invalidDropped, 'La completion avec clé invalide doit être rejetée');
  assertEqual(r.by, 'Papa', 'La personne doit être conservée à l\'import');
}

// La vue « Cette semaine » liste les taches recurrentes (hors Hugo et ponctuelles).
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [
        { id: 'w1', title: 'Tache hebdo Papa', owner: 'Papa', recurrence: 'weekly_interval', intervalWeeks: 1, done: false, createdDate: todayISO() },
        { id: 'd1', title: 'Tache quotidienne Maman', owner: 'Maman', recurrence: 'daily', done: false, createdDate: todayISO() },
        { id: 'o1', title: 'Tache ponctuelle', owner: 'Famille', recurrence: 'once', done: false, createdDate: todayISO() },
        { id: 'h1', title: 'Tache Hugo', owner: 'Hugo', recurrence: 'daily', done: false, createdDate: todayISO() },
      ];
      const rows = renderWeekOccurrences();
      return {
        count: rows.length,
        titles: rows.map((x) => x.t.title),
        noHugo: rows.every((x) => x.t.owner !== 'Hugo'),
        noOnce: rows.every((x) => x.t.recurrence !== 'once'),
        noDaily: rows.every((x) => x.t.recurrence !== 'daily'),
      };
    })()
  `);
  assert(r.count > 0, 'La vue semaine doit contenir des taches');
  assert(r.noHugo, 'Les taches Hugo doivent etre exclues');
  assert(r.noOnce, 'Les taches ponctuelles doivent etre exclues');
  assert(r.noDaily, 'Les taches quotidiennes doivent etre exclues');
  assert(r.titles.includes('Tache hebdo Papa'), 'La tache hebdo doit apparaitre');
  assert(!r.titles.includes('Tache quotidienne Maman'), 'La tache quotidienne doit etre exclue');
}

// Sans tache recurrente eligible, la vue est vide (etat vide).
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [{ id: 'o1', title: 'Ponctuelle', owner: 'Famille', recurrence: 'once', done: false, createdDate: todayISO() }];
      return renderWeekOccurrences().length;
    })()
  `);
  assertEqual(r, 0, 'Aucune tache eligible = vue vide');
}

// Integration dashboard + accord « pas de reapparition avant la semaine suivante ».
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const today = todayISO();
      const start = (() => { const d = parseISODateLocal(today); d.setDate(d.getDate() + 2); return isoFromDate(d); })();
      const nextWeek = (() => { const d = parseISODateLocal(start); d.setDate(d.getDate() + 7); return isoFromDate(d); })();
      state.tasks = [
        { id: 'w1', title: 'Nettoyer WC', owner: 'Maman', recurrence: 'interval', intervalDays: 3, startDate: start, done: false, createdDate: today },
        { id: 'h1', title: 'Tache Hugo', owner: 'Hugo', recurrence: 'interval', intervalDays: 3, startDate: start, done: false, createdDate: today },
      ];
      state.tasks[0].completions = { [start]: { by: 'Papa', at: new Date().toISOString() } };
      state.tasks[1].completions = { [start]: { by: 'Papa', at: new Date().toISOString() } };
      const home = getHomeTasks(today, todayDayIndex());
      return {
        inHome: home.some((t) => t.id === 'w1'),
        hugoExcluded: !home.some((t) => t.id === 'h1'),
        doneThisWeek: isOccurrenceDone(state.tasks[0], start),
        notDoneNextWeek: !isOccurrenceDone(state.tasks[0], nextWeek),
        advanceWeek: Boolean(getAdvanceThisWeek(state.tasks[0], today)),
        doneHome: isTaskDoneForHome(state.tasks[0], today),
      };
    })()
  `);
  assert(r.inHome, 'La tache cochee en avance doit apparaitre dans les taches du jour');
  assert(r.hugoExcluded, 'La tache Hugo ne doit pas etre integree en avance');
  assert(r.doneThisWeek, 'La tache doit etre faite pour son occurrence de cette semaine');
  assert(r.notDoneNextWeek, 'La tache doit redevenir a faire la semaine suivante');
  assert(r.advanceWeek, 'La completion doit etre detectee dans la semaine');
  assert(r.doneHome, 'La tache doit etre comptee como faite sur le dashboard');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [{ id: 'aerer', title: 'Aérer les pièces et faire les lits', owner: 'Papa', recurrence: 'weekly_interval', intervalWeeks: 1, done: false, createdDate: todayISO() }];
      state.customMembers = [{ name: 'Léa', color: '#ff0000' }];
      const elements = {
        'occurrence-owner-title': { textContent: '' },
        'occurrence-owner-list': { innerHTML: '' },
        'occurrence-owner-modal': { classList: { add() {}, remove() {} } },
      };
      document = { getElementById: (id) => elements[id] || null };
      openOccurrenceOwnerPicker('aerer', todayISO());
      renderDashboard = () => {};
      renderAllTasksPage = () => {};
      renderWeekOccurrences = () => {};
      showToast = () => {};
      saveState = () => true;
      pushUndoSnapshot = () => {};
      const ok = completeOccurrenceInAdvance('aerer', todayISO(), 'Hugo');
      return {
        html: elements['occurrence-owner-list'].innerHTML,
        ok,
        by: state.tasks[0].completions[todayISO()].by,
      };
    })()
  `);
  assert(r.html.includes('data-occ-owner="Hugo"'), 'Hugo doit pouvoir être choisi comme executant');
  assert(r.html.includes('data-occ-owner="Maman"'), 'Maman doit rester disponible');
  assert(r.html.includes('data-occ-owner="Léa"'), 'Les profils personnalisés doivent rester disponibles');
  assert(r.ok, 'La completion par Hugo doit réussir');
  assertEqual(r.by, 'Hugo', 'La personne ayant fait la tache doit être Hugo');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      renderAll = () => {};
      saveState = () => true;
      closeReassign = () => {};
      addHugoStars = () => {};
      pushUndoSnapshot = () => {};
      const iso = todayISO();
      const make = (id, owner) => ({ id, title: 'Aérer les pièces et faire les lits', owner, recurrence: 'weekly_interval', intervalWeeks: 1, startDate: '2026-01-01', done: false, completions: {} });
      state.tasks = [make('papa', 'Papa'), make('hugo', 'Hugo')];
      state.hugo.routines = [];
      reassignTaskToday('papa', 'Hugo');
      const papaToHugo = getEffectiveTaskOwner(state.tasks[0], iso);
      reassignTaskToday('hugo', 'Papa');
      const hugoToPapa = getEffectiveTaskOwner(state.tasks[1], iso);
      return {
        papaToHugo,
        hugoToPapa,
        papaBase: state.tasks[0].owner,
        hugoBase: state.tasks[1].owner,
        papaOverride: state.tasks[0].ownerOverrides && state.tasks[0].ownerOverrides[iso],
        hugoOverride: state.tasks[1].ownerOverrides && state.tasks[1].ownerOverrides[iso],
      };
    })()
  `);
  assertEqual(r.papaToHugo, 'Hugo', 'Papa → Hugo doit changer l’executant du jour');
  assertEqual(r.hugoToPapa, 'Papa', 'Hugo → Papa doit changer l’executant du jour');
  assertEqual(r.papaBase, 'Papa', 'La tache Papa doit garder son responsable habituel');
  assertEqual(r.hugoBase, 'Hugo', 'La tache Hugo doit garder son responsable habituel');
  assertEqual(r.papaOverride, 'Hugo', 'La exception Papa → Hugo doit être enregistrée');
  assertEqual(r.hugoOverride, 'Papa', 'La exception Hugo → Papa doit être enregistrée');
}
