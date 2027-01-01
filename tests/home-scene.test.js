const { ROOT, fs, path, createSandbox, runApp, assert, assertEqual } = require('./helpers');

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => ({
      day: homeSceneMood(new Date(2026, 0, 15, 10, 0), 0, true),
      night: homeSceneMood(new Date(2026, 0, 15, 22, 0), 0, true),
      rain: homeSceneMood(new Date(2026, 0, 15, 10, 0), 63, true),
      offline: homeSceneMood(new Date(2026, 0, 15, 10, 0), 63, false),
      bubble: homeBubbleMessages(new Date(2026, 0, 15, 22, 0), null, false),
    }))()
  `);
  assertEqual(r.day.period, 'jour', 'À 10h, le ciel doit être en mode jour');
  assertEqual(r.day.lights, false, 'Les lumières de la maison doivent être éteintes en pleine journée');
  assertEqual(r.night.period, 'nuit', 'À 22h, le ciel doit être nocturne');
  assertEqual(r.night.lights, true, 'Les lumières de la maison doivent être allumées la nuit');
  assertEqual(r.rain.weather, 'rain', 'Le code météo de pluie doit activer la pluie');
  assertEqual(r.offline.weather, null, 'La météo ne doit pas modifier l’illustration hors ligne');
  assertEqual(r.bubble[0].title, 'Bonne nuit !', 'La bulle doit suivre le moment de la journée');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => ({
      periods: [
        [new Date(2026, 0, 15, 7, 0), 'nuit'],
        [new Date(2026, 0, 15, 7, 1), 'leve'],
        [new Date(2026, 0, 15, 9, 0), 'leve'],
        [new Date(2026, 0, 15, 9, 1), 'jour'],
        [new Date(2026, 0, 15, 18, 0), 'jour'],
        [new Date(2026, 0, 15, 18, 1), 'coucher'],
        [new Date(2026, 0, 15, 19, 59), 'coucher'],
        [new Date(2026, 0, 15, 20, 0), 'nuit'],
      ].map(([date, expected]) => ({ actual: homePeriodForDate(date), expected })),
      backgrounds: ['nuit', 'leve', 'jour', 'coucher'].map(homeBackgroundForPeriod),
    }))()
  `);
  r.periods.forEach(({ actual, expected }) => assertEqual(actual, expected, `Plage horaire incorrecte pour ${expected}`));
  assertEqual(r.backgrounds.join(','), 'assets/home-bg-nuit.jpg,assets/home-bg-leve.jpg,assets/home-bg-jour.jpg,assets/home-bg-coucher.jpg', 'Les quatre fonds doivent correspondre aux quatre moments de la journée');
}

{
  const { sandbox } = createSandbox();
  const r = runApp(sandbox, `
    ;(() => ({
      snow: homeWeatherKind(71),
      storm: homeWeatherKind(95),
      clear: homeWeatherKind(0),
      missing: homeWeatherKind(null),
      unknown: homeWeatherKind(123),
    }))()
  `);
  assertEqual(r.snow, 'snow', 'La neige doit avoir son propre effet');
  assertEqual(r.storm, 'storm', 'L’orage doit avoir son propre effet');
  assertEqual(r.clear, 'clearsky', 'Le ciel dégagé doit rester disponible');
  assertEqual(r.missing, null, 'Une météo absente ne doit pas être confondue avec un ciel dégagé');
  assertEqual(r.unknown, null, 'Un code inconnu ne doit pas casser l’illustration');
}

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const script = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
assert(script.includes('assets/home-reference.png'), 'La maquette de référence doit être utilisée par l’accueil (avatars famille)');
assert(fs.existsSync(path.join(ROOT, 'assets', 'home-reference.png')), 'L’image de référence doit être présente dans les assets');
assert(serviceWorker.includes("'assets/home-reference.png'"), 'L’image de référence doit être mise en cache hors ligne');
assert(fs.existsSync(path.join(ROOT, 'assets', 'home-background.png')), 'Le fond nettoyé doit être présent dans les assets');
assert(serviceWorker.includes("'assets/home-background.png'"), 'Le fond nettoyé doit être mis en cache hors ligne');
assert(!html.includes('home-speech-bubble'), 'La bulle doit être retirée pour le moment');
assert(!html.includes('home-weather-effects'), 'Les filtres météo visuels doivent être retirés');

for (const period of ['nuit', 'leve', 'jour', 'coucher']) {
  assert(fs.existsSync(path.join(ROOT, 'assets', `home-bg-${period}.jpg`)), `Le fond ${period} doit être présent`);
  assert(serviceWorker.includes(`'assets/home-bg-${period}.jpg'`), `Le fond ${period} doit être mis en cache hors ligne`);
}

for (const profile of ['Maman', 'Papa', 'Pom-Pom', 'Hugo']) {
  const { sandbox } = createSandbox();
  runApp(sandbox, `openHomeProfileUniverse(${JSON.stringify(profile)});`);
}
