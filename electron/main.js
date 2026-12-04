// Movienaitor — wrapper Electron.
// Diversamente dalla TMS, i dati NON stanno in userData ma in una cartella condivisa
// (Google Drive) scelta dall'utente col picker nativo: è il "server" del gruppo.
// Il renderer (lo stesso Movienaitor.html del browser) parla con questo main via il
// ponte window.mvnFS (preload.js). Serviamo il renderer da app://mvn così che
// localStorage abbia un'origine stabile (ricordare "chi sei" tra i riavvii).
const { app, BrowserWindow, protocol, net, dialog, ipcMain, shell } = require('electron');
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

function registraIPC(){
  ipcMain.handle('mvn:leggiWeb', (e, url) => leggiWeb(url));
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
