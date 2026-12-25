// Tests du Budget familial (v6.0) et du mode Essentiel/Complet.

const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

// Totaux : charges fixes + variables du mois seulement + alertes de plafonds.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const otherMonth = mk === '2026-01' ? '2025-12' : '2026-01';
      const budget = {
        abonnements: [{ id: 's1', nom: 'Internet', montant: 35 }, { id: 's2', nom: 'Mobile', montant: 20 }],
        depenses: [
          { id: 'e1', montant: 50, categorie: 'courses', date: mk + '-05', qui: 'Papa', note: '' },
          { id: 'e2', montant: 30, categorie: 'cantine', date: mk + '-10', qui: 'Maman', note: '' },
          { id: 'e3', montant: 99, categorie: 'courses', date: otherMonth + '-05', qui: 'Papa', note: '' },
        ],
        plafonds: { courses: 100, cantine: 20, autres: 0 },
      };
      return {
        fixes: budgetFixesTotal(budget),
        variables: budgetVariablesTotal(budget, mk),
        courses: budgetCategorySpent(budget, 'courses', mk),
        cantine: budgetCategorySpent(budget, 'cantine', mk),
        overCourses: budgetOverspend(budget, 'courses', mk),
        overCantine: budgetOverspend(budget, 'cantine', mk),
        overAutres: budgetOverspend(budget, 'autres', mk),
      };
    })()
  `);
  assertEqual(r.fixes, 55, 'Total charges fixes = 55 €');
  assertEqual(r.variables, 80, 'Variables du mois = 80 € (hors autre mois)');
  assertEqual(r.courses, 50, 'Courses du mois = 50 €');
  assertEqual(r.cantine, 30, 'Cantine du mois = 30 €');
  assert(r.overCourses === false, 'Courses 50/100 : pas de dépassement');
  assert(r.overCantine === true, 'Cantine 30/20 : dépassement détecté');
  assert(r.overAutres === false, 'Plafond 0 : pas d’alerte');
}

// Normalisation du budget : valeurs invalides corrigées.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const b = normalizeBudget({
        abonnements: [{ id: 's1', nom: 'Internet', montant: -5 }, { nom: 'Mobile', montant: '20' }],
        depenses: [
          { id: 'e1', montant: 50, categorie: 'courses', date: '2026-01-05' },
          { id: 'e2', montant: 30, categorie: 'invalide', date: 'pas une date' },
        ],
        plafonds: { courses: 100, cantine: -3 },
      }, '2026-01-15');
      return {
        subMontant: b.abonnements[0].montant,
        subMontant2: b.abonnements[1].montant,
        expCat: b.depenses[1].categorie,
        expDate: b.depenses[1].date,
        plafondCantine: b.plafonds.cantine,
      };
    })()
  `);
  assertEqual(r.subMontant, 0, 'Montant négatif -> 0');
  assertEqual(r.subMontant2, 20, 'Montant string converti en nombre');
  assertEqual(r.expCat, 'autres', 'Catégorie invalide -> autres');
  assertEqual(r.expDate, '2026-01-15', 'Date invalide -> date du jour');
  assertEqual(r.plafondCantine, 0, 'Plafond négatif -> 0');
}

// Import/export : budget et appMode normalisés.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const n = normalizeImportedState({ appMode: 'essentiel', budget: { abonnements: [{ nom: 'Internet', montant: 35 }], depenses: [], plafonds: { courses: 200 } } });
      return { appMode: n.appMode, fixes: budgetFixesTotal(n.budget), plafond: n.budget.plafonds.courses };
    })()
  `);
  assertEqual(r.appMode, 'essentiel', 'appMode essentiel conservé à l’import');
  assertEqual(r.fixes, 35, 'Abonnement importé');
  assertEqual(r.plafond, 200, 'Plafond importé');
}

// Mode Essentiel : retour à l’accueil si on est sur l’onglet Budget.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      state.appMode = 'essentiel';
      state.activeTab = 'budget';
      enforceAppMode();
      const essentiel = state.activeTab;
      state.appMode = 'complet';
      state.activeTab = 'budget';
      enforceAppMode();
      return { essentiel, complet: state.activeTab };
    })()
  `);
  assertEqual(r.essentiel, 'home', 'Mode Essentiel : retour à l’accueil si onglet Budget');
  assertEqual(r.complet, 'budget', 'Mode Complet : onglet Budget conservé');
}

// Défauts.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, '({ mode: DEFAULT_STATE.appMode, subs: DEFAULT_STATE.budget.abonnements.length })');
  assertEqual(r.mode, 'complet', 'Mode complet par défaut');
  assertEqual(r.subs, 0, 'Aucun abonnement par défaut');
}
