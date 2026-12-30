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
  assertEqual(r.legacyVehicles, 3, 'Les anciens sauvegardes reçoivent les véhicules par défaut');
}
