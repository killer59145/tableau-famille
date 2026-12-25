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

// Ventilation par personne + budgets personnels + objectifs d'épargne (v2).
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const budget = {
        abonnements: [{ id: 's1', nom: 'Internet', montant: 35 }],
        depenses: [
          { id: 'e1', montant: 50, categorie: 'courses', date: mk + '-05', qui: 'Papa', note: '' },
          { id: 'e2', montant: 30, categorie: 'cantine', date: mk + '-10', qui: 'Maman', note: '' },
          { id: 'e3', montant: 20, categorie: 'autres', date: mk + '-12', qui: 'Maman', note: '' },
        ],
        plafonds: { courses: 100, cantine: 20, autres: 0 },
        plafondsPersonnels: { Papa: 40, Maman: 60 },
        objectifs: [{ id: 'o1', nom: 'Investissement', cible: 1000, epargne: 250 }],
      };
      return {
        papa: budgetSpentByPerson(budget, 'Papa', mk),
        maman: budgetSpentByPerson(budget, 'Maman', mk),
        overPapa: budgetPersonalOverspend(budget, 'Papa', mk),
        overMaman: budgetPersonalOverspend(budget, 'Maman', mk),
        totalFamille: budgetFixesTotal(budget) + budgetVariablesTotal(budget, mk),
        objPct: Math.min(100, Math.round((budget.objectifs[0].epargne / budget.objectifs[0].cible) * 100)),
      };
    })()
  `);
  assertEqual(r.papa, 50, 'Papa a dépensé 50 €');
  assertEqual(r.maman, 50, 'Maman a dépensé 50 € (30 + 20)');
  assert(r.overPapa === true, 'Papa 50/40 : dépassement personnel détecté');
  assert(r.overMaman === false, 'Maman 50/60 : pas de dépassement');
  assertEqual(r.totalFamille, 135, 'Total famille = 35 fixes + 100 variables');
  assertEqual(r.objPct, 25, 'Objectif épargne : 25 %');
}

// Normalisation v2 : plafonds personnels et objectifs.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const b = normalizeBudget({
        plafondsPersonnels: { Papa: 500, Maman: -10, '': 50 },
        objectifs: [{ nom: 'Immo', cible: 10000, epargne: 1200 }, { nom: '', cible: -5 }],
      }, '2026-01-15');
      return {
        papa: b.plafondsPersonnels.Papa,
        mamanAbsent: !('Maman' in b.plafondsPersonnels),
        objCount: b.objectifs.length,
        objCible: b.objectifs[0].cible,
        objEpargne: b.objectifs[0].epargne,
      };
    })()
  `);
  assertEqual(r.papa, 500, 'Plafond personnel Papa conservé');
  assert(r.mamanAbsent, 'Plafond personnel négatif ignoré');
  assertEqual(r.objCount, 2, 'Objectifs normalisés');
  assertEqual(r.objCible, 10000, 'Objectif cible conservé');
  assertEqual(r.objEpargne, 1200, 'Objectif épargne conservée');
}

