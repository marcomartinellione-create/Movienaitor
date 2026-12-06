# Movienaitor — Manuale

> Versione testuale del manuale impaginato: [Manuale.html](Manuale.html), nella stessa
> cartella — un file autonomo, apribile con un doppio clic, senza connessione né account.
> Le due copie vengono mantenute allineate.

- **Il progetto su GitHub** — codice, versioni da scaricare e novità di ogni aggiornamento:
  <https://github.com/marcomartinellione-create/Movienaitor>
- **Video tutorial** — una panoramica in video di come si usa: *non ancora pubblicato.*

## 1. Descrizione

**In sintesi.** Movienaitor è un'applicazione per la **selezione condivisa di un titolo** fra più partecipanti e per l'**archiviazione delle relative recensioni**. Nata per la scelta del film, gestisce oggi quattro categorie: film, serie TV, videogiochi e libri.

Ogni partecipante mantiene un elenco personale di titoli con un indice di preferenza; l'applicazione calcola una classifica in base ai presenti e registra la sessione in uno storico condiviso.

### Struttura
Le quattro categorie sono indipendenti: elenchi, storico, recensioni e suggerimenti di una categoria non interagiscono con quelli delle altre. La categoria attiva si seleziona dal comando in basso a destra.

Ogni categoria espone quattro sezioni, corrispondenti alle schede in alto:

<table><thead><tr><th>Sezione</th><th>Funzione</th></tr></thead><tbody><tr><td>Sala</td><td>Selezione dei partecipanti e calcolo della classifica della sessione.</td></tr><tr><td>Watch List</td><td>Elenco personale: titoli da fruire e titoli già fruiti.</td></tr><tr><td>Raccolta</td><td>Titoli da recensire e recensioni (voto e testo); le persone del gruppo, con foto, recensioni e titoli da recensire di ciascuna; nei Videogiochi anche servizi di gioco e trofei.</td></tr><tr><td>Per te</td><td>Suggerimenti calcolati sulle recensioni del profilo.</td></tr></tbody></table>A queste si aggiungono le **impostazioni**, il comando di **segnalazione** e, per i profili con modalità host attiva, due sezioni supplementari.

---

## 2. Archiviazione dei dati

**In sintesi.** L'applicazione è costituita da un **unico file** e non richiede alcun server. I dati risiedono in una **cartella locale** indicata al primo avvio: restano quindi sul dispositivo dell'utente e non dipendono da servizi esterni.

Collocando tale cartella in un servizio di sincronizzazione (Google Drive o equivalente) si ottengono due effetti: l'accesso da **più dispositivi** e la condivisione fra **più profili**. La sincronizzazione è facoltativa: senza, l'applicazione funziona in modalità mono-utente.

### Contenuto della cartella
Il formato è JSON, in chiaro e ispezionabile. Non è previsto alcun database.

<table><thead><tr><th>Percorso</th><th>Contenuto</th></tr></thead><tbody><tr><td>`profili/<nome>.json`</td><td>Un profilo: elenchi, generi preferiti, gruppi, chiavi personali, foto.</td></tr><tr><td>`storico.json`</td><td>Sessioni registrate. Ogni categoria dispone del proprio file nella rispettiva sottocartella: `serie/`, `giochi/`, `libri/`.</td></tr><tr><td>`config.json`</td><td>Chiavi condivise e parametri della formula di classifica.</td></tr><tr><td>`recensioni/<nome>/`</td><td>Recensioni del profilo, un file per titolo.</td></tr><tr><td>`giochi/librerie/<nome>.json`</td><td>Dati letti dai servizi di gioco collegati (ore, ultima sessione, obiettivi). Scritto soltanto dal titolare.</td></tr></tbody></table>
### Prevenzione dei conflitti
Il modello adotta il criterio di **un solo scrittore per file**: ciascun profilo è scritto esclusivamente dal proprio titolare. Ne consegue che due dispositivi non possono produrre versioni divergenti dello stesso file, e non è necessario un arbitro centralizzato.

Lo storico è l'unica risorsa a scrittura multipla. Prima di ogni scrittura il file viene **riletto e fuso** per identificativo di sessione: registrazioni simultanee da dispositivi diversi non comportano perdita di dati.

Il comando **⟳** nella barra superiore forza la rilettura della cartella.

---

## 3. Categorie

**In sintesi.** Ogni categoria dispone di una propria interfaccia, di una libreria online di riferimento e di una specifica unità di misura della durata. La logica applicativa è comune.

<table><thead><tr><th>Categoria</th><th>Interfaccia</th><th>Libreria</th><th>Unità</th><th>Chiave</th></tr></thead><tbody><tr><td>Film</td><td>Sala cinematografica</td><td>TMDB</td><td>minuti</td><td>richiesta</td></tr><tr><td>Serie TV</td><td>Salotto</td><td>TMDB</td><td>minuti per episodio</td><td>richiesta</td></tr><tr><td>Videogiochi</td><td>Postazione</td><td>RAWG</td><td>ore di completamento</td><td>richiesta</td></tr><tr><td>Libri</td><td>Biblioteca</td><td>Open Library</td><td>pagine</td><td>non richiesta</td></tr></tbody></table>
### Comportamenti specifici

### Serie TV: segnalibro
Una serie non si esaurisce in una sessione. Alla conferma viene richiesto il punto raggiunto — stagione, episodio iniziale e finale — e la serie **permane nell'elenco**: viene aggiornato unicamente il segnalibro. La rimozione è automatica al raggiungimento dell'ultimo episodio dell'ultima stagione pubblicata.

Le recensioni possono essere articolate **per stagione** anziché unitarie, tramite l'apposita opzione nell'editor.

