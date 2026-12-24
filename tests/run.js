const suites = ['load.test.js', 'comfort.test.js', 'css.test.js', 'dom.test.js'];

let failed = 0;
for (const suite of suites) {
  try {
    require('./' + suite);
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