// Analyses financières : mois, tendances SVG, parts, épargne globale.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const months = budgetLastMonths(6);
      const mk = budgetMonthKey();
      const prevKey = months[0].key;
      const budget = {
        abonnements: [],
        depenses: [
          { id: 'e1', montant: 60, categorie: 'courses', date: mk + '-05', qui: 'Papa', note: '' },
          { id: 'e2', montant: 40, categorie: 'cantine', date: mk + '-10', qui: 'Maman', note: '' },
          { id: 'e3', montant: 100, categorie: 'courses', date: prevKey + '-05', qui: 'Papa', note: '' },
        ],
        plafonds: {},
        plafondsPersonnels: {},
        objectifs: [{ id: 'o1', nom: 'Immo', cible: 1000, epargne: 250 }, { id: 'o2', nom: 'Voyage', cible: 500, epargne: 125 }],
      };
      const totals = budgetMonthlyTotals(budget, months);
      const svg = budgetTrendSvg(totals);
      const savings = budgetSavingsTotals(budget);
      return {
        nbMonths: months.length,
        currentTotal: budgetVariablesTotal(budget, mk),
        prevTotal: budgetVariablesTotal(budget, prevKey),
        sharePapa: budgetShare(60, 100),
        shareZero: budgetShare(10, 0),
        svgOk: svg.startsWith('<svg') && svg.includes('<rect'),
        savingsPct: savings.pct,
        savingsEpargne: savings.epargne,
        savingsCible: savings.cible,
      };
    })()
  `);
  assertEqual(r.nbMonths, 6, '6 mois d’analyse');
  assertEqual(r.currentTotal, 100, 'Total du mois = 100 €');
  assertEqual(r.prevTotal, 100, 'Total du mois précédent = 100 €');
  assertEqual(r.sharePapa, 60, 'Part Papa = 60 %');
  assertEqual(r.shareZero, 0, 'Part avec total 0 = 0 %');
  assert(r.svgOk, 'Le graphique SVG est généré');
  assertEqual(r.savingsPct, 25, 'Épargne globale = 375/1500 = 25 %');
  assertEqual(r.savingsEpargne, 375, 'Épargne totale = 375 €');
  assertEqual(r.savingsCible, 1500, 'Objectif total = 1500 €');
}

// Budget v2 : individualisation, filtres, mois, CSV, alertes.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const budget = normalizeBudget({
        categories: [{ id: 'courses', label: 'Courses' }, { id: 'loisirs', label: 'Loisirs' }],
        depenses: [
          { id: 'e1', montant: 50, categorie: 'courses', date: mk + '-05', qui: 'Papa', type: 'personnelle' },
          { id: 'e2', montant: 30, categorie: 'loisirs', date: mk + '-10', qui: 'Maman', type: 'personnelle' },
          { id: 'e3', montant: 20, categorie: 'courses', date: mk + '-12', qui: 'Famille' },
          { id: 'e4', montant: 10, categorie: 'inconnue', date: mk + '-12', qui: 'Papa', type: 'familiale' },
        ],
        plafonds: { courses: 100 },
      }, '2026-01-15');
      return {
        cats: budgetCategories(budget).length,
        catLabel: budgetCatLabel(budget, 'loisirs'),
        shift: budgetShiftMonth('2026-01', 1),
        shiftBack: budgetShiftMonth('2026-01', -1),
        filterPapa: budgetFilterDepenses(budget.depenses, { qui: 'Papa' }).length,
        filterLoisirs: budgetFilterDepenses(budget.depenses, { categorie: 'loisirs' }).length,
        papaPerso: budgetSpentByPerson(budget, 'Papa', mk),
        csvLines: budgetToCSV(budget, mk).split('\\n').length,
        csvSep: budgetToCSV(budget, mk).includes(';'),
        alertWarn: budgetAlertLevelFor(100, 85),
        alertOver: budgetAlertLevelFor(100, 120),
        alertOk: budgetAlertLevelFor(100, 50),
        alertZero: budgetAlertLevelFor(0, 50),
      };
    })()
  `);
  assertEqual(r.cats, 2, 'Catégories personnalisées conservées');
  assertEqual(r.catLabel, 'Loisirs', 'Label de catégorie personnalisée');
  assertEqual(r.shift, '2026-02', 'Mois suivant');
  assertEqual(r.shiftBack, '2025-12', 'Mois precedent (passage annee)');
  assertEqual(r.filterPapa, 2, 'Filtre personne Papa = 2 dépenses');
  assertEqual(r.filterLoisirs, 1, 'Filtre catégorie Loisirs = 1 dépense');
  assertEqual(r.papaPerso, 50, 'Budget personnel Papa = uniquement ses dépenses personnelles (50 €)');
  assertEqual(r.csvLines, 5, 'CSV = en-tête + 4 dépenses');
  assert(r.csvSep === true, 'CSV utilise des points-virgules');
  assertEqual(r.alertWarn, 'warn', '80 % du plafond = alerte warn');
  assertEqual(r.alertOver, 'over', 'Dépassement = over');
  assertEqual(r.alertOk, 'ok', 'Sous 80 % = ok');
  assertEqual(r.alertZero, 'ok', 'Plafond 0 = pas d’alerte');
}