### Videogiochi e libri: stato di avanzamento
Queste categorie non prevedono una numerazione degli episodi e adottano due stati: **in corso** (il titolo permane nell'elenco e continua a essere proposto) e **completato** (il titolo transita fra quelli già fruiti). Lo stato viene richiesto alla conferma della sessione.

**Differenza rilevante.** Per film e serie la stesura di una recensione equivale alla fruizione e sposta il titolo fra i già visti. Per videogiochi e libri non produce tale effetto, poiché la recensione può essere redatta durante la fruizione: solo lo stato «completato» determina lo spostamento.

### Libri: reperimento delle copertine
Open Library presenta una copertura incompleta delle copertine, particolarmente marcata sulle edizioni italiane. Sono previsti due meccanismi:

- in fase di ricerca le schede riferite alla stessa opera vengono **aggregate** — la libreria ne registra una per ristampa — conservando la più completa;
- all'apertura di un titolo privo di copertina, questa viene ricercata **nell'edizione in altra lingua della stessa opera**, identificata tramite Wikidata. Dalla medesima edizione viene recuperato, se assente, il **numero di pagine**, dato necessario al filtro sulla lunghezza.

Nei casi residui viene mostrato un segnaposto con il titolo. La condizione dipende dalla base dati di origine e non costituisce un malfunzionamento.

### Videogiochi: copertine verticali
RAWG fornisce per ogni gioco un'immagine orizzontale, che nelle caselle verticali (schede dell'elenco, Raccolta, editor della recensione, miniature) verrebbe ritagliata al centro. In queste caselle l'applicazione mostra invece la **copertina verticale**, ricercata in quest'ordine:

- la **copertina di Steam**, se il gioco è pubblicato su Steam (il numero del gioco su Steam è ricavato da Wikidata);
- la **confezione** riportata nella voce di Wikipedia del gioco, in inglese o in italiano.

La voce Wikidata del gioco è individuata tramite l'identificativo RAWG oppure, in sua assenza, tramite titolo e anno di uscita: in caso di ambiguità non viene utilizzata alcuna copertina, per non attribuire al gioco quella di un altro titolo. Se nessuna fonte fornisce la copertina, l'immagine orizzontale viene mostrata **per intero**, su uno sfondo ottenuto dalla stessa immagine sfocata; lo stesso trattamento si applica alle confezioni quasi quadrate (Nintendo DS, Switch). Lo schermo della Sala conserva l'immagine orizzontale.

La ricerca avviene alla prima comparsa di ciascun gioco, una richiesta alla volta, e il risultato è conservato **sul dispositivo**: nella cartella condivisa non viene scritto nulla. Un gioco privo di copertina viene ricercato nuovamente dopo tre settimane.

Lo stato della ricerca è visibile. Una copertina in ricerca **pulsa leggermente** e mostra una **clessidra** nell'angolo (le miniature più piccole pulsano soltanto); al termine la clessidra scompare. In fondo alla **Raccolta** dei Videogiochi una riga riporta, per il dispositivo in uso, quante copertine sono state **trovate**, quante **non esistono** e quante sono ancora **da cercare**, insieme a quelle in ricerca. Il comando **Cerca adesso** avvia la ricerca dei giochi non ancora comparsi a schermo; **Riprova le mancanti** ripete subito la ricerca di quelle segnate come inesistenti, senza attendere le tre settimane.

---

## 4. Elenco personale

**In sintesi.** L'inserimento di un titolo richiede la ricerca nella libreria di categoria e l'assegnazione di un **indice di preferenza da 1 a 5**. Tale valore è sufficiente affinché il titolo concorra alla classifica.

### Vincoli di compagnia
A ciascuna voce possono essere associati due vincoli relativi ai presenti:

- **Con chi** — elenco di profili la cui presenza contestuale attiva un bonus sul punteggio.
- **Non con** — elenco di profili la cui presenza **esclude** il titolo dalla classifica.

Lo stesso titolo può comparire negli elenchi di più profili: in Sala le voci vengono unificate e i titolari assumono la qualifica di **proponenti**.

### Filtri di visualizzazione
I filtri agiscono esclusivamente sulla visualizzazione e non modificano i dati. Sono disponibili: ricerca testuale sul titolo; ordinamento per data di inserimento, titolo, anno, preferenza o voto, con inversione del verso; soglia minima di preferenza; soglia minima di voto; intervallo di anni. Il comando «azzera» ripristina la configurazione predefinita.

Nella parte superiore è riportata la **distribuzione dei generi** dell'elenco in forma di barre percentuali.

### Titoli già fruiti
La sezione inferiore raccoglie le sessioni confermate e i titoli recensiti. Da essa un titolo può essere **reinserito nell'elenco** per una nuova fruizione.

I pannelli che riguardano un titolo — la scheda di modifica, le conferme di rimozione e di fruizione — riportano la **copertina** accanto al testo. In sua assenza il riquadro riporta il titolo.

La scheda di un titolo espone inoltre due comandi:

- **Visto** — registra la fruizione individuale senza passare dalla Sala. La sessione risulta con il solo titolare fra i partecipanti e **non incide sull'indice di soddisfazione degli altri profili**, non avendo impegnato una sessione collettiva.
- **Rimuovi dai già visti** — rimuove il solo titolare dalle sessioni relative a quel titolo. Le sessioni con altri partecipanti permangono nei rispettivi storici.

---

## 5. Sala

**In sintesi.** Si selezionano i profili presenti agendo sulle rispettive poltrone. L'applicazione espone il primo classificato sullo schermo principale e i successivi quattro nelle caselle laterali, selezionabili. Il comando **▶** registra la sessione.

### Comandi disponibili

- **Lista completa** — apre la classifica integrale, non limitata alle prime cinque posizioni. Qualsiasi titolo può essere selezionato.
- **Filtri della sessione** — durata massima, genere, regista. Hanno validità temporanea e non modificano gli elenchi dei profili.
- **Riga di stato** — riporta il numero di titoli in classifica, i presenti e il conteggio delle **esclusioni con relativa motivazione**. Costituisce il primo elemento da verificare in caso di risultato inatteso.
- **Scheda del titolo** — accessibile dallo schermo: trama, cast, disponibilità e dettaglio del punteggio.

### Registrazione della sessione
Il comando ▶ richiede informazioni differenti secondo la categoria: conferma semplice per i film; punto raggiunto per le serie, con aggiornamento del segnalibro; stato di avanzamento per videogiochi e libri.

In tutti i casi la sessione viene scritta nello storico condiviso e per i proponenti viene azzerato il conteggio dell'attesa.

---

## 6. Algoritmo di classifica

**In sintesi.** Il punteggio di un titolo è il prodotto di quattro fattori: indice di preferenza, coralità, indice di soddisfazione e bonus di compagnia.

Nessun valore intermedio viene memorizzato: la classifica è **ricalcolata a ogni esecuzione** a partire dallo storico.

