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
const serviceWorker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
assert(html.includes('assets/home-reference.png'), 'La maquette de référence doit être utilisée par l’accueil');
assert(fs.existsSync(path.join(ROOT, 'assets', 'home-reference.png')), 'L’image de référence doit être présente dans les assets');
assert(serviceWorker.includes("'assets/home-reference.png'"), 'L’image de référence doit être mise en cache hors ligne');
assert(fs.existsSync(path.join(ROOT, 'assets', 'home-background.png')), 'Le fond nettoyé doit être présent dans les assets');
assert(serviceWorker.includes("'assets/home-background.png'"), 'Le fond nettoyé doit être mis en cache hors ligne');
assert(!html.includes('home-speech-bubble'), 'La bulle doit être retirée pour le moment');

for (const profile of ['Maman', 'Papa', 'Pom-Pom', 'Hugo']) {
  const { sandbox } = createSandbox();
  runApp(sandbox, `openHomeProfileUniverse(${JSON.stringify(profile)});`);
}