// Migration du type de dépense à la normalisation.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const b = normalizeBudget({ depenses: [
        { id: 'a', montant: 10, categorie: 'courses', date: '2026-01-05', qui: 'Famille' },
        { id: 'b', montant: 20, categorie: 'courses', date: '2026-01-05', qui: 'Papa' },
        { id: 'c', montant: 30, categorie: 'courses', date: '2026-01-05', qui: 'Maman', type: 'familiale' },
      ] }, '2026-01-15');
      return {
        a: b.depenses[0].type,
        b: b.depenses[1].type,
        c: b.depenses[2].type,
        mamanPerso: budgetSpentByPerson(b, 'Maman', '2026-01'),
      };
    })()
  `);
  assertEqual(r.a, 'familiale', 'Qui Famille sans type -> familiale');
  assertEqual(r.b, 'personnelle', 'Qui Papa sans type -> personnelle');
  assertEqual(r.c, 'familiale', 'Type explicite conservé');
  assertEqual(r.mamanPerso, 0, 'Dépense familiale exclue du budget personnel');
}

// Individualisation des abonnements : migration, totaux personnels, alertes.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const b = normalizeBudget({
        abonnements: [
          { id: 's1', nom: 'Internet', montant: 35 },
          { id: 's2', nom: 'Mobile Maman', montant: 20, qui: 'Maman' },
          { id: 's3', nom: 'Sport Papa', montant: 30, qui: 'Papa', type: 'personnelle' },
          { id: 's4', nom: 'Stream famille', montant: 15, qui: 'Famille', type: 'familiale' },
        ],
        depenses: [
          { id: 'e1', montant: 50, categorie: 'courses', date: mk + '-05', qui: 'Maman', type: 'personnelle' },
          { id: 'e2', montant: 40, categorie: 'courses', date: mk + '-06', qui: 'Maman', type: 'familiale' },
        ],
        plafondsPersonnels: { Maman: 60, Papa: 25 },
      }, '2026-01-15');
      return {
        t1: b.abonnements[0].type,
        q1: b.abonnements[0].qui,
        t2: b.abonnements[1].type,
        t3: b.abonnements[2].type,
        t4: b.abonnements[3].type,
        abosMaman: budgetAbonnementsPersonnels(b, 'Maman'),
        abosPapa: budgetAbonnementsPersonnels(b, 'Papa'),
        totalMaman: budgetPersonnelTotal(b, 'Maman', mk),
        totalPapa: budgetPersonnelTotal(b, 'Papa', mk),
        overMaman: budgetPersonalOverspend(b, 'Maman', mk),
        overPapa: budgetPersonalOverspend(b, 'Papa', mk),
        fixes: budgetFixesTotal(b),
      };
    })()
  `);
  assertEqual(r.t1, 'familiale', 'Abonnement sans type ni qui -> familiale');
  assertEqual(r.q1, 'Famille', 'Abonnement sans qui -> Famille');
  assertEqual(r.t2, 'personnelle', 'Abonnement sans type mais qui Maman -> personnelle');
  assertEqual(r.t3, 'personnelle', 'Type explicite personnelle conservé');
  assertEqual(r.t4, 'familiale', 'Type explicite familiale conservé');
  assertEqual(r.abosMaman, 20, 'Abos personnels Maman = 20 €');
  assertEqual(r.abosPapa, 30, 'Abos personnels Papa = 30 €');
  assertEqual(r.totalMaman, 70, 'Total personnel Maman = 50 € dépenses + 20 € abo');
  assertEqual(r.totalPapa, 30, 'Total personnel Papa = 30 € abo (pas de dépenses)');
  assert(r.overMaman === true, 'Maman 70/60 : dépassement détecté');
  assert(r.overPapa === true, 'Papa 30/25 : dépassement détecté via abo personnel');
  assertEqual(r.fixes, 100, 'Total charges fixes inchangé = 100 € (tous abos)');
}

