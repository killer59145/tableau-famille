// Rappels proactifs v6.10 : taches en retard, perimations proches, sauvegarde hors tablette.

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = todayISO();
      state.tasks = [
        { id: 't1', title: 'Tache unique en retard', dueDate: addDaysISO(mk, -5), recurrence: 'once', done: false },
        { id: 't2', title: 'Tache deja faite', dueDate: addDaysISO(mk, -5), recurrence: 'once', done: true },
        { id: 't3', title: 'Tache recurrente', recurrence: 'daily', done: false },
      ];
      state.stock = [
        { id: 's1', name: 'Yaourt', expiry: mk, qty: 1 },
        { id: 's2', name: 'Riz', expiry: addDaysISO(mk, 30), qty: 1 },
      ];
      state.lastOffsiteAt = addDaysISO(mk, -30);
      state.firstUseAt = addDaysISO(mk, -30);
      const r1 = proactiveReminders();
      state.lastOffsiteAt = new Date().toISOString();
      const r2 = proactiveReminders();
      state.tasks = [];
      state.stock = [];
      const r3 = proactiveReminders();
      renderReminders();
      return {
        overdue: r1.overdue.map((t) => t.title).join(','),
        soon: r1.soon.map((x) => x.name).join(','),
        backupDue: r1.backupDue,
        backupRecent: r2.backupDue,
        emptyOverdue: r3.overdue.length,
        emptySoon: r3.soon.length,
        emptyBackup: r3.backupDue,
      };
    })()
  `);
  assertEqual(r.overdue, 'Tache unique en retard', 'Seule la tache unique non faite en retard est rappellee');
  assertEqual(r.soon, 'Yaourt', 'Seul le produit proches de date est rappelle');
  assert(r.backupDue === true, 'Sauvegarde hors tablette demandee si copie ancienne');
  assert(r.backupRecent === false, 'Pas de rappel si copie hors tablette recente');
  assertEqual(r.emptyOverdue, 0, 'Aucune tache = aucune alerte');
  assertEqual(r.emptySoon, 0, 'Aucun stock = aucune alerte');
  assert(r.emptyBackup === false, 'Liste vide ne declenche pas de rappel backup');
}
