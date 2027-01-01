const { createSandbox, runApp, assert, assertEqual } = require('./helpers');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `;(() => ({
    names: mobiliteData().vehicles.map((vehicle) => vehicle.name),
    colors: mobiliteData().vehicles.map((vehicle) => vehicle.color),
    owners: mobiliteData().vehicles.map((vehicle) => vehicle.owner),
  }))()`);
  assertEqual(r.names.join('|'), 'MG ZS Hybrid+ Luxury|MG ZS Hybrid+ Confort|Renault Clio IV', 'Les trois véhicules sont présents');
  assertEqual(r.colors.join('|'), 'Blanche|Verte|Blanche', 'Les couleurs sont conservées');
  assertEqual(r.owners.join('|'), 'Papa|Maman|Papa', 'Les utilisateurs sont conservés');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `;(() => {
    MOBILITE_ACTIONS.fill.save({
      'ma-fill-vehicle': 'veh-clio',
      'ma-fill-date': '2026-01-10',
      'ma-fill-distance': '500',
      'ma-fill-volume': '40',
      'ma-fill-cost': '70',
      'ma-fill-station': 'Test'
    }, null);
    MOBILITE_ACTIONS.deadline.save({
      'ma-deadline-vehicle': 'veh-mg-luxury',
      'ma-deadline-type': 'Contrôle technique',
      'ma-deadline-date': '2027-02-15',
      'ma-deadline-mileage': '',
      'ma-deadline-notes': ''
    }, null);
    MOBILITE_ACTIONS.deadline.save({
      'ma-deadline-vehicle': 'veh-clio',
      'ma-deadline-type': 'Vidange',
      'ma-deadline-date': '',
      'ma-deadline-mileage': '60000',
      'ma-deadline-notes': ''
    }, null);
    mobiliteRebuildSync();
    const row = mobiliteFuelRows();
    return {
      consumption: row.includes('8.0 /100 km'),
      cost: row.includes('0.14 €/km'),
      mileageBadge: mobiliteDeadlineBadge(mobiliteData().deadlines[1]).includes('km restants'),
      agenda: state.agenda.some((event) => String(event.id || '').startsWith('mobilite-')),
      task: state.tasks.some((task) => String(task.id || '').startsWith('mobilite-task-')),
    };
  })()`);
  assert(r.consumption, 'La consommation doit être de 8,0 /100 km');
  assert(r.cost, 'Le coût au km doit être de 0,14 €/km');
  assert(r.mileageBadge, 'Une échéance kilométrique doit afficher les km restants');
  assert(r.agenda, 'L’échéance doit alimenter l’agenda');
  assert(r.task, 'L’échéance doit alimenter les tâches');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `;(() => {
    const normalized = normalizeMobilite({
      vehicles: [],
      fills: [null, { id: 'fill-1', vehicleId: 'veh-clio', volume: 40 }],
    });
    const legacy = normalizeImportedState({});
    return { vehicles: normalized.vehicles.length, fills: normalized.fills.length, legacyVehicles: legacy.mobilite.vehicles.length };
  })()`);
  assertEqual(r.vehicles, 0, 'Une liste de véhicules vide explicite reste vide');
  assertEqual(r.fills, 1, 'Les entrées invalides sont ignorées');
  assertEqual(r.legacyVehicles, 3, 'Les anciennes sauvegardes reçoivent les véhicules par défaut');
}