// Alertes du dashboard financier : plafonds categories et personnels.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const b = normalizeBudget({
        abonnements: [{ id: 's1', nom: 'Sport Papa', montant: 30, qui: 'Papa', type: 'personnelle' }],
        depenses: [
          { id: 'e1', montant: 120, categorie: 'courses', date: mk + '-05', qui: 'Famille', type: 'familiale' },
          { id: 'e2', montant: 10, categorie: 'cantine', date: mk + '-06', qui: 'Maman', type: 'personnelle' },
        ],
        plafonds: { courses: 100, cantine: 0 },
        plafondsPersonnels: { Papa: 25, Maman: 500 },
      }, '2026-01-15');
      const alerts = budgetAlerts(b, mk, ['Papa', 'Maman']);
      const okBudget = normalizeBudget({ depenses: [], plafonds: { courses: 100 } }, '2026-01-15');
      return {
        n: alerts.length,
        first: alerts[0],
        scopes: alerts.map((a) => a.scope).join(','),
        okCount: budgetAlerts(okBudget, mk, ['Papa']).length,
      };
    })()
  `);
  assertEqual(r.n, 2, 'Deux alertes : categorie Courses + personne Papa');
  assertEqual(r.scopes, 'categorie,personne', 'Ordre : categories puis personnes');
  assertEqual(r.first.label, 'Courses', 'Alerte categorie Courses');
  assertEqual(r.first.spent, 120, 'Courses depensees = 120 €');
  assertEqual(r.first.plafond, 100, 'Plafond Courses = 100 €');
  assertEqual(r.okCount, 0, 'Pas d alerte sans depassement');
}

// Centre financier v6.6 : courbe de performance, anneau de repartition, badges.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const months = [
        { key: '2025-08', label: 'août', total: 100 },
        { key: '2025-09', label: 'sept.', total: 200 },
        { key: '2025-10', label: 'oct.', total: 150 },
        { key: '2025-11', label: 'nov.', total: 300 },
        { key: '2025-12', label: 'déc.', total: 250 },
        { key: '2026-01', label: 'janv.', total: 400 },
      ];
      const perf = budgetPerformanceSvg(months);
      const donut = budgetDonutSvg([
        { label: 'Courses', value: 50, color: '#E7B958' },
        { label: 'Cantine', value: 30, color: '#2DD4BF' },
        { label: 'Autres', value: 20, color: '#60A5FA' },
      ]);
      const donutVide = budgetDonutSvg([{ label: 'Courses', value: 0, color: '#E7B958' }]);
      return {
        perfSvg: perf.startsWith('<svg'),
        perfGold: perf.includes('stroke="#E7B958"'),
        perfPolyline: perf.includes('<polyline'),
        perfLabels: (perf.match(/text-anchor="middle"/g) || []).length,
        donutSegments: (donut.match(/stroke-dasharray/g) || []).length,
        donutSvg: donut.startsWith('<svg'),
        donutVideSegments: (donutVide.match(/stroke-dasharray/g) || []).length,
        badgeOver: budgetStatusBadge('over', 'dépassé'),
        badgeOk: budgetStatusBadge('ok', 'ok'),
      };
    })()
  `);
  assert(r.perfSvg === true, 'Courbe de performance = SVG');
  assert(r.perfGold === true, 'Courbe de performance en or');
  assert(r.perfPolyline === true, 'Courbe de performance = ligne + aire');
  assertEqual(r.perfLabels, 12, 'Courbe = 6 valeurs + 6 labels de mois');
  assertEqual(r.donutSegments, 3, 'Anneau = 3 segments pour 3 categories');
  assert(r.donutSvg === true, 'Anneau = SVG');
  assertEqual(r.donutVideSegments, 0, 'Anneau vide = aucun segment coloré');
  assert(r.badgeOver.includes('fin-badge-over') === true, 'Badge dépassement = rouge');
  assert(r.badgeOk.includes('fin-badge-ok') === true, 'Badge ok = vert');
}

