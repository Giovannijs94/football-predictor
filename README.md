# Football Predictor

Web app responsive per calendario calcistico, analisi statistica e valutazione dei mercati di Sisal Matchpoint.

## Calendario gratuito senza registrazione

Il calendario usa i file JSON pubblici del progetto OpenFootball (football.json), senza account, token, chiavi API o pagamenti.

Competizioni attualmente collegate per la stagione 2026/27:
- Serie A italiana
- Premier League inglese
- Bundesliga tedesca
- La Liga spagnola
- Ligue 1 francese
- Eredivisie olandese
- Primeira Liga portoghese

Il workflow GitHub Actions scarica i file pubblici e aggiorna data/fixtures.json cinque volte al giorno. Il sito legge il file pubblicato tramite GitHub Pages.

### Limiti importanti della fonte

- OpenFootball è un progetto comunitario, non un servizio con SLA.
- I file JSON della stagione più recente vengono rigenerati quotidianamente dai dati Football.TXT, ma gli archivi Football.TXT upstream non hanno un aggiornamento automatico giornaliero garantito.
- Gli orari possono mancare; in quel caso il sito mostra "Orario da definire" e non inventa un orario.
- La copertura dipende dai file effettivamente presenti nella stagione. In questa versione non sono inclusi file per Champions League, Europa League o altre coppe.
- I risultati e gli orari non sono un feed live garantito.

Fonte: https://github.com/openfootball/football.json
Licenza dichiarata dal progetto: CC0 / pubblico dominio.

## Stato delle altre funzioni

- Quote Sisal non ancora collegate: non mostriamo quote di altri operatori come se fossero Sisal.
- Statistiche avanzate, xG, indisponibili e formazioni non sono ancora integrate.
- I pronostici non saranno pubblicati se i dati sono insufficienti.
- L'app non piazza scommesse e non garantisce vincite.

## Aggiornamento

GitHub Actions → workflow "Aggiorna calendario calcio" → Run workflow.
Non servono segreti GitHub né registrazioni a servizi esterni.
