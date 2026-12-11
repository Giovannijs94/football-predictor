# Football Predictor

Web app responsive per calendario calcistico, analisi statistica e valutazione dei mercati di Sisal Matchpoint.

## Stato attuale

Questa è la prima base frontend (HTML/CSS/JavaScript), con navigazione responsive, selettore di data e viste predisposte per calendario, pronostici, analisi, quote Sisal e storico.

**I dati non sono ancora sufficienti per pubblicare pronostici affidabili.** Non mostriamo quote o pronostici fittizi presentati come reali.

## Calendario gratuito

Il calendario è stato predisposto per football-data.org, piano Free da €0:

- 12 competizioni: Champions League, Premier League, Championship, Bundesliga, Serie A, La Liga, Ligue 1, Eredivisie, Primeira Liga, Serie A brasiliana, Mondiali ed Europei.
- Calendario, risultati e classifiche; punteggi e calendari possono essere ritardati rispetto al live.
- Limite: 10 richieste al minuto.
- Il workflow interroga in una sola richiesta le 12 competizioni per oggi e i 6 giorni successivi.
- I dati vengono salvati in data/fixtures.json e pubblicati tramite GitHub Pages.

### Configurazione richiesta

Serve un account gratuito su https://www.football-data.org/client/register. Dopo la registrazione, copiare il token API e aggiungerlo su GitHub:

Repository → Settings → Secrets and variables → Actions → New repository secret

Nome esatto del secret: FOOTBALL_DATA_TOKEN

Il token viene usato solo da GitHub Actions e non viene inserito nel codice pubblico del sito. Non attivare prove o piani a pagamento: per questa integrazione basta il piano Free.

## Limiti noti

- Il piano gratuito copre le 12 competizioni elencate sopra, non tutti i campionati del mondo.
- Non include quote Sisal, statistiche avanzate, xG, indisponibili e formazioni complete.
- Le quote Sisal non sono ancora collegate: non mostriamo quote di altri operatori come se fossero Sisal.
- I pronostici non saranno pubblicati se i dati sono insufficienti.

## Prossime attività

1. Testare la risposta reale dell'API gratuita e verificare quante partite restituisce.
2. Verificare un canale autorizzato per le quote esclusivamente Sisal.
3. Integrare statistiche e formazioni solo da fonti verificabili.
4. Implementare modello probabilistico, calibrazione, backtest e storico delle selezioni.

L'app non piazza scommesse e non garantisce vincite.