// Pagination des listes du centre financier (v6.7) : une page = un ecran.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const items = Array.from({ length: 20 }, (_, i) => i + 1);
      const p1 = budgetPaginate(items, 0, 8);
      const p2 = budgetPaginate(items, 1, 8);
      const p3 = budgetPaginate(items, 2, 8);
      const clampHigh = budgetPaginate(items, 99, 8);
      const clampLow = budgetPaginate(items, -5, 8);
      const empty = budgetPaginate([], 0, 8);
      return {
        p1: { n: p1.items.length, page: p1.page, pages: p1.pages, first: p1.items[0], total: p1.total },
        p2: { n: p2.items.length, page: p2.page, first: p2.items[0] },
        p3: { n: p3.items.length, page: p3.page, first: p3.items[0] },
        clampHigh: clampHigh.page,
        clampLow: clampLow.page,
        emptyPages: empty.pages,
        emptyItems: empty.items.length,
      };
    })()
  `);
  assertEqual(r.p1.n, 8, 'Page 1 = 8 elements');
  assertEqual(r.p1.pages, 3, '20 elements / 8 = 3 pages');
  assertEqual(r.p1.first, 1, 'Page 1 commence a 1');
  assertEqual(r.p1.total, 20, 'Total = 20');
  assertEqual(r.p2.n, 8, 'Page 2 = 8 elements');
  assertEqual(r.p2.first, 9, 'Page 2 commence a 9');
  assertEqual(r.p3.n, 4, 'Page 3 = 4 elements');
  assertEqual(r.p3.first, 17, 'Page 3 commence a 17');
  assertEqual(r.clampHigh, 2, 'Page trop grande -> dernier page');
  assertEqual(r.clampLow, 0, 'Page negative -> premiere page');
  assertEqual(r.emptyPages, 1, 'Liste vide = 1 page');
  assertEqual(r.emptyItems, 0, 'Liste vide = 0 element');
}

// v6.9 : modification d'abonnement (conservee), page de garde revenues en arriere.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const b = normalizeBudget({ abonnements: [
        { id: 's1', nom: 'Internet', montant: 35 },
        { id: 's2', nom: 'Mobile', montant: 20, qui: 'Maman', type: 'personnelle' },
      ] }, '2026-01-15');
      const updated = budgetSubUpdate(b, 's2', { nom: 'Mobile fibre', montant: 25, type: 'familiale', qui: 'Famille' });
      return {
        nom: updated.abonnements[1].nom,
        montant: updated.abonnements[1].montant,
        type: updated.abonnements[1].type,
        qui: updated.abonnements[1].qui,
        autre: updated.abonnements[0].nom,
        fixes: budgetFixesTotal(updated),
      };
    })()
  `);
  assertEqual(r.nom, 'Mobile fibre', 'Nom modifie');
  assertEqual(r.montant, 25, 'Montant modifie');
  assertEqual(r.type, 'familiale', 'Type modifie');
  assertEqual(r.qui, 'Famille', 'Qui modifie');
  assertEqual(r.autre, 'Internet', 'Autre abonnement intact');
  assertEqual(r.fixes, 60, 'Total charges fixes recalcule = 60 €');
}

