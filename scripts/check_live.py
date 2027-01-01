"""Check the real site after deployment. An empty day is allowed."""
from datetime import datetime
import json,time
from pathlib import Path
from urllib.request import urlopen
base='https://giovannijs94.github.io/football-predictor/'
expected=json.loads(Path('data/scout.json').read_text())
def fetch(path):
    with urlopen(base+path+'?check='+str(time.time_ns()),timeout=18) as response:
        return response.read().decode()
def verify():
    live=json.loads(fetch('data/scout.json'))
    if datetime.fromisoformat(live['checked'])<datetime.fromisoformat(expected['checked']):
        raise ValueError('Bollettino precedente ancora online')
    if 'assets/performance.js' not in fetch('index.html'):raise ValueError('Pagina precedente')
    if not json.loads(fetch('data/fixtures.json'))['fixtures']:raise ValueError('Calendario assente')
    if not json.loads(fetch('data/replays.json')):raise ValueError('Storico assente')
    if not live['audit']['at'] or len(live['bulletin'])!=4:raise ValueError('Controlli incompleti')
    for day,b in live['bulletin'].items():
        for goal,legs in b['slips'].items():
            if len({l['id'] for l in legs})!=len(legs) or not 2<=len(legs)<=6:raise ValueError('Gare duplicate')
            product=1
            for leg in legs:
                if leg['id'][:10]!=day or not leg['time'] or not 1<leg['q']<100:raise ValueError('Dati incoerenti')
                if not 0<=datetime.fromisoformat(b['at'].replace('Z','+00:00')).timestamp()-leg['seen']/1000<=43200:
                    raise ValueError('Quota scaduta alla pubblicazione')
                product*=leg['q']
            if abs(product/int(goal)-1)>.050001:raise ValueError('Quota fuori soglia')
        print(day,b['games'],list(b['slips']))
    print('Online',live['checked'],live['issues'])
if __name__=='__main__':
    for attempt in range(10):
        try:
            verify()
            break
        except Exception as e:
            if attempt==9:raise
            print('Attesa Pages',e,flush=True)
            time.sleep(20)
