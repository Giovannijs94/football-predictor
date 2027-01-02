"""Read public price comparisons. Use only a recognised match, date, kickoff and market."""
from concurrent.futures import ThreadPoolExecutor
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path
from statistics import mean, median
from urllib.request import urlopen
import json, os, re

from team_news import ROME, norm, club_map

SITE='https://betscanner.it'
SLUGS={'Premier League':'premier-league-1','Serie A':'serie-a-2','Serie B':'serie-b-21',
       'La Liga':'la-liga-3','Ligue 1':'ligue-1-610722','Bundesliga':'bundesliga-1052928'}
ALIASES={'Olympique Marsiglia':'Marseille','Tolosa':'Toulouse','Angers SCO':'Angers',
         'Nizza':'Nice','Olympique Lione':'Lyon','Paris':'Paris FC','LOSC Lille':'Lille',
         'Strasburgo':'Strasbourg','Espanyol':'Espanol','FC Barcellona':'Barcelona',
         'Siviglia':'Sevilla','Racing Santander':'Santander','Celta Vigo':'Celta',
         'Deportivo La Coruna':'La Coruna','Bayern Monaco':'Bayern Munich','Colonia':'FC Koln',
         'Amburgo':'Hamburg','Lipsia':'RB Leipzig','Stoccarda':'Stuttgart'}
MARKETS={'1X2':{'1':'1','X':'X','2':'2'}, 'GG/NG':{'GG':'Goal','NG':'No Goal'},
         'DOPPIA CHANCE':{s:s for s in ['1X','12','X2']},'MULTIGOL':{'2-4':'Multigol 2–4'},
         'UNDER/OVER':{p+' '+n+'.5':p.title()+' '+n+',5' for p in ['UNDER','OVER'] for n in '123'}}

def price(value):
    try:v=float(value)
    except (ValueError,TypeError):return None
    return v if 1<v<100 else None

def football_price(row,column):
    # The exchange (BFE) is not a second bookmaker. Avg and Max are not individual operators.
    values=[v for prefix in ('B365','BFD','BV','BW','PP','SKB')
            if (v:=price(row.get(prefix+column)))]
    avg=price(row.get('Avg'+column))
    high=price(row.get('Max'+column))
    sample={}
    if len(values)>=2:
        sample=dict(mean=round(mean(values),3),median=median(values),n=len(values),
                    low=min(values),high=max(values))
        if not avg:avg=round(mean(values),2)
    if avg and high and high>avg:sample['marketMax']=high
    return avg,sample

def read(path,local):
    if os.getenv('LOCAL_CSV'):return (Path(os.environ['LOCAL_CSV'])/local).read_text()
    with urlopen(SITE+path,timeout=10) as res:return res.read().decode('utf-8')

def embedded(page,marker):
    text=page.replace(chr(92)+'"', '"')
    for match in re.finditer(re.escape(marker),text):
        try:yield json.JSONDecoder().raw_decode(text[match.start():])[0]
        except ValueError:continue

def quotes(markets,detail):
    for group in markets:
        table=MARKETS.get(group.get('name'))
        items=group.get('quotes')
        count=group.get('providersCount')
        if not table or not isinstance(items,list):continue
        if detail and (not isinstance(count,int) or count<2):continue
        for item in items:
            key=table.get(item.get('quoteName' if detail else 'name'))
            value=price(item.get('value'))
            if key and value:yield key,value,count if detail else None

def details(page,event,dt,slug):
    eid=event['eventId']
    marker='{"eventId":'+str(eid)+','
    found=False
    for head in embedded(page,marker):
        if (head.get('competitionHref')=='/calcio/competizioni/'+slug+'/incontri'
            and head.get('dateLabel')==dt.strftime('%d/%m/%y') and head.get('kickoffTime')==dt.strftime('%H:%M')
            and all(head.get(k,{}).get('name')==event[k]['name'] for k in ('homeTeam','awayTeam'))):
            found=True
            break
    if not found:return {}
    for block in embedded(page,'{"contentOnly":true,"sport":"football","eventId":'+str(eid)+','):
        if block.get('eventId')==eid:
            return {k:(q,n) for k,q,n in quotes(block.get('markets',[]),True)}
    return {}