// v6.11 : projection de fin de mois de la vue d'ensemble finances.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const b = normalizeBudget({
        abonnements: [{ id: 's1', nom: 'Internet', montant: 35 }],
        depenses: [
          { id: 'e1', montant: 40, categorie: 'courses', date: mk + '-01' },
          { id: 'e2', montant: 40, categorie: 'cantine', date: mk + '-02' },
        ],
      }, '2026-01-15');
      const p = budgetMonthProjection(b, mk);
      const pp = budgetMonthProjection(b, budgetShiftMonth(mk, -1));
      return {
        isCurrent: p.isCurrent,
        fixes: p.fixes,
        variables: p.variables,
        pace: p.pace,
        projected: p.projected,
        expectedProjected: p.fixes + p.pace,
        paceOk: p.pace >= p.variables,
        pastCurrent: pp.isCurrent,
        pastProjected: pp.projected,
        pastPace: pp.pace,
      };
    })()
  `);
  assert(r.isCurrent === true, 'Mois courant : projection active');
  assertEqual(r.fixes, 35, 'Charges fixes = 35 €');
  assertEqual(r.variables, 80, 'Variables = 80 €');
  assert(r.paceOk === true, 'Rythme estime >= variables currentes');
  assertEqual(r.projected, r.expectedProjected, 'Projection = fixes + rythme estime');
  assert(r.pastCurrent === false, 'Mois passe : pas de projection');
  assertEqual(r.pastProjected, 35, 'Mois passe : total = charges fixes uniquement');
  assertEqual(r.pastPace, 0, 'Mois passe : rythme = variables réelles (0)');
}

// v6.13 : pourcentages bornes a 100 pour les barres de progression (pas de debordement).
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => ({
      zero: budgetPct(38.19, 0),
      normal: budgetPct(50, 100),
      over: budgetPct(50, 10),
      huge: budgetPct(500, 10),
      shareOver: budgetShare(500, 10),
    }))()
  `);
  assertEqual(r.zero, 0, 'Total zero = 0 %');
  assertEqual(r.normal, 50, '50 / 100 = 50 %');
  assertEqual(r.over, 100, 'Depassement borne a 100 %');
  assertEqual(r.huge, 100, 'Tres grand depassement borne a 100 %');
  assertEqual(r.shareOver, 5000, 'budgetShare reste non borne pour les infos');
}

// v6.14 : rapport mensuel et analyses avec abonnements inclus.
{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => {
      const mk = budgetMonthKey();
      const b = normalizeBudget({
        abonnements: [{ id: 's1', nom: 'Internet', montant: 35 }],
        depenses: [{ id: 'e1', montant: 80, categorie: 'courses', date: mk + '-01', qui: 'Papa' }],
        plafonds: { courses: 50 },
        objectifs: [{ id: 'o1', nom: 'Voyage', cible: 500, epargne: 100 }],
      }, '2026-01-15');
      const months = [{ key: mk, label: 'test', total: 0 }];
      const text = buildMonthlyReportText(b, mk, 'decembre 2026');
      const fileName = monthlyReportFileName(mk);
      return {
        withFixes: budgetMonthlyTotals(b, months, true)[0].total,
        withoutFixes: budgetMonthlyTotals(b, months, false)[0].total,
        fileOk: fileName.startsWith('tableau-famille-rapport-') && fileName.endsWith('.txt'),
        hasTitle: text.includes('RAPPORT MENSUEL'),
        hasLabel: text.includes('decembre 2026'),
        hasTotal: text.includes('Total du mois'),
        hasFixes: text.includes('Charges fixes'),
        hasCat: text.includes('Courses'),
        hasPerson: text.includes('Papa'),
        hasSub: text.includes('Internet'),
        hasAlert: text.includes('Alertes : 1'),
        hasEpargne: text.includes('Épargne globale'),
        hasProjection: text.includes('Fin de mois estimé'),
        lines: text.split('\\n').length,
      };
    })()
  `);
  assertEqual(r.withFixes, 115, 'Avec abonnements : 80 + 35 = 115 €');
  assertEqual(r.withoutFixes, 80, 'Sans abonnements : 80 €');
  assert(r.fileOk === true, 'Nom de fichier du rapport correct');
  assert(r.hasTitle === true, 'Rapport : titre present');
  assert(r.hasLabel === true, 'Rapport : mois present');
  assert(r.hasTotal === true, 'Rapport : total du mois');
  assert(r.hasFixes === true, 'Rapport : charges fixes');
  assert(r.hasCat === true, 'Rapport : categorie Courses');
  assert(r.hasPerson === true, 'Rapport : personne Papa');
  assert(r.hasSub === true, 'Rapport : abonnement Internet');
  assert(r.hasAlert === true, 'Rapport : alerte plafond remontée');
  assert(r.hasEpargne === true, 'Rapport : épargne globale');
  assert(r.hasProjection === true, 'Rapport : projection de fin de mois');
  assert(r.lines > 10, 'Rapport : plusieurs lignes de detail');
}
