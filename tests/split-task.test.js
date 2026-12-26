// Scission d'une tache en 2 (v6.19).

const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');

assert(html.includes('id="tp-split"'), 'Bouton scinder dans le planificateur');
assert(html.includes('id="split-task-modal"'), 'Modale de scission presente');
assert(html.includes('id="split-title-1"') && html.includes('id="split-title-2"'), 'Champs des deux noms');
assert(js.includes('function splitTask('), 'Fonction splitTask presente');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.tasks = [
        { id: 't1', title: 'Faire machine serviettes', recurrence: 'weekly_interval', intervalWeeks: 1, startDate: '2026-01-01', moment: 'soir', owner: 'Maman', done: false, completions: { '2026-01-01': { by: 'Maman', at: '2026-01-01T10:00:00Z' } } },
        { id: 't2', title: 'Tache unique', recurrence: 'once', dueDate: '2020-01-01', done: true, owner: 'Papa' },
        { id: 't3', title: 'Routine Hugo', recurrence: 'daily', hugoRoutineId: 'r1' },
      ];
      const copy = splitTask('t1', 'Laver les serviettes', 'Mettre les serviettes à sécher');
      const countAfterFirst = state.tasks.length;
      const original = state.tasks.find((t) => t.id === 't1');
      const onceCopy = splitTask('t2', 'Partie 1', 'Partie 2');
      const blocked = splitTask('t3', 'A', 'B');
      const invalid = splitTask('t1', 'A', '');
      return {
        copyTitle: copy && copy.title,
        copyIdDifferent: copy && copy.id !== 't1',
        copyRec: copy && copy.recurrence,
        copyInterval: copy && copy.intervalWeeks,
        copyMoment: copy && copy.moment,
        copyOwner: copy && copy.owner,
        copyDone: copy && copy.done,
        copyCompletions: copy && Object.keys(copy.completions).length,
        originalTitle: original.title,
        originalCompletions: Object.keys(original.completions).length,
        countAfterFirst,
        onceDue: onceCopy && onceCopy.dueDate,
        today: todayISO(),
        onceDone: onceCopy && onceCopy.done,
        blocked, invalid,
      };
    })()
  `);
  assertEqual(r.copyTitle, 'Mettre les serviettes à sécher', 'Nouvelle tache avec le second nom');
  assert(r.copyIdDifferent === true, 'Nouvel identifiant');
  assertEqual(r.copyRec, 'weekly_interval', 'Recurrence conservee');
  assertEqual(r.copyInterval, 1, 'Intervalle conserve');
  assertEqual(r.copyMoment, 'soir', 'Moment conserve');
  assertEqual(r.copyOwner, 'Maman', 'Proprietaire conserve');
  assert(r.copyDone === false, 'Nouvelle tache non cochee');
  assertEqual(r.copyCompletions, 0, 'Historique neuf pour la nouvelle tache');
  assertEqual(r.originalTitle, 'Laver les serviettes', 'Tache d origine renomme');
  assertEqual(r.originalCompletions, 1, 'Historique conserve sur la tache d origine');
  assertEqual(r.countAfterFirst, 4, 'Une tache ajoutee');
  assertEqual(r.onceDue, r.today, 'Tache unique : nouvelle echeance aujourd hui');
  assert(r.onceDone === false, 'Tache unique : nouvelle non cochee');
  assert(r.blocked === null, 'Tache Hugo bloquee');
  assert(r.invalid === null, 'Nom vide refuse');
}
