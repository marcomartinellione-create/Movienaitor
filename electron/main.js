// Movienaitor — wrapper Electron.
// Diversamente dalla TMS, i dati NON stanno in userData ma in una cartella condivisa
// (Google Drive) scelta dall'utente col picker nativo: è il "server" del gruppo.
// Il renderer (lo stesso Movienaitor.html del browser) parla con questo main via il
// ponte window.mvnFS (preload.js). Serviamo il renderer da app://mvn così che
// localStorage abbia un'origine stabile (ricordare "chi sei" tra i riavvii).
const { app, BrowserWindow, protocol, net, dialog, ipcMain, shell, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const fss = require('node:fs');
const https = require('node:https');
const { pathToFileURL } = require('node:url');
let autoUpdater = null;
try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { /* dipendenza assente in dev */ }

const REPO_OWNER = 'marcomartinellione-create';
const REPO_NAME = 'Movienaitor';
const REPO_RELEASES = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`;

// Locale italiana: senza, Chromium può mostrare i selettori <input type="date"> in
// formato americano (mm/dd/aaaa). Va impostata PRIMA che l'app sia pronta.
app.commandLine.appendSwitch('lang', 'it-IT');

// ── cartella condivisa (persistita in userData/mvn-config.json) ──────────────
const CFG = () => path.join(app.getPath('userData'), 'mvn-config.json');
let cartella = null;
// Config persistente in userData: cartella collegata + ultimo profilo scelto ("chi sei").
// Sta qui, non in localStorage, perché su app://mvn il localStorage non sopravvive ai riavvii.
async function leggiCfg(){ try { return JSON.parse(await fs.readFile(CFG(), 'utf8')) || {}; } catch (e) { return {}; } }
async function scriviCfg(patch){ const c = await leggiCfg(); Object.assign(c, patch); try { await fs.writeFile(CFG(), JSON.stringify(c)); } catch (e) {} }
// variante sincrona: serve alla chiusura della finestra (gli handler async non fanno in tempo)
function scriviCfgSync(patch){ let c = {}; try { c = JSON.parse(fss.readFileSync(CFG(), 'utf8')) || {}; } catch (e) {} Object.assign(c, patch); try { fss.writeFileSync(CFG(), JSON.stringify(c)); } catch (e) {} }
let statoWin = {}; // {width,height,x,y,maximized,fullscreen} — ricordato tra i riavvii
async function caricaCartella(){
  const j = await leggiCfg();
  if (j.cartella) cartella = j.cartella;
  if (cartella && !fss.existsSync(cartella)) cartella = null; // sync spostata/rimossa
}
async function salvaCartella(){ await scriviCfg({ cartella }); }

// ogni percorso relativo deve restare DENTRO la cartella condivisa
function risolvi(rel){
  if (!cartella) throw new Error('nessuna cartella collegata');
  const p = path.normalize(path.join(cartella, String(rel || '')));
  const fuori = path.relative(cartella, p);
  if (fuori.startsWith('..') || path.isAbsolute(fuori)) throw new Error('percorso non consentito: ' + rel);
  return p;
}
const MIME = { '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp' };

protocol.registerSchemesAsPrivileged([{
  scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true }
}]);

// ── letture dai servizi di gioco: SOLO GET, SOLO questi indirizzi ──
// Steam (e i servizi che verranno) non accettano richieste dalla pagina, quindi passano
// da qui. Ed è qui che si garantisce che l'app prende e basta: nessun altro metodo, nessun
// corpo, nessun indirizzo fuori elenco, niente redirezioni verso altrove.
const HOST_LETTURA = new Set(['api.steampowered.com']);
async function leggiWeb(url){
  let u;
  try { u = new URL(String(url)); } catch (e) { return { errore: 'indirizzo non valido' }; }
  if (u.protocol !== 'https:' || !HOST_LETTURA.has(u.hostname)) return { errore: 'indirizzo non consentito' };
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await net.fetch(u.toString(), { method: 'GET', redirect: 'error', signal: ctl.signal });
    return { status: r.status, testo: await r.text() };
  } catch (e) { return { errore: String((e && e.message) || e) }; }
  finally { clearTimeout(t); }
}

// ── PlayStation: un accesso col codice NPSSO, poi soltanto letture ──
// Sony non ha un'API pubblica: si usa quella dell'app PlayStation per telefono (come la
// libreria psn-api). Le uniche richieste che non sono letture sono le due verso il login
// di Sony che scambiano il codice con la chiave di lettura. La chiave di rinnovo resta su
// QUESTO PC, cifrata col portachiavi di Windows (safeStorage): non arriva mai alla pagina
// né alla cartella condivisa. Le letture accettano solo i percorsi di profilo, giochi e trofei.
const PSN_AUTH = 'https://ca.account.sony.com/api/authz/v3/oauth';
const PSN_CLIENT = '09515159-7237-4370-9b40-3806e67c0891';
const PSN_REDIRECT = 'com.scee.psxandroid.scecompcall://redirect';
const PSN_SCOPE = 'psn:mobile.v2.core psn:clientapp';
const PSN_BASIC = 'Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A=';
const PSN_API = 'https://m.np.playstation.com/api/';
const PSN_PERCORSI = /^\/api\/(trophy\/v1\/users\/|trophy\/v1\/npCommunicationIds\/|gamelist\/v2\/users\/|userProfile\/v1\/internal\/users\/)/;
const PSN_FILE = () => path.join(app.getPath('userData'), 'mvn-psn.json');
const psnAccessi = new Map();   // profilo → { t, scade }: chiave di lettura, solo in memoria
const psnRinnovi = new Map();   // profilo → rinnovo in corso (le letture parallele ne aspettano uno)
const slugOk = (s) => typeof s === 'string' && /^[\w-]{1,64}$/.test(s);

function psnRichiesta(url, { method = 'GET', headers = {}, corpo = null } = {}){
  return new Promise((ok) => {
    const req = https.request(url, { method, headers, timeout: 20000 }, (res) => {
      let d = ''; res.setEncoding('utf8');
      res.on('data', (c) => { d += c; });
      res.on('end', () => ok({ status: res.statusCode, location: String(res.headers.location || ''), testo: d }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => ok({ errore: String((e && e.message) || e) }));
    if (corpo) req.write(corpo);
    req.end();
  });
}
async function psnToken(parametri){
  const corpo = new URLSearchParams(parametri).toString();
  const r = await psnRichiesta(PSN_AUTH + '/token', { method: 'POST', corpo, headers: {
    'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(corpo), Authorization: PSN_BASIC } });
  if (r.errore) return { errore: 'rete' };
  let j = null; try { j = JSON.parse(r.testo); } catch (e) {}
  if (r.status === 200 && j && j.access_token) return j;
  return { errore: r.status >= 500 ? 'servizio' : 'codice' };
}
async function psnArchivio(){ try { return JSON.parse(await fs.readFile(PSN_FILE(), 'utf8')) || {}; } catch (e) { return {}; } }
async function psnSalvaArchivio(a){ await fs.writeFile(PSN_FILE(), JSON.stringify(a)); }
const psnCifra = (o) => safeStorage.encryptString(JSON.stringify(o)).toString('base64');
function psnDecifra(s){ try { return JSON.parse(safeStorage.decryptString(Buffer.from(String(s), 'base64'))); } catch (e) { return null; } }
async function psnRicorda(slug, j, rinnovoPrecedente){
  const a = await psnArchivio();
  const rinnovo = j.refresh_token
    ? { t: j.refresh_token, scade: j.refresh_token_expires_in ? Date.now() + j.refresh_token_expires_in * 1000 : 0 }
    : rinnovoPrecedente;
  a[slug] = { rinnovo: psnCifra(rinnovo) };
  await psnSalvaArchivio(a);
  psnAccessi.set(slug, { t: j.access_token, scade: Date.now() + (Number(j.expires_in) || 3600) * 1000 });
}
async function psnDimentica(slug){
  psnAccessi.delete(slug);
  const a = await psnArchivio();
  if (a[slug]) { delete a[slug]; await psnSalvaArchivio(a); }
}
async function psnAccesso(slug, npsso){
  if (!slugOk(slug)) return { errore: 'profilo' };
  if (!safeStorage.isEncryptionAvailable()) return { errore: 'cifratura' };
  const m = String(npsso || '').match(/[A-Za-z0-9]{64}/);   // accetta anche la risposta intera {"npsso":"…"}
  if (!m) return { errore: 'codice' };
  const q = new URLSearchParams({ access_type: 'offline', client_id: PSN_CLIENT, redirect_uri: PSN_REDIRECT, response_type: 'code', scope: PSN_SCOPE });
  // niente redirezioni seguite: il codice sta nell'indirizzo verso cui Sony rimanda
  const r = await psnRichiesta(PSN_AUTH + '/authorize?' + q, { headers: { Cookie: 'npsso=' + m[0] } });
  if (r.errore) return { errore: 'rete' };
  const code = new URLSearchParams(r.location.split('?')[1] || '').get('code');
  if (!code) return { errore: r.status >= 500 ? 'servizio' : 'codice' };
  const j = await psnToken({ code, redirect_uri: PSN_REDIRECT, grant_type: 'authorization_code', token_format: 'jwt' });
  if (j.errore) return j;
  await psnRicorda(slug, j);
  return { ok: true };
}
async function psnRinnova(slug){
  const a = await psnArchivio();
  const r = a[slug] && psnDecifra(a[slug].rinnovo);
  if (!r || !r.t) return { errore: 'scollegato' };
  if (r.scade && r.scade < Date.now()) { await psnDimentica(slug); return { errore: 'scaduto' }; }
  const j = await psnToken({ refresh_token: r.t, grant_type: 'refresh_token', token_format: 'jwt', scope: PSN_SCOPE });
  if (j.errore === 'codice') { await psnDimentica(slug); return { errore: 'scaduto' }; }
  if (j.errore) return j;
  await psnRicorda(slug, j, r);
  return { t: j.access_token };
}
async function psnChiave(slug){
  const c = psnAccessi.get(slug);
  if (c && c.scade - 60000 > Date.now()) return { t: c.t };
  if (!psnRinnovi.has(slug)) psnRinnovi.set(slug, psnRinnova(slug).finally(() => psnRinnovi.delete(slug)));
  return psnRinnovi.get(slug);
}
async function psnLeggi(slug, percorso){
  if (!slugOk(slug)) return { errore: 'profilo' };
  let u;
  try { u = new URL(String(percorso), PSN_API); } catch (e) { return { errore: 'indirizzo non valido' }; }
  if (u.origin !== 'https://m.np.playstation.com' || !PSN_PERCORSI.test(u.pathname)) return { errore: 'indirizzo non consentito' };
  for (let giro = 0; giro < 2; giro++) {
    const k = await psnChiave(slug);
    if (k.errore) return k;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await net.fetch(u.toString(), { method: 'GET', redirect: 'error', signal: ctl.signal,
        headers: { Authorization: 'Bearer ' + k.t, 'Accept-Language': 'it-IT' } });
      // chiave rifiutata prima della scadenza prevista: la si rinnova una volta
      if (r.status === 401 && giro === 0) { psnAccessi.delete(slug); continue; }
      return { status: r.status, testo: await r.text() };
    } catch (e) { return { errore: String((e && e.message) || e) }; }
    finally { clearTimeout(t); }
  }
  return { errore: 'scaduto' };
}

function registraIPC(){
  ipcMain.handle('mvn:leggiWeb', (e, url) => leggiWeb(url));
  ipcMain.handle('mvn:psnAccesso', (e, slug, npsso) => psnAccesso(slug, npsso));
  ipcMain.handle('mvn:psnLeggi', (e, slug, percorso) => psnLeggi(slug, percorso));
  ipcMain.handle('mvn:psnScollega', async (e, slug) => { if (slugOk(slug)) await psnDimentica(slug); return true; });
  ipcMain.handle('mvn:psnStato', async (e, slug) => ({ collegato: slugOk(slug) && !!(await psnArchivio())[slug] }));
  ipcMain.handle('mvn:scegli', async () => {
    const r = await dialog.showOpenDialog({
      title: 'Scegli la cartella condivisa di Movienaitor',
      properties: ['openDirectory', 'createDirectory']
    });
    if (r.canceled || !r.filePaths[0]) return null;
    cartella = r.filePaths[0]; await salvaCartella();
    return { path: cartella, name: path.basename(cartella) };
  });
  ipcMain.handle('mvn:corrente', () => cartella ? { path: cartella, name: path.basename(cartella) } : null);

  // "chi sei": ultimo profilo scelto, ricordato tra i riavvii
  ipcMain.handle('mvn:getMe', async () => (await leggiCfg()).lastProfile || null);
  ipcMain.handle('mvn:setMe', async (e, slug) => { await scriviCfg({ lastProfile: slug || null }); return true; });
  // modalità host (questo PC prepara i film): ricordata tra i riavvii
  ipcMain.handle('mvn:getHost', async () => !!(await leggiCfg()).host);
  ipcMain.handle('mvn:setHost', async (e, on) => { await scriviCfg({ host: !!on }); return true; });
  // modalita' film / serie TV: come l'host, sta nel config di sistema perche' su app://mvn
  // il localStorage non sopravvive ai riavvii
  ipcMain.handle('mvn:getModo', async () => (await leggiCfg()).modo || null);
  ipcMain.handle('mvn:setModo', async (e, m) => { await scriviCfg({ modo: m === 'serie' ? 'serie' : 'film' }); return true; });

  ipcMain.handle('mvn:readJSON', async (e, rel) => {
    try { return JSON.parse(await fs.readFile(risolvi(rel), 'utf8')); } catch (err) { return null; }
  });
  ipcMain.handle('mvn:writeJSON', async (e, rel, obj) => {
    const p = risolvi(rel);
    await fs.mkdir(path.dirname(p), { recursive: true });
    const txt = JSON.stringify(obj, null, 2);
    // scrittura atomica: un crash a metà non corrompe il file esistente (storici insostituibili)
    const tmp = p + '.tmp-' + process.pid + '-' + Date.now();
    try { await fs.writeFile(tmp, txt, 'utf8'); await fs.rename(tmp, p); }
    catch (err) { try { await fs.rm(tmp, { force: true }); } catch (e2) {} await fs.writeFile(p, txt, 'utf8'); }
    return true;
  });
  ipcMain.handle('mvn:writeBlob', async (e, rel, buf) => {
    const p = risolvi(rel);
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, Buffer.from(buf));
    return true;
  });
  ipcMain.handle('mvn:list', async (e, rel) => {
    try {
      const items = await fs.readdir(risolvi(rel), { withFileTypes: true });
      return items.filter(d => d.isFile()).map(d => d.name);
    } catch (err) { return []; }
  });
  ipcMain.handle('mvn:elenca', async (e, rel) => {
    try {
      const items = await fs.readdir(risolvi(rel), { withFileTypes: true });
      return {
        dirs: items.filter(d => d.isDirectory()).map(d => d.name),
        files: items.filter(d => d.isFile()).map(d => d.name)
      };
    } catch (err) { return { dirs: [], files: [] }; }
  });
  ipcMain.handle('mvn:cancella', async (e, rel) => {
    try { await fs.rm(risolvi(rel), { force: true }); return true; } catch (err) { return false; }
  });
  ipcMain.handle('mvn:fileURL', async (e, rel) => {
    try {
      const p = risolvi(rel);
      const b = await fs.readFile(p);
      const mime = MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';
      return `data:${mime};base64,${b.toString('base64')}`;
    } catch (err) { return null; }
  });
  ipcMain.handle('mvn:scarica', (e, url, rel) => new Promise((resolve) => {
    try {
      const p = risolvi(rel);
      https.get(url, (res) => {
        if (res.statusCode !== 200) { res.resume(); return resolve(false); }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', async () => {
          try { await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, Buffer.concat(chunks)); resolve(true); }
          catch (err) { resolve(false); }
        });
      }).on('error', () => resolve(false));
    } catch (err) { resolve(false); }
  }));
  ipcMain.handle('mvn:releases', () => shell.openExternal(REPO_RELEASES));
  // Solo https, e solo dal renderer: apre nel browser di sistema invece che in una
  // finestra Electron spoglia (target="_blank" farebbe quello).
  ipcMain.handle('mvn:apriEsterno', (e, url) => {
    if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return false;
    shell.openExternal(url);
    return true;
  });
  ipcMain.handle('mvn:apriPercorso', async (e, p) => {
    if (!p) return false;
    const err = await shell.openPath(p);   // stringa vuota = aperto con successo
    return !err;
  });
  ipcMain.handle('mvn:versione', () => app.getVersion());
}

function createWindow(){
  const s = statoWin || {};
  const opts = {
    width: s.width || 1280, height: s.height || 840, minWidth: 940, minHeight: 620,
    backgroundColor: '#191014', title: 'Movienaitor', show: false,
    icon: path.join(__dirname, 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      spellcheck: true,
      preload: path.join(__dirname, 'preload.js')
    }
  };
  if (typeof s.x === 'number' && typeof s.y === 'number') { opts.x = s.x; opts.y = s.y; }
  const win = new BrowserWindow(opts);
  win.removeMenu();
  // Correttore ortografico italiano (sottolinea le parole fuori dizionario)
  try { win.webContents.session.setSpellCheckerLanguages(['it']); } catch (e) { /* dizionario IT non disponibile */ }
  // Tasto destro su una parola errata → suggerimenti
  win.webContents.on('context-menu', (e, params) => {
    if (!params.misspelledWord) return;
    const { Menu, MenuItem } = require('electron');
    const menu = new Menu();
    for (const s of (params.dictionarySuggestions || [])) menu.append(new MenuItem({ label: s, click: () => win.webContents.replaceMisspelling(s) }));
    if ((params.dictionarySuggestions || []).length) menu.append(new MenuItem({ type: 'separator' }));
    menu.append(new MenuItem({ label: 'Aggiungi al dizionario', click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) }));
    menu.popup();
  });
  // ripropone com'era l'ultima volta: schermo intero o finestra (o massimizzata)
  if (s.fullscreen) win.setFullScreen(true);
  else if (s.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  // F11 per entrare/uscire da schermo intero (niente menù nell'app)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // alla chiusura salva lo stato (dimensioni "normali" + flag) per il prossimo avvio
  win.on('close', () => {
    const b = win.getNormalBounds();
    scriviCfgSync({ finestra: { width: b.width, height: b.height, x: b.x, y: b.y, maximized: win.isMaximized(), fullscreen: win.isFullScreen() } });
  });
  win.loadURL('app://mvn/index.html');
  if (process.env.MVN_DIAG) diagnostica(win);
  return win;
}

// Hook di verifica automatica (attivo solo con MVN_DIAG): controlla che il renderer
// carichi da app://mvn e che il ponte window.mvnFS funzioni davvero contro una cartella
// (MVN_DIAG_DIR). Non incide sull'uso normale. Chiude l'app a controllo finito.
function diagnostica(win){
  const wc = win.webContents;
  setTimeout(() => { console.log('DIAG timeout'); app.quit(); }, 15000); // rete di sicurezza
  wc.on('did-fail-load', (e, code, desc, url) => console.log('DIAG did-fail-load', code, desc, url));
  wc.on('preload-error', (e, p, err) => console.log('DIAG preload-error', err && err.message));
  wc.on('render-process-gone', (e, d) => console.log('DIAG render-gone', JSON.stringify(d)));
  wc.on('did-finish-load', async () => {
    try {
      const base = await wc.executeJavaScript(
        `JSON.stringify({mvnFS: typeof window.mvnFS, mvnUpdate: typeof window.mvnUpdate, ` +
        `url: location.href, gate: (document.querySelector('#gate-card')||{}).textContent && document.querySelector('#gate-card').textContent.replace(/\\s+/g,' ').trim().slice(0,70), ` +
        `btnCollega: !!document.querySelector('#btn-collega')})`);
      console.log('DIAG base', base);
      console.log('DIAG statoWin', JSON.stringify(statoWin));
      if (process.env.MVN_DIAG_SETME){ await wc.executeJavaScript(`window.mvnFS.ricordaProfilo(${JSON.stringify(process.env.MVN_DIAG_SETME)})`); console.log('DIAG setme', process.env.MVN_DIAG_SETME); }
      console.log('DIAG getme', JSON.stringify(await wc.executeJavaScript('window.mvnFS.profiloRicordato()')));
      if (process.env.MVN_DIAG_DIR){
        const rt = await wc.executeJavaScript(`(async()=>{
          await window.mvnFS.writeJSON('profili/_diag.json', {nome:'Diag', slug:'_diag', lista:[1,2,3]});
          const back = await window.mvnFS.readJSON('profili/_diag.json');
          const list = await window.mvnFS.list('profili');
          await window.mvnFS.writeJSON('storico.json', {visioni:[]});
          return JSON.stringify({scritto:!!back, voci:back&&back.lista.length, list, url:await window.mvnFS.fileURL('mancante.jpg')});
        })()`);
        console.log('DIAG roundtrip', rt);
      }
    } catch (err) { console.log('DIAG exec-err', err.message); }
    console.log('DIAG done');
    setTimeout(() => app.quit(), 300);
  });
}

// Auto-update via GitHub Releases (solo app installata). Repo PUBBLICO: nessun token,
// electron-updater legge da sé le release. In caso di errore (es. offline) resta il
// bottone "Pagina rilasci" nell'app come via manuale.
function avviaUpdater(){
  if (!app.isPackaged || !autoUpdater) return;
  autoUpdater.autoDownload = false;
  const manda = (d) => { const w = BrowserWindow.getAllWindows()[0]; if (w) try { w.webContents.send('mvn-update', d); } catch (e) {} };
  autoUpdater.on('update-available', (info) => manda({ tipo: 'disponibile', versione: info.version }));
  autoUpdater.on('update-downloaded', (info) => manda({ tipo: 'pronto', versione: info.version }));
  autoUpdater.on('error', () => { /* offline o repo privato senza token: silenzio */ });
  ipcMain.on('mvn-update-azione', (e, azione) => {
    if (azione === 'scarica') autoUpdater.downloadUpdate().catch(() => {});
    else if (azione === 'riavvia') autoUpdater.quitAndInstall();
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

if (!app.requestSingleInstanceLock()){
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w){ if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(async () => {
    await caricaCartella();
    statoWin = (await leggiCfg()).finestra || {};
    if (process.env.MVN_DIAG_DIR) cartella = process.env.MVN_DIAG_DIR; // solo per la verifica automatica
    registraIPC();
    // serve renderer/ sotto app://mvn/… con protezione path traversal
    protocol.handle('app', (request) => {
      const url = new URL(request.url);
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
      const dir = path.join(__dirname, 'renderer');
      const file = path.join(dir, path.normalize(rel));
      const fuori = path.relative(dir, file);
      if (fuori.startsWith('..') || path.isAbsolute(fuori)) return new Response('Forbidden', { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });
    createWindow();
    avviaUpdater();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
