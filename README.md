# Football Predictor

[Apri l’app](https://giovannijs94.github.io/football-predictor/)

Il calendario segue Europe/Rome. Seleziona un giorno, un campionato e un mercato per confrontare le probabilità. La stella salva la partita sul dispositivo per la data scelta.

## Dati

- [OpenFootball](https://github.com/openfootball/football.json), CC0, alimenta data/fixtures.json. Orari inglesi e portoghesi convertiti in ora italiana. Nessun servizio live garantito.
- [Football-Data](https://www.football-data.co.uk/) fornisce risultati, parziali e xG per le statistiche aggregate delle due serie italiane e dei massimi campionati inglese, francese, spagnolo, tedesco, olandese e portoghese. Il file fixtures.csv integra il calendario solo per le gare disponibili. Copertura parziale della Serie B.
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
- Per stimare il movimento nelle ultime 24 ore si usano solo rilevazioni della stessa fonte ed esito. Quando tutti gli esiti complementari sono presenti contemporaneamente, le probabilità implicite vengono normalizzate. Un ribasso di almeno il 2% con almeno un punto implicito di crescita e ultima lettura non in aumento aggiunge 0,025 al punteggio (0,01 senza normalizzazione). Non ci sono dati sui volumi. La freschezza indica l’ultima consultazione, non l’istante di aggiornamento del bookmaker.
- Il modello sportivo conserva la propria probabilità. La graduatoria considera anche frequenze recenti, casa/trasferta e dati incompleti o discordanti. Esclusioni specifiche per gli Under si attivano con ritmi alti, mancanza di conferme, ribassi opposti o cambi difensivi rilevanti. Durante la verifica l’Under 2,5 resta disponibile nell’analisi ma escluso dalle proposte automatiche.
- Test con node tests/tickets.cjs e node tests/insights.cjs. Per controllare le notizie locali senza richieste esterne, usare la funzione update con un lettore di dati di test. Non è assicurata la tempestività degli aggiornamenti pianificati.