{
  const { sandbox, localStorage } = createSandbox();
  const r = runApp(sandbox, `;(() => {
    MOBILITE_ACTIONS.fill.save({ 'ma-fill-vehicle':'veh-clio', 'ma-fill-date':'2026-01-10', 'ma-fill-distance':'500', 'ma-fill-volume':'40', 'ma-fill-cost':'70', 'ma-fill-station':'Test' }, null);
    MOBILITE_ACTIONS.maintenance.save({ 'ma-maint-vehicle':'veh-mg-luxury', 'ma-maint-date':'2026-01-11', 'ma-maint-type':'Vidange', 'ma-maint-garage':'Garage', 'ma-maint-cost':'248', 'ma-maint-next-date':'', 'ma-maint-next-mileage':'', 'ma-maint-notes':'' }, null);
    MOBILITE_ACTIONS.fine.save({ 'ma-fine-vehicle':'veh-clio', 'ma-fine-date':'2026-01-12', 'ma-fine-reason':'Vitesse', 'ma-fine-amount':'45', 'ma-fine-status':'À payer' }, null);
    mobiliteBudgetSync();
    mobiliteBudgetSync();
    saveState();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const normalized = normalizeImportedState(saved);
    const linked = state.budget.depenses.filter((d) => d.source === 'mobilite');
    return {
      count: linked.length,
      total: linked.reduce((sum, d) => sum + d.montant, 0),
      savedCount: saved.budget.depenses.filter((d) => d.source === 'mobilite').length,
      normalizedCount: normalized.budget.depenses.filter((d) => d.source === 'mobilite').length,
      vehicleId: linked[0]?.vehicleId,
    };
  })()`);
  assertEqual(r.count, 3, 'Les trois dépenses Mobilité sont synchronisées sans doublon');
  assertEqual(r.total, 363, 'Le total Budget comprend carburant, entretien et amende');
  assertEqual(r.savedCount, 3, 'Les liens sont conservés dans la sauvegarde');
  assertEqual(r.normalizedCount, 3, 'Les liens sont conservés après réimport');
  assertEqual(r.vehicleId, 'veh-clio', 'La dépense reste liée au véhicule');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `;(() => {
    const before = state.budget.depenses.filter((d) => d.source === 'mobilite').length;
    pushUndoSnapshot();
    MOBILITE_ACTIONS.maintenance.save({ 'ma-maint-vehicle':'veh-mg-luxury', 'ma-maint-date':'2026-01-11', 'ma-maint-type':'Vidange', 'ma-maint-garage':'Garage', 'ma-maint-cost':'248', 'ma-maint-next-date':'', 'ma-maint-next-mileage':'', 'ma-maint-notes':'' }, null);
    mobiliteBudgetSync();
    const after = state.budget.depenses.filter((d) => d.source === 'mobilite').length;
    performUndo();
    return {
      before,
      after,
      restored: state.budget.depenses.filter((d) => d.source === 'mobilite').length,
      maintenance: state.mobilite.maintenance.length,
    };
  })()`);
  assertEqual(r.before, 0, 'Aucune dépense liée au départ');
  assertEqual(r.after, 1, 'L’entretien est ajouté au Budget');
  assertEqual(r.restored, 0, 'L’annulation retire aussi la dépense Budget');
  assertEqual(r.maintenance, 0, 'L’annulation restaure le carnet véhicule');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `;(() => {
    const photo = 'data:image/jpeg;base64,AAAA';
    state.mobilite.vehicles = [{ id: 'veh-test', name: 'Test', owner: 'Papa', color: 'Blanche', fuel: 'Essence', mileage: 0, photo }];
    const card = mobiliteVehicleCard(state.mobilite.vehicles[0], 0, true);
    const dash = familyDashboardHtml();
    MOBILITE_ACTIONS.vehicle.save({
      'ma-vehicle-name': 'Test',
      'ma-vehicle-owner': 'Papa',
      'ma-vehicle-color': 'Blanche',
      'ma-vehicle-fuel': 'Essence',
      'ma-vehicle-plate': '',
      'ma-vehicle-year': '',
      'ma-vehicle-mileage': '',
      'ma-vehicle-tank': '',
      'ma-vehicle-photoData': photo
    }, 0);
    const savedWithPhoto = state.mobilite.vehicles[0].photo;
    MOBILITE_ACTIONS.vehicle.save({
      'ma-vehicle-name': 'Test',
      'ma-vehicle-owner': 'Papa',
      'ma-vehicle-color': 'Blanche',
      'ma-vehicle-fuel': 'Essence',
      'ma-vehicle-plate': '',
      'ma-vehicle-year': '',
      'ma-vehicle-mileage': '',
      'ma-vehicle-tank': ''
    }, 0);
    const savedWithoutPhoto = state.mobilite.vehicles[0].photo;
    return {
      cardPhoto: card.includes('mobilite-vehicle-photo'),
      cardNeutral: card.includes('Kilométrage non renseigné') && !card.includes('0 km'),
      dashPhoto: dash.includes('family-vehicle-photo'),
      dashNeutral: dash.includes('Kilométrage non renseigné') && !dash.includes('0 km'),
      savedWithPhoto,
      savedWithoutPhoto,
    };
  })()`);
  assert(r.cardPhoto, 'La carte véhicule doit afficher la photo à gauche');
  assert(r.cardNeutral, 'La carte véhicule doit afficher une mention neutre pour le kilométrage non renseigné');
  assert(r.dashPhoto, 'Le tableau de bord doit afficher la photo du véhicule');
  assert(r.dashNeutral, 'Le tableau de bord doit afficher une mention neutre pour le kilométrage non renseigné');
  assertEqual(r.savedWithPhoto, 'data:image/jpeg;base64,AAAA', 'La photo du véhicule doit être enregistrée');
  assertEqual(r.savedWithoutPhoto, 'data:image/jpeg;base64,AAAA', 'La photo existante doit être conservée si aucune nouvelle photo n’est fournie');
}