### Fattori
<table><thead><tr><th>Fattore</th><th>Definizione</th></tr></thead><tbody><tr><td>Preferenza</td><td>**Media** degli indici di preferenza dei proponenti presenti. L'uso della media in luogo della somma impedisce che i titoli con molti proponenti prevalgano sistematicamente.</td></tr><tr><td>Coralità</td><td>**+10%** per ogni proponente oltre il primo, con massimale a **+30%**.</td></tr><tr><td>Soddisfazione</td><td>Moltiplicatore per profilo nell'intervallo **0,5–1,5**. Si incrementa a ogni sessione in cui il profilo risulta presente senza titoli propri selezionati e si decrementa in caso contrario. Il titolo assume il valore del proponente con indice più elevato. Realizza la rotazione senza necessità di gestione manuale.</td></tr><tr><td>Bonus compagnia</td><td>**+15%** quando i presenti coincidono con l'insieme indicato nel vincolo «con chi».</td></tr><tr><td>Bonus genere</td><td>Criterio di **spareggio**, applicato ai soli titoli entro il 2% dal punteggio massimo. Non concorre al calcolo.</td></tr></tbody></table>Le sessioni con il profilo assente non modificano l'indice di soddisfazione. Le fruizioni individuali registrate con il comando «Visto» non incidono sull'indice degli altri profili.

### Gestione delle saghe
Quando più titoli appartenenti alla stessa collezione risultano candidati, viene mantenuto **un solo elemento**: il primo per ordine di pubblicazione non ancora fruito dal gruppo. I capitoli successivi rientrano in classifica al completamento del precedente.

I parametri numerici sono modificabili in Impostazioni e risiedono in `config.json`: la modifica ha effetto su tutti i profili collegati alla stessa cartella.

---

## 7. Raccolta e recensioni

**In sintesi.** La sezione **Raccolta** riunisce i titoli **da recensire** e quelli **recensiti**. Ogni recensione è composta da un **voto** e, facoltativamente, da un testo articolato in **sezioni** rinominabili, riordinabili ed eliminabili: una recensione può consistere anche nel solo voto. Le recensioni sono in sola lettura per i profili diversi dall'autore.

### Composizione

- **Voto** — scala a mezze stelle; la frazione si ottiene selezionando la metà sinistra o destra della stella.
- **Con testo o solo voto** — nell'editor si sceglie fra **Con testo** e **Solo voto**, in tutte le categorie e anche sul telefono. Con «solo voto» la recensione consiste nel solo voto, che diventa obbligatorio; se è già stato scritto del testo, il passaggio al solo voto chiede conferma, perché il testo viene rimosso. Una recensione salvata senza testo si riapre in modalità «solo voto».
- **Salva e prossimo** — se restano altri titoli da recensire, salva la recensione e apre subito il successivo, nella stessa modalità: consente di assegnare in sequenza i voti a molti titoli.
- **Sezioni predefinite** — *Introduzione, Che ne penso, Momento preferito, Messaggio, A chi lo consiglio*. Le sezioni prive di contenuto non vengono salvate.
- **Riferimenti incrociati** — la sequenza `[[` apre l'elenco delle recensioni esistenti e inserisce un collegamento. Il meccanismo opera **anche fra categorie diverse**. In calce è riportato l'elenco delle recensioni che citano quella corrente.
- **Stato «in corso»** — mantiene la recensione in testa all'elenco fino al completamento.
- **Disponibilità** — piattaforme di streaming, supporti fisici e percorso locale, con rilevamento automatico da TMDB. Disponibile per film e serie.
- **Esportazione** — singola recensione o esportazione integrale in formato Markdown.

### La Raccolta
La sezione **Raccolta** ha tre parti: le prime due riguardano il titolare, la terza il gruppo.

- **Da recensire** — i titoli finiti o in corso (per film e serie, quelli visti in Sala) che non hanno ancora una recensione, dal più recente. Ogni scheda riporta lo stato e la data dell'ultima sessione, con due comandi: **Recensisci** apre l'editor, la **stella** apre direttamente il solo voto. **Vota in fila, solo stelle** apre il primo titolo in modalità «solo voto» e, con **Salva e prossimo**, passa ai successivi. Nei Videogiochi l'elenco si ordina anche per **completamento**, dal più alto. Alla prima apertura la Raccolta si posiziona qui, se c'è qualcosa da recensire;
- **Recensiti** — le recensioni scritte, con ricerca, ordinamento, esportazione e **Nuova recensione**. Nei Videogiochi l'ordinamento comprende **Completamento**: i giochi senza percentuale (nessun trofeo letto né indicato) restano in fondo in entrambi i versi.;
- **Persone** — il pulsante con i busti, in fondo alla barra a destra, apre l'elenco delle altre persone del gruppo (le proprie recensioni stanno già nelle prime due parti), con foto (o iniziale), nome e il numero di recensioni e di titoli da recensire. Selezionando una persona si apre la sua pagina, divisa in **Recensiti** (le sue recensioni, con ricerca, ordinamento e, nei Videogiochi, la bacheca dei trofei) e **Da recensire** (i titoli che ha visto, letto o giocato e non ha ancora recensito). Le pagine degli altri sono in sola lettura; **← Tutte le persone**, o di nuovo il pulsante con i busti, riporta all'elenco.

La **foto del profilo** si imposta in **Impostazioni → Il mio profilo**, con **Scegli una foto** (poi **Cambia foto**, e **Togli** per rimuoverla), sul PC e sul telefono. L'immagine viene ritagliata al centro in un quadrato di 192 pixel e salvata nel proprio profilo, quindi la vedono tutti nel gruppo; sul PC compare anche in alto, accanto al nome.

Nei Videogiochi i trofei sono in evidenza. Un gioco completato al 100% (o col platino) porta sulla copertina la **coppa del platino** con la scritta «PLATINO», e la coppa compare anche nell'elenco e fra i giocati; sotto ogni copertina sono riportate le coppe per grado. Sopra le recensioni la **bacheca dei trofei** riporta il numero di platini e il totale dei trofei d'oro, d'argento e di bronzo (gli obiettivi Steam che hanno preso il grado da PlayStation si sommano a questi; quelli senza grado sono contati a parte); il comando **solo i platini** mostra soltanto i giochi completati. Sul telefono la Raccolta ha le stesse tre parti, con i titoli da recensire e le persone in elenco.

### Percentuale di completamento (videogiochi)
La recensione di un videogioco include un indice di completamento, determinato secondo la disponibilità dei dati:

