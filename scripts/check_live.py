"""Verify the publication contract locally and again on Pages, including honest abstentions."""
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
import json,time,sys
from pathlib import Path
from urllib.request import urlopen

BASE='https://giovannijs94.github.io/football-predictor/'
ZONE=ZoneInfo('Europe/Rome')
GOALS={'2','3','10','20','40'}

def fetch(path):
    with urlopen(BASE+path+'?check='+str(time.time_ns()),timeout=18) as response:
        return response.read().decode()

def require(condition,message):
    if not condition:raise ValueError(message)

def validate(live):
    require(set(live['audit']['targets'])==GOALS and live['audit']['at'],'Diagnostica incompleta')
    start=datetime.fromisoformat(live['audit']['at'].replace('Z','+00:00')).astimezone(ZONE)
    today=start.date().isoformat()
    days={(start.date()+timedelta(days=n)).isoformat() for n in range(4)}
    require(set(live['bulletin'])==days,'Giornate mancanti')
    for day,b in live['bulletin'].items():
        require(b['at']==live['audit']['at'] and b['version']=='2.2.0','Versione bollettino')
        require(set(b['status'])==GOALS and set(b['slips'])=={t for t,s in b['status'].items() if s=='ready'},'Stato obiettivi')
        info=b['forty']
        require(info['reason']==b['status']['40'] and info['reason'] in ('few','high','range','ready'),'Stato Quota 40')
        require(0<=info['eligible']<=info['priced']<=info['screened']==b['count']<=b['games'],'Conteggio gare idonee')
        require((info['reason']=='few')==(info['eligible']<10),'Soglia di dieci partite')
        for goal,legs in b['slips'].items():
            require(len({l['id'] for l in legs})==len(legs),'Gare duplicate')
            require(10<=len(legs)<=info['eligible'] if goal=='40' else 2<=len(legs)<=6,'Numero di eventi')
            product=1
            for leg in legs:
                game,league,home,away=leg['id'].split('|')
                kickoff=datetime.fromisoformat(game+'T'+leg['time']).replace(tzinfo=ZONE)
                require(game==day and kickoff>start and home!=away,'Partita fuori giornata o iniziata')
                event=live['events'].get('|'.join((league,home,away)))
                if event:
                    require(event['date']==day and not event.get('closed') and not event.get('goals')
                            and event.get('time') in (None,leg['time']),'Calendario non coerente')
                require(1.15<=leg['q']<=2.15 and .5<=leg['p']<=1,'Prezzo o probabilità fuori soglia')
                require(0<=start.timestamp()-leg['seen']/1000<43200,'Quota scaduta alla generazione')
                market=(leg.get('feature') or {}).get('priceKey',leg['market'])
                current=live['prices'][leg['id']][market][-1]
                if leg.get('feature'):
                    require(current.get('direct') and current.get('providers',0)>=2 and current['kick']==leg['time'] and
                            current['price']==leg['q'] and current['time']==leg['seen'],'Mercato esteso privo di prezzo diretto')
                if goal=='40':
                    require((current['time'],current['kick'],current['price'],current['source'])==
                            (leg['seen'],leg['time'],leg['q'],leg['source']),'Quota non riscontrabile')
                    proof=leg['study']['proof']
                    require(0<=start.timestamp()-proof['compared']/1000<43200,'Confronto scaduto')
                    if proof.get('n',0)>=2:
                        require(leg['source']=='Football-Data' and proof['n']==current['n'] and
                                all(current[k]==proof[k] for k in ('mean','median','low','high')),'Campione bookmaker')
                    else:
                        require(proof.get('providers',0)>=2 and proof['providers']==current['providers'] and
                                proof['link']==current['link'] and proof['compared']==current['compared'],'Copertura bookmaker')
                        if leg['source']=='Football-Data':
                            require(proof['other']==current['other'] and abs(leg['q']/proof['other']-1)<=.1,'Confronto discordante')
                    require(0<=start.timestamp()-leg['study']['statsAt']/1000<86400,'Statistiche scadute')
                    require((kickoff-start).total_seconds()>1800 or leg['xi'],'Distinte necessarie')
                product*=leg['q']
            require(abs(product/int(goal)-1)<=.050001,'Quota fuori soglia')
            if day==today:
                stored=live['archive'][day]['slips'].get(goal)
                require(stored,'Prima pubblicazione mancante')
                if goal=='40':
                    require(len(stored)>=10 and all(l.get('study') for l in stored),'Analisi in archivio incompleta')
        print(day,b['games'],b['status'],flush=True)

def verify(expected):
    live=json.loads(fetch('data/scout.json'))
    require(datetime.fromisoformat(live['checked'])>=datetime.fromisoformat(expected['checked']),'Bollettino precedente ancora online')
    index=fetch('index.html')
    require('assets/live.js' in index and 'assets/markets.js' in index and 'v2.2.0' in index,'Interfaccia live assente')
    require('assets/forty.js' in index and 'function fortyHeader' in fetch('assets/forty.js'),'Interfaccia da aggiornare')
    require(json.loads(fetch('data/fixtures.json'))['fixtures'],'Calendario assente')
    require(json.loads(fetch('data/replays.json')),'Storico assente')
    validate(live)
    print('Online',live['checked'],live['issues'])

if __name__=='__main__':
    expected=json.loads(Path('data/scout.json').read_text())
    validate(expected)
    if '--local' not in sys.argv:
        for attempt in range(10):
            try:
                verify(expected)
                break
            except Exception as e:
                if attempt==9:raise
                print('Attesa Pages',e,flush=True)
                time.sleep(20)
