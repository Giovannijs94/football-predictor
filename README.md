# Football Predictor

Web app responsive per calendario calcistico, analisi statistica e valutazione dei mercati di Sisal Matchpoint.

## Stato attuale

Questa è la prima base frontend (HTML/CSS/JavaScript), con navigazione responsive, selettore di data e viste predisposte per:

- Calendario giornaliero
- Pronostici con probabilità stimate e valore atteso
- Analisi di forma, xG, tiri, corner, indisponibili e contesto
- Quote Sisal e variazioni nel tempo
- Storico completo dei pronostici e misurazione del ROI

**I dati non sono ancora collegati.** La UI non contiene partite, quote o pronostici fittizi presentati come reali.

## Avvio locale

Aprire `index.html` in un browser. Per GitHub Pages è possibile pubblicare la root del branch `main`.

## Prossime attività

1. Verificare e scegliere fonti autorizzate per calendario e statistiche.
2. Verificare il canale di acquisizione delle quote Sisal e le relative condizioni d'uso.
3. Progettare backend, database e aggiornamenti pianificati (Europe/Rome).
4. Implementare modello probabilistico, calibrazione e backtest.
5. Aggiungere storico immutabile delle selezioni e quote al momento della pubblicazione.

## Nota

Le probabilità sono stime, non garanzie. L'app non piazza scommesse e non garantisce vincite.

 
## Collegamento dati — esclusivamente gratuito

Il calendario è predisposto per API-Football sul piano Free: 100 richieste/giorno, limite di 10 richieste/minuto e nessuna carta di credito richiesta per il piano gratuito. Il workflow interroga 7 date (oggi e i 6 giorni successivi) 5 volte al giorno, inclusi due controlli ravvicinati per coprire il cambio dell'ora legale/solare italiana: circa 35 richieste/giorno se tutte le esecuzioni partono regolarmente. Restano circa 72 richieste giornaliere per successive verifiche mirate. Il contatore e i limiti vanno comunque controllati nella dashboard del provider.

### Attivazione manuale della chiave gratuita

1. Crea un account API-Football e seleziona esclusivamente il piano **Free / $0**: non scegliere Pro, Ultra, Mega, trial o checkout.
2. Copia la chiave API dalla dashboard.
3. Nel repository GitHub apri **Settings → Secrets and variables → Actions → New repository secret**.
4. Nome: `APISPORTS_KEY`. Valore: la chiave copiata.
5. Apri **Actions → Aggiorna calendario calcio → Run workflow** per il primo aggiornamento. Poi il workflow si avvierà automaticamente ogni 6 ore.

La chiave non viene salvata nel codice, nei file pubblici o nel browser. Senza il secret il workflow termina senza fare richieste.

### Limiti e trasparenza

- Questa prima integrazione aggiorna il calendario e i risultati. Statistiche dettagliate, infortuni, formazioni e quote richiedono chiamate mirate aggiuntive, che verranno implementate con un budget giornaliero e senza superare il piano gratuito.
- Le quote Sisal non sono ancora collegate: non mostriamo quote di altri operatori come se fossero Sisal. Il provider indipendente Odds-API.io al momento non accetta nuove iscrizioni gratuite; quindi la sezione resta disattivata finché non troviamo un canale gratuito e consentito.
- Non vengono piazzate scommesse. Le stime non garantiscono risultati.