- per i giochi non collegati a un servizio, quando RAWG espone gli **obiettivi** del titolo, questi sono elencati e selezionabili singolarmente; la percentuale è calcolata sul rapporto fra selezionati e totale. Il comando **Platino** li seleziona integralmente;
- in assenza di obiettivi la percentuale è impostata manualmente su scala 0–100;
- per un gioco collegato a un servizio (Steam, PlayStation) che ne fornisce gli obiettivi, i trofei arrivano **soltanto dal servizio**: la selezione manuale non è disponibile e la recensione riporta, per ciascun servizio, i trofei conseguiti e la percentuale. PlayStation li distingue per grado (bronzo, argento, oro, platino), Steam li conta in tutto. Per un gioco presente su **entrambi i servizi**, ogni obiettivo Steam prende il grado del trofeo PlayStation con lo stesso nome (se più trofei hanno lo stesso nome, decide la descrizione); i nomi sono letti in italiano da entrambe le parti. Il platino corrisponde a tutti gli obiettivi Steam conseguiti. Gli obiettivi senza un trofeo corrispondente sono indicati a parte, senza coppa, come «+conseguiti/totale». Se meno della metà degli obiettivi trova un trofeo corrispondente (elenchi diversi), il gioco resta senza gradi. La percentuale non cambia: i gradi riguardano solo le coppe. Una percentuale impostata a mano in precedenza resta memorizzata e torna a valere se il servizio viene scollegato.

L'indice è rappresentato da un indicatore circolare a riempimento progressivo che, al 100%, si completa e mostra la coppa del platino. I trofei sono rappresentati da coppe: bronzo, argento e oro, e per il platino una coppa viola con la stella; gli obiettivi di Steam privi di grado usano la coppa d'oro, e quella del platino al 100%.

### Servizi di gioco
È possibile collegare il proprio profilo **Steam** e il proprio account **PlayStation** (nella **Raccolta** dei Videogiochi, comando **collegamenti e opzioni**). L'applicazione legge i giochi, le ore, la data dell'ultima sessione e gli obiettivi o trofei conseguiti, e li riporta accanto ai titoli dell'elenco, nella scheda del gioco («Chi ci ha giocato») e nella recensione. La lettura è **unidirezionale**: sui servizi non viene scritto nulla, e l'applicazione desktop accetta soltanto richieste di lettura verso gli indirizzi previsti.

- il profilo Steam deve avere i «Dettagli dei giochi» impostati su **Pubblico** ed è necessaria una chiave Steam, condivisa o personale;
- per PlayStation si accede a playstation.com, si apre la pagina di Sony indicata nel pannello e se ne copia il codice `npsso`. Il codice viene usato una sola volta per ottenere da Sony una chiave di sola lettura, conservata **cifrata sul PC** e mai nella cartella condivisa; da un altro PC il codice va inserito di nuovo. PlayStation fornisce le ore dei giochi PS4 e PS5 e il numero di trofei di ogni titolo, compresi PS3 e PS Vita, per i quali le ore non sono disponibili. Sony non offre un servizio pubblico: il collegamento usa quello dell'app PlayStation e può smettere di funzionare se Sony lo modifica;
- i dati letti risiedono nella libreria del profilo, `giochi/librerie/<nome>.json`, scritta soltanto dal titolare e visibile al gruppo; la lettura, da sola, non modifica elenco, stato, recensioni e sessioni: questi cambiano soltanto con le scelte fatte nel menu **Sistema i giochi letti**, descritto più avanti;
- ogni gioco del servizio viene associato a un titolo dell'applicazione in automatico, quando l'associazione è certa (identificativo RAWG tramite Wikidata, oppure titolo identico; per PlayStation vale soltanto il titolo). Il comando **La mia libreria** mostra i giochi letti come griglia di copertine e consente di correggere l'associazione, escludere un gioco o inserirlo nell'elenco;
- lo stesso titolo posseduto su più servizi conserva dati distinti: le ore si sommano, la percentuale mostrata è quella del servizio più avanzato;
- a ogni apertura dell'applicazione desktop i servizi collegati vengono **riletti automaticamente**: un avviso in basso a destra («Controllo Steam e PlayStation…») resta visibile per tutta la lettura e alla fine riporta quanti giochi sono cambiati. Ore e trofei dei giochi già collegati si aggiornano senza alcuna richiesta; se restano giochi da sistemare viene proposto subito il menu **Sistema i giochi letti**, descritto più avanti. Se un servizio non risponde, la lettura viene ripetuta all'apertura successiva; se occorre un intervento (codice PlayStation scaduto, profilo Steam privato) viene mostrato l'errore;
- in cima alla **Raccolta** dei Videogiochi una barra riporta l'ultima lettura di ciascun servizio e i comandi **Sistema i giochi letti** (col numero dei giochi in attesa), **Leggi ora**, **La mia libreria** e **collegamenti e opzioni**, che apre il collegamento dei servizi e le opzioni del menu;
- la lettura è disponibile per ora soltanto nella versione desktop installata.

#### Collegare Steam, passo per passo

1. **La chiave Steam** (una volta sola, se il gruppo non ne ha già una): aprire `steamcommunity.com/dev/apikey`, accedere col proprio account Steam, scrivere come dominio un nome qualsiasi (per esempio `movienaitor`), accettare le condizioni e copiare la chiave. Steam la rilascia solo agli account che hanno speso almeno 5 dollari nel negozio e può chiedere la conferma dall'app Steam sul telefono.
2. Incollare la chiave in Impostazioni → «Chiavi API» → **Chiave Steam** e salvare: vale per tutto il gruppo. In alternativa può essere inserita fra le chiavi personali del proprio profilo.
3. **La privacy del profilo**: su Steam, Profilo → Modifica profilo → Impostazioni privacy. Impostare «Il mio profilo» e «Dettagli dei giochi» su **Pubblico** e lasciare **non spuntata** la casella «Mantieni sempre privato il tempo di gioco totale», altrimenti le ore risultano a zero.
4. **L'indirizzo del profilo**: aprire il proprio profilo Steam e copiarne l'indirizzo, del tipo `steamcommunity.com/id/<nome>` oppure `steamcommunity.com/profiles/7656…`. Nel programma Steam si ottiene col tasto destro sulla pagina → «Copia indirizzo pagina».
5. In Movienaitor sul PC: Videogiochi → **Raccolta** → **collegamenti e opzioni** → **Steam**, incollare l'indirizzo e premere **Collega**. La prima lettura parte da sola e può richiedere qualche minuto se i giochi sono molti.
6. In seguito **Leggi da Steam** aggiorna ore e obiettivi; **La mia libreria** mostra i giochi letti e consente di correggere i collegamenti.