def compare(data,now,record,problem,quick):
    dates=Counter()
    calendar={}
    for f in data.get('extra',[]):
        ident=(f['date'],f['league'],f['home'],f['away'])
        calendar[ident]=f['time']
        dates[f['date']]+=1
    stamp=int(now.timestamp()*1000)
    active={league for (day,league,_,_) in calendar if league in SLUGS and
            now.date().isoformat()<=day<=(now+timedelta(days=1)).date().isoformat()}
    # Keep the existing Premier League fallback even if fixtures.csv is unavailable.
    active.add('Premier League')
    jobs={}
    for league in sorted(active):
        if league not in data['leagues']:continue
        slug=SLUGS[league]
        try:page=read('/calcio/competizioni/'+slug+'/incontri',slug+'.html')
        except Exception as e:
            problem('Betscanner · '+league,e)
            continue
        teams=data['leagues'][league]['teams']
        names=club_map(teams)
        names.update({norm(k):v for k,v in ALIASES.items() if v in teams})
        for ev in embedded(page,'{"eventId":'):
            try:
                dt=datetime.fromisoformat(ev['startTimeIso'].replace('Z','+00:00')).astimezone(ROME)
                if dt<=now or dt>now+timedelta(days=4):continue
                home,away=(names[norm(ev[k]['name'])] for k in ('homeTeam','awayTeam'))
                path=ev['href']
                if not re.fullmatch('/calcio/eventi/'+str(int(ev['eventId']))+'-[a-z0-9-]+',path):continue
                day=dt.date().isoformat()
                key=(day,league,home,away)
                if home==away or (calendar.get(key)!=dt.strftime('%H:%M') and (league!='Premier League' or key in calendar)):continue
                jobs[key]=(ev,dt,slug,path)
            except (KeyError,ValueError,TypeError):continue

    def process(key):
        ev,dt,slug,path=jobs[key]
        day=key[0]
        book=data.get('prices',{}).get('|'.join(key),{})
        raw={k:q for k,q,_ in quotes(ev['markets'],False)}
        recent={}
        for k,q in raw.items():
            seq=book.get(k)
            if not seq:continue
            last=seq[-1]
            if (last.get('link')==SITE+path and last.get('price')==q and last.get('kick')==dt.strftime('%H:%M')
                and last.get('providers',0)>=2 and 0<=stamp-last.get('compared',0)<7200000):
                recent[k]=(q,last['providers'],last['compared'])
        eligible=dates[day]>=10 and (dt.date()-now.date()).days<=1
        # Re-read event pages only on large days. No individual offers or counts are inferred.
        needed=set(raw)-{'1','X','2','Over 2,5','Under 2,5'}
        error=None
        if eligible and needed-recent.keys() and (not quick or day==now.date().isoformat()):
            try:
                listed=details(read(path,'event-'+str(ev['eventId'])+'.html'),ev,dt,slug)
                if not listed:raise ValueError('Confronto non verificato')
                recent={k:(q,n,stamp) for k,(q,n) in listed.items()}
            except Exception as e:error=str(e)
        return raw,recent,error

    failures=0
    with ThreadPoolExecutor(max_workers=3) as pool:
        results={k:pool.submit(process,k) for k in jobs}
        for key,future in results.items():
            try:
                raw,confirmed,error=future.result()
                if error:failures+=1
                _,dt,_,path=jobs[key]
                for k in raw:
                    q,n,compared=confirmed.get(k,(raw[k],None,None))
                    meta={'providers':n,'compared':compared,'link':SITE+path} if n else {}
                    record(*key,k,q,'Betscanner',dt.strftime('%H:%M'),**meta)
            except Exception as e:
                failures+=1
                print('Betscanner',key,str(e)[:90])
    if failures:problem('Confronti bookmaker mancanti · '+str(failures),'')
    print('Confronti Betscanner',len(jobs),'errori',failures)
    if not os.getenv('LOCAL_CSV') and jobs:
        from extra_prices import collect_offers
        collect_offers(data,now,jobs,record,quick)
