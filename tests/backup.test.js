// Tests des corrections v5.0 : restauration de la copie de secours,
// indicateur de stockage, mot de passe de session et rappels d'agenda.

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

const FIXTURE = {
  tasks: [{ id: 't-fix', title: 'TEST_FIXTURE_TASK', owner: 'Papa', done: false, date: '2026-01-01' }],
};

module.exports = (async () => {
  // Restauration de la copie de secours : donnees validees et cle nettoyee.
  {
    const { sandbox, localStorage } = createSandbox({ storedState: FIXTURE });
    const r = runApp(sandbox, `
      ;(() => {
        localStorage.setItem(RECOVERY_KEY, JSON.stringify({ tasks: [{ id: 'r1', title: 'RECOVERY_TASK', owner: 'Papa', done: false, date: '2026-01-01' }] }));
        restoreRecovery();
        return {
          restored: state.tasks.some((t) => t.title === 'RECOVERY_TASK'),
          cleared: localStorage.getItem(RECOVERY_KEY) === null,
        };
      })()
    `);
    assert(r.restored, 'La copie de secours doit restaurer les donnees');
    assert(r.cleared, 'La cle de recovery doit etre nettoyee apres restauration');
  }

  // Copie de secours invalide : on ne touche a rien.
  {
    const { sandbox, localStorage } = createSandbox({ storedState: FIXTURE });
    const r = runApp(sandbox, `
      ;(() => {
        localStorage.setItem(RECOVERY_KEY, '{corrompu');
        restoreRecovery();
        return {
          unchanged: state.tasks.some((t) => t.title === 'TEST_FIXTURE_TASK'),
          kept: localStorage.getItem(RECOVERY_KEY) === '{corrompu',
        };
      })()
    `);
    assert(r.unchanged, 'Une copie invalide ne doit pas ecraser les donnees actuelles');
    assert(r.kept, 'La cle de recovery invalide doit etre conservee');
  }

  // Indicateur de stockage : pourcentage calcule via navigator.storage.estimate.
  {
    const { sandbox } = createSandbox();
    const r = await runApp(sandbox, `(async () => {
      navigator = { storage: { estimate: async () => ({ usage: 90, quota: 100 }) } };
      return await updateStorageIndicator();
    })()`);
    assertEqual(r, 90, 'Le pourcentage de stockage doit etre retournee');
  }

  // Export chiffre : avec mot de passe de session, pas de modale.
  {
    const { sandbox } = createSandbox({ storedState: FIXTURE });
    const r = await runApp(sandbox, `(async () => {
      state.backupEncryption = true;
      sessionStorage.setItem(SESSION_PW_KEY, 'motdepasse');
      const encrypted = await new Promise((resolve) => exportBackup('{"tasks":[]}', resolve));
      return { encrypted: isEncryptedBackup(JSON.parse(encrypted)), mode: backupPasswordMode };
    })()`);
    assert(r.encrypted, 'Avec mot de passe de session, l export doit etre chiffre');
    assertEqual(r.mode, null, 'Aucune modale ne doit s ouvrir avec mot de passe de session');
  }

  // Export chiffre : sans mot de passe de session, la modale s ouvre.
  {
    const { sandbox } = createSandbox({ storedState: FIXTURE });
    const r = runApp(sandbox, `
      ;(() => {
        state.backupEncryption = true;
        sessionStorage.removeItem(SESSION_PW_KEY);
        exportBackup('{"tasks":[]}', () => {});
        return backupPasswordMode;
      })()
    `);
    assertEqual(r, 'export', 'Sans mot de passe de session, la modale export doit s ouvrir');
  }

  // Rappel d'agenda : un RDV dans 30 min declenche le rappel.
  {
    const { sandbox } = createSandbox();
    const r = runApp(sandbox, `
      ;(() => {
        const now = new Date();
        now.setHours(10, 0, 0, 0);
        const future = new Date(now.getTime() + 30 * 60000);
        const hh = String(future.getHours()).padStart(2, '0');
        const mm = String(future.getMinutes()).padStart(2, '0');
        state.agenda = [{ id: 'e1', title: 'RDV test', date: todayISO(), time: hh + ':' + mm, recurrence: 'once', who: 'Famille' }];
        agendaReminded.clear();
        checkAgendaReminders(now);
        return { reminded: agendaReminded.size === 1 };
      })()
    `);
    assert(r.reminded, 'Le rappel doit se declencher pour un RDV dans 30 minutes');
  }
})();
