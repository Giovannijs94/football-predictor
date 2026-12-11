# Football Predictor

Web app responsive per calendario calcistico, analisi statistica e valutazione dei mercati di Sisal Matchpoint.

## Stato attuale

Questa è la prima base frontend (HTML/CSS/JavaScript), con navigazione responsive, selettore di data e viste predisposte per:

- Calendario giornaliero
- Pronostici con probabilità stimate e valore atteso
- Analisi di forma, xG, tiri, corner, indisponibili e contesto
- Quote Sisal e variazioni nel tempo
- Storico completo dei pronostici e misurazione del ROI

**I dati non sono ancora sufficienti per pubblicare pronostici affidabili.** Non mostriamo quote o pronostici fittizi presentati come reali.

## Calendario gratuito

Il calendario usa TheSportsDB v1 con la chiave pubblica condivisa `123`: non serve registrazione, non serve creare una chiave personale e non è richiesto alcun pagamento.

- Endpoint: `eventsday.php`, filtrato per Soccer.
- Il workflow GitHub Actions interroga oggi e i 6 giorni successivi, 5 volte al giorno.
- I dati vengono salvati in `data/fixtures.json` e pubblicati tramite GitHub Pages.
- Non è necessario configurare `APISPORTS_KEY`.

**Limite importante:** la documentazione pubblica di TheSportsDB indica un limite gratuito di 3 risultati per chiamata a calendario giornaliero. Quindi questa integrazione è un test funzionante della fonte, ma non garantisce il calendario completo di tutte le partite. Verificheremo la copertura prima di considerarla definitiva.

Documentazione: https://www.thesportsdb.com/documentation

## Prossime attività

1. Verificare qualità e copertura del calendario TheSportsDB.
2. Se il limite di eventi è insufficiente, affiancare una seconda fonte gratuita per completare il calendario.
3. Verificare un canale autorizzato per le quote esclusivamente Sisal.
4. Integrare statistiche, xG, indisponibili e formazioni solo da fonti verificabili.
5. Implementare modello probabilistico, calibrazione, backtest e storico immutabile delle selezioni.

## Trasparenza

- Quote Sisal non ancora collegate: non mostriamo quote di altri operatori come se fossero Sisal.
- Statistiche, indisponibili e formazioni non sono ancora integrate.
- I pronostici non saranno pubblicati se i dati sono insufficienti.
- L'app non piazza scommesse e non garantisce vincite.
