const suites = ['load.test.js', 'backup.test.js', 'budget.test.js', 'comfort.test.js', 'crypto.test.js', 'css.test.js', 'dom.test.js', 'occurrence.test.js', 'phone.test.js', 'reminders.test.js', 'season.test.js', 'settings.test.js', 'stock-camera.test.js', 'stock-lot.test.js', 'stock-reconciliation.test.js', 'split-task.test.js', 'family-stars.test.js', 'family-hub.test.js', 'home-scene.test.js', 'mobilite.test.js', 'agenda.test.js'];

(async () => {
  let failed = 0;
  for (const suite of suites) {
    try {
      await require('./' + suite);
      console.log('✓ ' + suite);
    } catch (e) {
      failed++;
      console.error('✗ ' + suite + '\n  ' + e.message);
    }
  }

  if (failed) {
    console.error(`\n${failed} suite(s) en échec`);
    process.exit(1);
  }
  console.log('\nTous les tests passent ✓');
  process.exit(0);
})();