#### Collegare PlayStation, passo per passo

1. Sul PC, nel browser abituale, accedere a **playstation.com** col proprio account (pulsante «Accedi» in alto a destra). Dal pannello di Movienaitor il collegamento «playstation.com» apre la pagina nel browser predefinito.
2. Nello **stesso browser** aprire la pagina di Sony `ca.account.sony.com/api/v1/ssocookie` (collegamento «questa pagina di Sony» nel pannello). La pagina mostra una sola riga, del tipo `{"npsso":"…"}`.
3. Copiare il codice fra le virgolette: 64 lettere e cifre. È accettata anche la riga intera.
4. In Movienaitor sul PC: Videogiochi → **Raccolta** → **collegamenti e opzioni** → **PlayStation**, incollare il codice nel campo «codice npsso» e premere **Collega**. Compare «Collegata come» seguito dal proprio nome PlayStation, e la prima lettura parte da sola.
5. In seguito **Leggi da PlayStation** aggiorna ore e trofei; **La mia libreria** mostra i giochi letti.
6. Se compare l'errore `SERV-04` (dopo alcune settimane, o dopo l'uscita da playstation.com su tutti i dispositivi), ripetere i passi da 1 a 4. Lo stesso vale per collegare PlayStation da un secondo PC.

Il codice `npsso` equivale all'accesso al proprio account PlayStation: non va comunicato a nessuno né incollato altrove. Se è finito per errore in mani altrui, uscire da playstation.com lo rende inutilizzabile.

#### Sistemare i giochi letti

Quando una lettura porta **giochi nuovi**, cioè giochi che entrano per la prima volta nella storia del profilo, o restano giochi in attesa di una scelta, si apre il menu **Sistema i giochi letti**, che confronta i dati dei servizi con la storia (elenco, partite, recensioni) e propone che cosa registrare. Se l'applicazione è aperta in un'altra categoria compare un avviso con il comando per passare ai Videogiochi; i giochi nuovi non ancora mostrati vengono riproposti all'ingresso nei Videogiochi. Il menu si riapre in qualsiasi momento dalla barra in cima alla **Raccolta** o da **La mia libreria**. All'apertura dell'applicazione e dopo **Leggi ora** viene proposto ogni volta che ci sono giochi da sistemare; entrando nei Videogiochi, soltanto per i giochi nuovi non ancora mostrati.

Il menu si apre con il riepilogo dei giochi da sistemare per ciascun caso, poi presenta **una schermata per caso**. I giochi compaiono come griglia di copertine, con ore, trofei e data dell'ultima sessione; un clic sulla copertina seleziona il gioco. In ogni schermata l'azione si applica **a tutti** i giochi del caso o **ai selezionati**; **ignora i selezionati** esclude i giochi dalla domanda in modo permanente, mentre **Salta** passa alla schermata successiva e lascia i giochi in attesa per la volta seguente. Dove la registrazione è la scelta ovvia i giochi sono già tutti selezionati; negli altri casi la selezione parte vuota.

