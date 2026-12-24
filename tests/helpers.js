const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function universal() {
  const fn = function () { return universal(); };
  return new Proxy(fn, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => '';
      if (p === Symbol.iterator) return function* () {};
      if (p === 'length') return 0;
      if (p === 'then') return undefined;
      return universal();
    },
    set() { return true; },
    apply() { return universal(); },
  });
}

function makeClassList(set) {
  return {
    add: (...c) => c.forEach((x) => set.add(x)),
    remove: (...c) => c.forEach((x) => set.delete(x)),
    toggle: (c, force) => {
      const want = force === undefined ? !set.has(c) : !!force;
      if (want) set.add(c); else set.delete(c);
      return want;
    },
    contains: (c) => set.has(c),
  };
}

function createSandbox({ storedState } = {}) {
  const docElClasses = new Set();
  const docEl = {
    style: {},
    attrs: {},
    classList: makeClassList(docElClasses),
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
  };
  const documentMock = new Proxy({}, {
    get(t, p) {
      if (p === 'documentElement') return docEl;
      return universal();
    },
    set() { return true; },
  });

  let audioCount = 0;
  class MockAudioContext {
    constructor() { audioCount++; this.currentTime = 0; this.destination = {}; this.state = 'running'; }
    createOscillator() { return { type: '', frequency: { setValueAtTime() {}, value: 0 }, connect() {}, start() {}, stop() {} }; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  }
  const windowMock = new Proxy({}, {
    get(t, p) {
      if (p === 'AudioContext') return MockAudioContext;
      if (p === 'webkitAudioContext') return undefined;
      return universal();
    },
    set() { return true; },
  });

  const store = {};
  if (storedState) store['DASHBOARD_TABLETTE_FAMILLE'] = JSON.stringify(storedState);
  const sessionStore = {};
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const sessionStorage = {
    getItem: (k) => (k in sessionStore ? sessionStore[k] : null),
    setItem: (k, v) => { sessionStore[k] = String(v); },
    removeItem: (k) => { delete sessionStore[k]; },
  };

  const sandbox = {
    localStorage,
    sessionStorage,
    document: documentMock,
    window: windowMock,
    navigator: universal(),
    location: universal(),
    fetch: () => new Promise(() => {}),
    structuredClone: (o) => JSON.parse(JSON.stringify(o)),
    crypto: require('crypto').webcrypto,
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: (cb) => setTimeout(cb, 0),
    console,
    URL, TextEncoder, TextDecoder, atob, btoa,
    __getAudioCount: () => audioCount,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  return { sandbox, store, sessionStore, docEl, docElClasses, localStorage, sessionStorage };
}

function runApp(sandbox, testCode) {
  const src = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
  return vm.runInContext(src + testCode, sandbox, { filename: 'script.js' });
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg} — attendu: ${JSON.stringify(expected)}, obtenu: ${JSON.stringify(actual)}`);
  }
}

module.exports = { ROOT, fs, path, createSandbox, runApp, assert, assertEqual };
