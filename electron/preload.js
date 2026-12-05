// Ponte sicuro renderer ↔ main (contextIsolation + sandbox).
// Espone solo le operazioni sulla cartella condivisa: nessun accesso diretto a Node.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mvnFS', {
  scegliCartella:    ()        => ipcRenderer.invoke('mvn:scegli'),
  cartellaCorrente:  ()        => ipcRenderer.invoke('mvn:corrente'),
  readJSON:          (rel)     => ipcRenderer.invoke('mvn:readJSON', rel),
  writeJSON:         (rel, o)  => ipcRenderer.invoke('mvn:writeJSON', rel, o),
  writeBlob:         (rel, b)  => ipcRenderer.invoke('mvn:writeBlob', rel, b),
  list:              (rel)     => ipcRenderer.invoke('mvn:list', rel),
  elenca:            (rel)     => ipcRenderer.invoke('mvn:elenca', rel),
  cancella:          (rel)     => ipcRenderer.invoke('mvn:cancella', rel),
  fileURL:           (rel)     => ipcRenderer.invoke('mvn:fileURL', rel),
  scaricaImmagine:   (url,rel) => ipcRenderer.invoke('mvn:scarica', url, rel),
  profiloRicordato:  ()        => ipcRenderer.invoke('mvn:getMe'),
  ricordaProfilo:    (slug)    => ipcRenderer.invoke('mvn:setMe', slug),
  hostRicordato:     ()        => ipcRenderer.invoke('mvn:getHost'),
  ricordaHost:       (on)      => ipcRenderer.invoke('mvn:setHost', on),
  modoRicordato:     ()        => ipcRenderer.invoke('mvn:getModo'),
  ricordaModo:       (m)       => ipcRenderer.invoke('mvn:setModo', m),
  apriReleases:      ()        => ipcRenderer.invoke('mvn:releases'),
  apriEsterno:       (url)     => ipcRenderer.invoke('mvn:apriEsterno', url),
  apriPercorso:      (p)       => ipcRenderer.invoke('mvn:apriPercorso', p),
  versione:          ()        => ipcRenderer.invoke('mvn:versione'),
  // solo letture dai servizi di gioco: il main accetta GET verso un elenco fisso
  leggiWeb:          (url)     => ipcRenderer.invoke('mvn:leggiWeb', url),
  // PlayStation: la chiave resta nel main, cifrata su questo PC; la pagina chiede solo letture
  psnAccesso:        (slug, npsso) => ipcRenderer.invoke('mvn:psnAccesso', slug, npsso),
  psnLeggi:          (slug, perc)  => ipcRenderer.invoke('mvn:psnLeggi', slug, perc),
  psnScollega:       (slug)        => ipcRenderer.invoke('mvn:psnScollega', slug),
  psnStato:          (slug)        => ipcRenderer.invoke('mvn:psnStato', slug)
});

contextBridge.exposeInMainWorld('mvnUpdate', {
  onEvento: (cb) => ipcRenderer.on('mvn-update', (e, d) => cb(d)),
  azione:   (a)  => ipcRenderer.send('mvn-update-azione', a)
});