<table><thead><tr><th>Caso</th><th>Situazione</th><th>Azione</th></tr></thead><tbody><tr><td>Abbinamenti incerti</td><td>il titolo corrisponde a più giochi dell'applicazione</td><td>si sceglie il gioco giusto; «nessuno» lo tratta come gioco nuovo</td></tr><tr><td>In lista, e ci stai già giocando</td><td>il gioco è nell'elenco da giocare e il servizio riporta più di una semplice prova</td><td><strong>Registra</strong>: in corso (resta nell'elenco) o finito (passa fra i giocati)</td></tr><tr><td>Finiti sul servizio</td><td>tutti gli obiettivi o il platino, ma per l'applicazione il gioco è da giocare o in corso</td><td>registrato come finito <strong>in automatico</strong></td></tr><tr><td>Giocati, già nell'app ma non nella tua storia</td><td>il gioco è noto al gruppo, ma il titolare non l'ha mai registrato</td><td><strong>Registra</strong></td></tr><tr><td>Giocati, sconosciuti all'app</td><td>nessun profilo del gruppo ha il gioco</td><td><strong>Registra</strong>: il titolo viene cercato su RAWG e creato; «trova…» consente di sceglierlo a mano</td></tr><tr><td>Provati appena</td><td>meno di un'ora di gioco e nessun trofeo</td><td><strong>Registra</strong>, soltanto i giochi selezionati</td></tr><tr><td>Posseduti, mai giocati</td><td>nessuna ora e nessun trofeo</td><td><strong>Metti in lista</strong>, con indice di preferenza 3</td></tr><tr><td>Fermi da tempo</td><td>in corso per l'applicazione, ma senza sessioni da oltre sei mesi</td><td><strong>segna finito</strong> oppure <strong>togli dalla lista</strong></td></tr></tbody></table>

- la **data** della partita è quella dell'ultima sessione sul servizio (la più recente, se il gioco è su più servizi); in mancanza, la data del giorno;
- lo **stato** proposto è *finito* se il gioco ha tutti gli obiettivi o il platino, *in corso* se l'ultima sessione risale a meno di 30 giorni, altrimenti *finito*; il menu sotto ciascuna copertina consente di cambiarlo gioco per gioco;
- la partita risulta giocata dal solo titolare; un gioco registrato come finito esce dall'elenco da giocare;
- ogni gioco registrato entra fra i **da recensire** della Raccolta: ogni gioco deve avere la sua recensione, che può consistere anche nel solo voto (vedi «La Raccolta», più sopra);
- un gioco finito non viene più proposto dal menu, ma ore e trofei continuano ad aggiornarsi a ogni lettura e restano visibili sotto la copertina fra i giocati e nella scheda del gioco.

Un gioco presente nell'elenco o in corso che sul servizio raggiunge il 100% degli obiettivi o il platino viene registrato come **finito in automatico**, con la data dell'ultima sessione, e un avviso lo segnala; entra fra i da recensire come gli altri. I giochi in corso fermi da oltre sei mesi non aprono il menu da soli: restano nella loro schermata fino alla successiva apertura del menu.

Le opzioni **Non propormi mai i giochi provati appena** e **Non propormi mai i giochi posseduti e mai avviati**, in **collegamenti e opzioni** della Raccolta, escludono in modo permanente i due casi dal menu e dagli avvisi; i giochi restano nella libreria con ore e trofei. Le stesse opzioni si attivano col comando **non propormeli mai più** nelle rispettive schermate del menu e si disattivano togliendo la spunta.

Al termine del menu, **annulla quello che ho fatto ora** riporta partite, elenco, collegamenti e scelte allo stato precedente. In **La mia libreria**, **togli le partite registrate dai servizi** elimina tutte le partite registrate dal menu o in automatico (soltanto quelle del titolare giocate da solo) e ripropone il menu da capo; le recensioni restano.

---

## 8. Suggerimenti

**In sintesi.** La sezione elabora un profilo di gusto a partire dalle **recensioni** del titolare e propone titoli affini. È richiesto un minimo di **tre recensioni**.

### Criteri
Le recensioni concorrono al profilo con peso decrescente nel tempo e crescente rispetto al voto assegnato. Sono esclusi dai suggerimenti i titoli già presenti nell'elenco, già fruiti o già recensiti.

Il comando **«non mi interessa»** esclude permanentemente un titolo; l'elenco delle esclusioni è consultabile e reversibile da Impostazioni.

Il comando **＋**, sovrapposto alla copertina, inserisce il titolo nell'elenco con indice di preferenza 3 **senza aprire alcuna scheda**. La scheda del suggerimento, che riporta i motivi della proposta, espone a sua volta l'indice di preferenza e salva direttamente: in nessuno dei due percorsi la scheda del titolo viene riscaricata.

Ogni categoria utilizza la propria libreria come fonte. Per i libri, in assenza di una funzione di raccomandazione nativa, si impiega la ricerca per soggetto ordinata per valutazione.

---

## 9. Impostazioni

**In sintesi.** Il pannello Impostazioni raccoglie la configurazione: chiavi di accesso alle librerie, parametri della formula, gruppi di visualizzazione, modalità host e categorie di partecipazione.

### Profilo
Nome, **foto** (visibile al gruppo nelle Persone della Raccolta e, sul PC, in alto accanto al nome), colore identificativo (utilizzato per la poltrona in Sala) e password facoltativa. La password previene l'accesso accidentale a un profilo diverso dal proprio; **non costituisce una misura di sicurezza**, essendo memorizzata in chiaro nel file di profilo.

### Chiavi di accesso
Le chiavi abilitano l'interrogazione delle librerie online da cui provengono titoli, copertine e metadati. **In loro assenza la ricerca non è operativa** nelle categorie che le richiedono.

Le chiavi inserite in questa sezione sono **condivise** e valide per tutti i profili collegati alla stessa cartella. Ciascun profilo può in alternativa configurare **chiavi personali**, memorizzate nel proprio file e prevalenti su quelle condivise: la funzione consente di ripartire il carico ed evitare l'esaurimento della quota condivisa.

<table><thead><tr><th>Categoria</th><th>Libreria</th><th>Chiave</th></tr></thead><tbody><tr><td>Film, Serie TV</td><td>TMDB</td><td>Gratuita — themoviedb.org → Impostazioni → API</td></tr><tr><td>Videogiochi</td><td>RAWG</td><td>Gratuita, 20.000 richieste mensili — rawg.io/apidocs</td></tr><tr><td>Videogiochi (Steam)</td><td>Steam</td><td>Gratuita — steamcommunity.com/dev/apikey; serve solo per collegare i profili Steam</td></tr><tr><td>Videogiochi (PlayStation)</td><td>PlayStation Network</td><td>Non richiesta: si accede col codice npsso del proprio account</td></tr><tr><td>Libri</td><td>Open Library</td><td>Non richiesta</td></tr></tbody></table>

Se RAWG non risponde, la ricerca dei videogiochi ripiega su **Wikidata**, che non richiede chiave: i risultati sono preceduti da un avviso e il titolo scelto entra in lista come **provvisorio** (⏳). La scheda provvisoria riporta titolo, anno, sviluppatore, editore, generi e piattaforme; mancano voto, ore di gioco, negozi e obiettivi. Al primo contatto riuscito con RAWG la voce viene completata automaticamente, conservando desiderio, compagnia e stato; nello stesso passaggio si aggiornano lo storico delle partite e le recensioni del titolo. Una chiave mancante o rifiutata non attiva il ripiego: va corretta.

### Servizi di gioco
Steam e PlayStation si collegano e si leggono dalla **Raccolta** dei Videogiochi: il capitolo «Raccolta e recensioni» descrive collegamento, lettura e menu. In questa sezione resta soltanto la **Chiave Steam**, fra le chiavi di accesso.

### Parametri della formula
Coefficienti impiegati nel calcolo del punteggio: peso della coralità, entità del bonus di compagnia, passo di variazione dell'indice di soddisfazione. La definizione dei singoli fattori è riportata nel capitolo «Algoritmo di classifica». I valori risiedono in `config.json` e sono comuni a tutti i profili.

### Gruppi di visualizzazione
Un gruppo costituisce un **filtro sui profili** applicato all'intera applicazione. Se ne possono definire fino a cinque; sono memorizzati nel profilo del titolare e non visibili agli altri.

Il gruppo attivo è una preferenza **locale al dispositivo**: è quindi possibile mantenere configurazioni differenti su PC e telefono. Il titolare è sempre incluso.

### Modalità host
L'attivazione rende disponibile la sezione **Pronti alla visione**: elenco deduplicato dei titoli richiesti da almeno un profilo, con indicazione dei richiedenti. Per ciascun titolo è possibile registrare lo stato di reperimento e la collocazione — servizio di streaming, supporto fisico o percorso locale.

La modalità host abilita inoltre, nella sola cartella dello sviluppatore (si veda «Segnalazioni» più sotto), la sezione **Segnalazioni**.

### Segnalazioni
Il pulsante Segnala, presente in ogni schermata, apre uno stesso modulo — tipo, titolo, descrizione, gravità — con una destinazione diversa a seconda della cartella.

In cima al modulo il comando **Guida** apre questo manuale a schermo intero, senza uscire dall'applicazione: diversi comportamenti che sembrano anomalie sono previsti e documentati. È lo stesso file `Manuale.html`, incorporato nell'applicazione a ogni compilazione, quindi sempre allineato alla versione in uso.

Le due destinazioni:

- **Nella cartella dello sviluppatore** — quella in cui `config.json` dichiara `"sviluppo": true` — la segnalazione viene scritta su file. L'host la ritrova nella sezione **Segnalazioni**, ordinata per importanza, e la segna come fatta una volta risolta.
- **In ogni altra cartella** — il caso previsto per un gruppo diverso da quello dello sviluppatore, dove non esiste un destinatario locale — il modulo, allo stesso invio, **copia il testo negli appunti** e lascia aperto il riquadro delle destinazioni, evidenziato. Le destinazioni sono due, con link e QR generati internamente, senza risorse esterne:
    - **Instagram** — messaggio privato al profilo dello sviluppatore;
    - **Issues su GitHub** — la segnalazione resta pubblica e numerata, e può essere seguita fino alla chiusura. Richiede un account GitHub; si apre con «New issue».

  La scelta è di chi segnala: l'applicazione non apre più una destinazione d'ufficio.

Il flag `sviluppo` si attiva con **Ctrl+Alt e clic sul numero di versione**, in Impostazioni; sul telefono, con **cinque tocchi consecutivi** sul numero di versione. In entrambi i casi un tocco singolo non ha effetto e la voce non compare fra le opzioni visibili.

A flag attivo la voce **diventa visibile**, in Impostazioni, con il comando **Disattiva**: chi l'ha attivata può spegnerla senza ricordare la combinazione. Il flag risiede in `config.json` e vale per l'intera cartella condivisa, quindi anche per l'app mobile collegata alla stessa cartella.

### Categorie di partecipazione
Quattro selettori, uno per categoria, determinano a quali categorie il profilo partecipa. La disattivazione produce **due effetti simultanei**:

- la categoria non è più selezionabile dal profilo; con una sola categoria attiva il selettore viene nascosto;
- il profilo non compare in Sala nelle categorie disattivate e il suo elenco non concorre alla relativa classifica.

Deve rimanere attiva almeno una categoria.

### Bonus genere
Consente di marcare i generi preferiti e quelli da evitare. Il parametro **non modifica il punteggio**: interviene esclusivamente come criterio di spareggio fra titoli di punteggio equivalente.

---

## 10. Applicazione mobile

**In sintesi.** L'applicazione Android replica le funzioni della versione desktop: elenco, Sala, recensioni e suggerimenti. Al primo avvio è richiesta l'indicazione della **medesima cartella** sincronizzata sul dispositivo.

### Differenze rispetto alla versione desktop
Le due versioni espongono le **stesse funzioni**: chiavi di accesso, profilo, coefficienti della formula, modalità host con «Pronti alla visione» e gestione delle segnalazioni sono disponibili su entrambe. Sul telefono le due sezioni dell'host non stanno nella barra ma si aprono da Impostazioni.

In orientamento orizzontale, e su tablet, la Sala adotta una **disposizione a due colonne**: schermo a sinistra, partecipanti e riga di stato a destra.

Il collegamento ai servizi di gioco (Steam, PlayStation) è per ora disponibile soltanto nella versione desktop.

---

## 11. Risoluzione dei problemi

**In sintesi.** Le anomalie ricorrenti sono riconducibili a tre cause: **assenza di una chiave di accesso**, **sincronizzazione non ancora completata**, **indisponibilità del dato nella libreria di origine**. Quest'ultima non costituisce un malfunzionamento dell'applicazione.

### Codici dei guasti
Ogni guasto è identificato da una sigla, riportata nel messaggio fra parentesi quadre — per esempio `[AGG-02]`. Nella segnalazione il codice viene allegato automaticamente, se il guasto è avvenuto negli ultimi trenta minuti: non è necessario annotarlo.

Le validazioni («serve almeno un titolo») non hanno codice: non sono guasti.

<table><thead><tr><th>Codice</th><th>Significato</th><th>Rimedio</th></tr></thead><tbody>
<tr><td>`AGG-01`</td><td>Nessuna connessione a internet.</td><td>Riprovare in rete.</td></tr>
<tr><td>`AGG-02`</td><td>GitHub ha bloccato temporaneamente le richieste dalla rete in uso.</td><td>Attendere un'ora: il limite è per rete, non per utente.</td></tr>
<tr><td>`AGG-03`</td><td>GitHub ha risposto con un errore (il codice HTTP è riportato).</td><td>Di norma si risolve da sé; in caso contrario scaricare l'applicazione manualmente.</td></tr>
<tr><td>`AGG-04`</td><td>Risposta di GitHub illeggibile.</td><td>—</td></tr>
<tr><td>`AGG-05`</td><td>Nessuna versione pubblicata.</td><td>—</td></tr>
<tr><td>`AGG-06`</td><td>L'ultima versione non ha un file di installazione allegato.</td><td>—</td></tr>
<tr><td>`AGG-07`</td><td>Scaricamento dell'aggiornamento non riuscito.</td><td>Riprovare, oppure scaricare manualmente dalla pagina delle versioni.</td></tr>
<tr><td>`AGG-08`</td><td>Manca il consenso a installare applicazioni da questa fonte.</td><td>Concederlo nelle impostazioni che l'applicazione apre, quindi riprovare.</td></tr>
<tr><td>`RETE-01`</td><td>Manca la chiave della libreria (è indicata quale).</td><td>Inserirla in Impostazioni.</td></tr>
<tr><td>`RETE-02`</td><td>La libreria non ha risposto.</td><td>Verificare la connessione e riprovare. Per i videogiochi la ricerca ripiega prima su Wikidata: il codice compare solo se non risponde nemmeno quella.</td></tr>
<tr><td>`RETE-03`</td><td>La libreria ha rifiutato la chiave.</td><td>Ricontrollare la chiave: spazi iniziali o finali ne determinano il rifiuto.</td></tr>
<tr><td>`SERV-01`</td><td>Il profilo Steam non mostra i giochi.</td><td>Su Steam: Profilo → Modifica profilo → Privacy → «Dettagli dei giochi» su Pubblico.</td></tr>
<tr><td>`SERV-02`</td><td>Profilo Steam non trovato.</td><td>Incollare l'indirizzo del profilo come appare nel browser.</td></tr>
<tr><td>`SERV-03`</td><td>I servizi di gioco si leggono solo dall'applicazione installata.</td><td>Aprire Movienaitor installato sul PC, non la pagina nel browser.</td></tr>
<tr><td>`SERV-04`</td><td>Il codice PlayStation non è più valido.</td><td>Accedere a playstation.com, riaprire la pagina di Sony col codice npsso e incollarlo di nuovo nelle Impostazioni.</td></tr>
<tr><td>`SERV-05`</td><td>Il PC non può custodire la chiave PlayStation.</td><td>Serve il portachiavi di sistema: su Windows è sempre presente, su Linux va attivato (GNOME Keyring o KWallet).</td></tr>
<tr><td>`CART-01`</td><td>Scrittura nella cartella condivisa non riuscita.</td><td>Verificare che la cartella sia raggiungibile e che vi sia spazio.</td></tr>
<tr><td>`CART-02`</td><td>Lettura della cartella condivisa non riuscita.</td><td>Se la cartella è stata spostata, riselezionarla.</td></tr>
<tr><td>`CART-03`</td><td>Il permesso sulla cartella non è più valido.</td><td>Riselezionare la cartella dalla schermata iniziale: i dati non subiscono alterazioni.</td></tr>
<tr><td>`SIST-01`</td><td>Copia negli appunti non riuscita.</td><td>Selezionare e copiare il testo manualmente.</td></tr>
</tbody></table>

### Casistica

#### Messaggio «Manca la chiave TMDB» all'avvio

**Causa.** La ricerca di film e serie richiede una chiave TMDB. L'avviso è mostrato unicamente nelle categorie che la richiedono.

**Soluzione.** Da desktop: Impostazioni → Chiavi API → inserimento della chiave → Salva. La configurazione è valida per tutti i profili.

#### Messaggio «Ricerca non riuscita»

**Causa.** Assenza di connettività, chiave non valida, oppure indisponibilità temporanea del servizio.

**Soluzione.** Ripetere l'operazione. Se l'errore persiste, verificare la chiave: spazi iniziali o finali ne determinano il rifiuto.

#### Copertina di un libro assente

**Causa.** Il dato non è presente in Open Library. La condizione è frequente sulle edizioni italiane, registrate come schede distinte e meno complete rispetto a quelle in altre lingue.

**Soluzione.** Aprire la scheda del titolo: nell'elenco dei risultati la ricerca esterna non viene eseguita, per non moltiplicare le richieste a ogni carattere digitato, mentre all'apertura la copertina è recuperata dall'edizione in altra lingua. Nei casi residui il dato non è disponibile in alcuna fonte.

#### Copertina di un gioco orizzontale su sfondo sfocato

**Causa.** Alla prima comparsa del gioco la copertina verticale è ancora in ricerca, oppure non è disponibile né su Steam né su Wikipedia, oppure la voce Wikidata del gioco non è stata individuata con certezza.

**Soluzione.** Se la copertina mostra la clessidra, la ricerca è in corso: la copertina, appena trovata, sostituisce l'immagine orizzontale. Senza clessidra, la copertina non è stata trovata: la riga in fondo alla Raccolta dei Videogiochi la conta fra quelle che **non esistono**, e il comando **Riprova le mancanti** ripete la ricerca. Nei casi residui l'immagine rimane, intera, sullo sfondo sfocato. I giochi privi di immagine anche su RAWG mostrano il segnaposto con il titolo.

#### Titolo non più presente nei risultati di ricerca

**Causa.** Anomalia riscontrata e corretta nella versione 1.7.13: la ricerca scartava le schede con una sola edizione e priva di copertina, forma che caratterizza anche opere effettivamente esistenti.

**Soluzione.** Verificare di utilizzare almeno la versione 1.7.13. In caso di persistenza, includere nella ricerca il cognome dell'autore oltre al titolo.

#### Messaggio «Niente in cartellone»

**Causa.** Nessun titolo ha superato la selezione: elenchi vuoti nella categoria attiva, esclusione totale da parte dei filtri di sessione, oppure vincolo «non con» attivo.

**Soluzione.** Consultare la riga di stato sotto lo schermo, che riporta il numero di esclusioni e la relativa motivazione.

#### Profilo non visibile fra i partecipanti

**Causa.** Il profilo ha disattivato la categoria corrente, oppure è attivo un gruppo di visualizzazione che non lo include.

**Soluzione.** Verificare il gruppo attivo. In assenza di filtri, la condizione dipende dalla configurazione del profilo interessato.

#### Un titolo di una saga non compare in classifica

**Causa.** Comportamento previsto: di una collezione viene proposto un solo capitolo per volta, in ordine di pubblicazione.

**Soluzione.** Il capitolo successivo rientra automaticamente al completamento del precedente.

#### Modifiche non visibili agli altri profili

**Causa.** La scrittura è locale; la propagazione è demandata al servizio di sincronizzazione.

**Soluzione.** Attendere il completamento della sincronizzazione e utilizzare il comando ⟳ per forzare la rilettura. Verificare che la sincronizzazione non sia sospesa.

#### Avviso di sicurezza di Windows all'installazione

**Causa.** L'installatore non dispone di firma con certificato commerciale; SmartScreen segnala tutti gli eseguibili non firmati.

**Soluzione.** Selezionare «Ulteriori informazioni» → «Esegui comunque». L'avviso è mostrato solo al primo avvio.

#### Installazione dell'APK non completata

**Causa.** Alcune distribuzioni Android, in particolare MIUI, sottopongono a verifica online le applicazioni installate da fonti esterne agli store e ne bloccano l'installazione.

**Soluzione.** Attivare la modalità aereo, procedere con l'installazione e ripristinare la connettività. È inoltre necessaria l'autorizzazione all'installazione da fonti sconosciute per il gestore file utilizzato.

#### Cartella non più accessibile dal dispositivo mobile

**Causa.** Android revoca l'autorizzazione sulla cartella in caso di prolungato inutilizzo dell'applicazione o di spostamento della cartella stessa.

**Soluzione.** Ripetere la selezione della cartella dalla schermata iniziale. I dati non subiscono alterazioni, risiedendo su file.

---

## 12. Aggiornamenti

**In sintesi.** La versione desktop esegue l'**aggiornamento automatico** al riavvio. L'applicazione mobile controlla da sola l'ultima versione pubblicata e, se più recente di quella installata, propone l'installazione con un tocco.

### Numerazione
Lo schema è a tre cifre; le revisioni ordinarie incrementano l'ultima. Le due piattaforme condividono la numerazione ma non necessariamente la stessa revisione, potendo l'APK essere compilato successivamente.

È disponibile una **modalità dimostrativa**, accessibile dalla schermata iniziale, che avvia l'applicazione con dati fittizi e senza scritture su disco.

---

*Manuale riferito alla versione 1.7.32. Le specifiche di dettaglio — formule, formati dei file, motivazioni delle scelte progettuali — sono documentate in SPECIFICA.md all'interno del progetto.*