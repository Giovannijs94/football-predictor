# Football Predictor

[Apri l’app](https://giovannijs94.github.io/football-predictor/)

Il calendario segue Europe/Rome. Seleziona un giorno, un campionato e un mercato per confrontare le probabilità. La stella salva la partita sul dispositivo per la data scelta.

## Dati

- [OpenFootball](https://github.com/openfootball/football.json), CC0, alimenta data/fixtures.json. Orari inglesi e portoghesi convertiti in ora italiana. Nessun servizio live garantito.
- [Football-Data](https://www.football-data.co.uk/) fornisce risultati, parziali e xG per le statistiche aggregate delle due serie italiane e dei massimi campionati inglese, francese, spagnolo, tedesco, olandese e portoghese. Il file fixtures.csv integra il calendario solo per le gare disponibili. ESPN integra i risultati e le date delle prossime gare, anche in Serie B. La copertura resta parziale.
- Il workflow Statistiche prepartita esegue scripts/scout.py cinque volte al giorno con le statistiche complete e ulteriori aggiornamenti di quote e formazioni durante il giorno. Conserva l’ultima serie valida per ogni campionato in caso di errori. Stagione 2026/27. Al cambio stagione aggiornare anche le corrispondenze tra i nomi delle squadre in assets/model.js.
- Gli studi manuali restano consultabili per la loro data originale.

## Metodo

Il modello combina gol e xG, forma delle ultime cinque gare e rendimento interno o esterno. Usa Poisson indipendenti e corregge le medie verso quelle del campionato. Il dettaglio di ogni gara spiega pesi e limiti. Nessuna previsione senza almeno sei gare stagionali e due nella sede pertinente, con ultimo risultato entro 35 giorni. Il multigol richiede sei parziali per parte. Le formazioni e le assenze intervengono nella scelta dei mercati senza alterare la percentuale statistica di base.

Le vecchie quote locali sono ignorate. Per le gare in programma usiamo AvgH, AvgD, AvgA e Avg sopra e sotto 2,5 di Football-Data. A parità di mercato la serie cambia solo dopo la scadenza del dato primario o al ritorno di Football-Data. Il confronto aggiuntivo Betscanner riguarda la Premier League e dipende dal formato della pagina pubblica.

## Sviluppo

Avviare con `python3 -m http.server 8000`. Per aggiornare gli aggregati usare `python3 scripts/scout.py`. I CSV originali non sono pubblicati nel repository. Nessuna chiave API richiesta.

## Schedine

[Apri le schedine](https://giovannijs94.github.io/football-predictor/#schedine). Quattro obiettivi (2, 3, 10 e 20), con tolleranza del 5%. La ricerca mantiene combinazioni di due–sei partite distinte, raggruppate per numero di eventi e logaritmo della quota. La selezione è approssimata. La probabilità congiunta è il prodotto delle stime statistiche sotto l’ipotesi di indipendenza.

Solo medie limita le schedine alle medie pubblicate da Football-Data. Tutte le fonti ammette anche il confronto Betscanner. Le schedine escludono proiezioni, dati consultati oltre 12 ore prima e movimenti contrari oltre 2,5 punti di probabilità implicita. Il prodotto dei prezzi è indicativo. Nessuna garanzia di copertura completa degli operatori. Test con node tests/tickets.cjs.

## Proiezioni di prezzo

Le medie storiche di chiusura di Football-Data alimentano due regressioni regolarizzate sui rapporti logaritmici 1/2 e Over/Under 2,5. Si usano solo partite concluse prima di oggi. I coefficienti per squadra tengono conto degli avversari e della sede della gara. Per le proiezioni li convertiamo in tassi di gol, quindi combiniamo le probabilità storiche (80%) con le stime sportive (20%) e applichiamo il margine mediano di campionato. I mercati derivati usano margini approssimati. 

Verifica retrospettiva su 263 gare dal 1 al 28 dicembre 2026 degli otto campionati. Ricostruendo i dati per giorno e confrontando 1.315 prezzi 1X2 e totali 2,5 con le medie di chiusura, errore percentuale assoluto medio 10,47% per le proiezioni e 20,45% per le quote eque. È un confronto su prezzi storici aggregati, senza valutazione del profitto.

## Verifiche prepartita

- Per oggi e domani, quando il calendario contiene partite, scripts/team_news.py consulta ESPN nei campionati supportati e le anteprime pubbliche di The Stats Zone per Premier League, Serie A, Bundesliga, La Liga e Ligue 1. La corrispondenza richiede competizione, data italiana e squadre riconosciute. Copertura parziale. Le distinte ESPN richiedono 11 titolari e prevalgono sulle probabili. Eventuali controlli editoriali aggiuntivi sono in data/lineup-checks.json.
- Le statistiche per gara includono xG, xGA, tiri, corner, disciplina, gol per tempo, ultime 5 e rendimento nella sede dell’incontro. I precedenti sono solo informativi. I cambi di portiere o difensori sono confrontati con la precedente formazione nota. I confronti per cognome nelle probabili possono essere imprecisi.
- Per stimare il movimento nelle ultime 24 ore si usano solo rilevazioni della stessa fonte ed esito. Quando tutti gli esiti complementari sono presenti contemporaneamente, le probabilità implicite vengono normalizzate. L’app segnala il ribasso quando il prezzo scende almeno del 2%, la probabilità implicita aumenta di almeno un punto e l’ultima lettura non è in aumento. La graduatoria tiene conto anche degli spostamenti più piccoli. Non ci sono dati sui volumi. La freschezza indica l’ultima consultazione, non l’istante di aggiornamento del bookmaker.
- Il modello sportivo conserva la propria probabilità. La graduatoria considera anche frequenze recenti, casa/trasferta e dati incompleti o discordanti. Esclusioni specifiche per gli Under si attivano con ritmi alti, mancanza di conferme, ribassi opposti o cambi difensivi rilevanti. Durante la verifica l’Under 2,5 resta disponibile nell’analisi ma escluso dalle proposte automatiche.
- Test con node tests/tickets.cjs e node tests/insights.cjs. Per controllare le notizie locali senza richieste esterne, usare la funzione update con un lettore di dati di test. Non è assicurata la tempestività degli aggiornamenti pianificati.

## Verifica delle fonti e degli esiti

[Esperti](https://giovannijs94.github.io/football-predictor/#esperti) · [Storico](https://giovannijs94.github.io/football-predictor/#storico)

* Il calendario unisce le gare di campionato per competizione, squadra di casa e ospite nella singola stagione 2026/27. Gli incontri spostati sostituiscono le date provvisorie. Un risultato finale prevale sulle gare in programma. Al cambio stagione separare anche lo storico e azzerare gli eventi della vecchia stagione.
* Nel file data/editorial.json sono presenti le correzioni verificate, la [20ª giornata di Serie B](https://www.tuttomercatoweb.com/serie-b/serie-2026-2027-programma-gare-12-20-giornata-2280494), gli esiti del 29 dicembre di [Premier League](https://www.premierleague.com/en/matches/goals/2026-27) e [Liga Portugal](https://www.ligaportugal.pt/competicao/618/liga-portugal-betclic/20262027/calendario), i pareri firmati e le medie editoriali di 2–4 quote per mercato da 1x2.expert del 30 dicembre, in ora italiana. Ogni confronto ha il proprio link. Le medie editoriali scadono dopo 12 ore e vengono usate solo quando più recenti. Solo medie continua a selezionare esclusivamente Football-Data.
* The Stats Zone viene consultato insieme alle probabili formazioni. Si importa il primo consiglio esplicito riconosciuto per incontro quando autore, data, squadre e orario coincidono con l’anteprima. Le altre firme sono curate manualmente. Le semplici previsioni sul risultato e i mercati non comparabili non entrano nella concordanza. Per il DNB il pareggio rimborsa la giocata. Il rendimento degli esperti misura soltanto le selezioni presenti nell’app.
* Il punteggio ordina le proposte con pesi sperimentali del 30% per il modello, 20% per frequenze nella sede e recenti, 15% per distinte e assenze, 15% per il mercato e i movimenti, 10% per pareri confrontabili e 10% per i giorni di riposo. I fattori mancanti vengono esclusi e il peso residuo viene normalizzato. Si applicano correzioni per scarti e criticità. Le singole includono un aggiustamento per il prezzo. I punti in campionato sono informativi. I pesi non sono calibrati su uno storico indipendente. La probabilità mostrata resta quella del modello di gol.
* Nei 30 minuti prima dell’inizio servono le due distinte. Gli esiti Goal sono sospesi se una squadra non ha segnato nelle ultime tre. Le schedine escludono stime oltre 10 punti dal mercato, oltre 3,5 punti sotto la probabilità lorda o con prevalenza di pareri contrari. Le prime due schedine disponibili sono disgiunte. In ogni serie di quattro obiettivi la stessa gara entra al massimo due volte e due schedine condividono al massimo metà delle partite della più corta. Un obiettivo può restare vuoto.
* scripts/record.cjs registra la prima selezione giornaliera valida senza filtri personali, prima del calcio d’inizio. Il salvataggio avviene nel flusso di aggiornamento di data/scout.json. Il 29 dicembre è una ricostruzione delle 19 italiane sul commit 0f0ff0c, il 30 dicembre è la prima rilevazione della nuova versione. Lo storico ricalcola gli esiti dai risultati definitivi per data e squadre. Una gara rinviata senza risultato per la data originale rimane in attesa di verifica. Il ROI è la somma dei profitti simulati divisa per il numero di proposte concluse con quota, a una unità per proposta. Le combinazioni usano prezzi indicativi.
* Per le verifiche locali occorrono Python 3.11 o successivo e Node.js 20 o successivo. Eseguire anche `node tests/review.cjs` e `python3 tests/feeds.py`. Il programma si affida a servizi gratuiti che possono ritardare, cambiare formato o essere temporaneamente indisponibili.
