"""Generate pre-match summaries only. Only aggregate statistics are published."""
import csv, io, json, os, math, subprocess
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.request import urlopen
from statistics import mean,median
import learning,time
from functools import lru_cache

rome=ZoneInfo('Europe/Rome')
now=datetime.now(rome)
today=now.date().isoformat()
codes=dict(zip('E0 I1 I2 D1 SP1 F1 P1 N1'.split(),['Premier League','Serie A','Serie B','Bundesliga','La Liga','Ligue 1','Primeira Liga','Eredivisie']))
def retry(read):
    for delay in [1,3,0]:
        try:return read()
        except (OSError,ValueError):
            if not delay:raise
            time.sleep(delay)
def fetch(file):
    raw=(Path(os.environ['LOCAL_CSV'])/file.split('/')[-1]).read_bytes() if os.getenv('LOCAL_CSV') else retry(lambda:urlopen('https://www.football-data.co.uk/'+file,timeout=15).read())
    return list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig',errors='replace'))))
def date(r):
    return datetime.strptime(r['Date'],'%d/%m/%Y').date().isoformat()
def stats(rows,team,side):
    games=[]
    for r in rows:
        h=r['HomeTeam']==team
        if not h and r['AwayTeam']!=team: continue
        a,b=('H','A') if h else ('A','H')
        gf,ga=int(r['FT'+a+'G']),int(r['FT'+b+'G'])
        first=int(r['HTHG'])+int(r['HTAG']) if r.get('HTHG') and r.get('HTAG') else None
        metrics={'shots':a+'S','concededShots':b+'S','sot':a+'ST','allowed':b+'ST','corners':a+'C',
                 'againstCorners':b+'C','fouls':a+'F','yellow':a+'Y','red':a+'R'}
        detail={k:float(r[col]) if r.get(col,'').isdigit() else None for k,col in metrics.items()}
        games.append(dict(**detail,opponent=r['AwayTeam' if h else 'HomeTeam'],home=h,
            second=gf+ga-first if first is not None else None,day=date(r),venue=h==side,gf=gf,ga=ga,
            x=float(r[a+'xG']) if r.get(a+'xG') else gf,
            y=float(r[b+'xG']) if r.get(b+'xG') else ga,
            hasX=bool(r.get(a+'xG') and r.get(b+'xG')),first=first))
    if len(games)<6:return
    loc=[g for g in games if g['venue']]
    halves=[g for g in games if g['first']!=None]
    def avg(k,group=games):return mean(g[k] for g in group)
    def rate(k,x):
        def mix(group):return .6*avg(k,group)+.4*avg(x,group)
        return .4*mix(games)+.3*mix(games[-5:])+.3*mix(loc or games)
    def hits(g):
        x,y=(g['gf'],g['ga']) if side else (g['ga'],g['gf'])
        return {'1':x>y,'X':x==y,'2':x<y,'1X':x>=y,'X2':x<=y,'12':x!=y,'Goal':min(x,y)>0,'No Goal':min(x,y)==0,'Over 1,5':x+y>=2,'Over 2,5':x+y>=3,'Under 2,5':x+y<=2,'Under 3,5':x+y<=3,'Multigol 2–4':2<=x+y<=4}
    counts={k:sum(hits(g)[k] for g in loc) for k in hits(games[0])}
    def breakdown(group):
        if not group:return {}
        def values(field):
            seq=[g[field] for g in group if g.get(field) is not None]
            return mean(seq) if len(seq)==len(group) else None
        return dict(n=len(group),gf=values('gf'),ga=values('ga'),
                    xg=values('x') if all(g['hasX'] for g in group) else None,
                    xga=values('y') if all(g['hasX'] for g in group) else None,
                    clean=sum(g['ga']==0 for g in group),blank=sum(g['gf']==0 for g in group),
                    goals1=values('first'),goals2=values('second'),
                    **{k:values(k) for k in metrics},
                    over25=sum(g['gf']+g['ga']>=3 for g in group),
                    over35=sum(g['gf']+g['ga']>=4 for g in group),
                    btts=sum(min(g['gf'],g['ga'])>0 for g in group))
    last5=games[-5:]
    recent={k:sum(hits(g)[k] for g in last5) for k in counts}
    common=dict(season=breakdown(games),recent=breakdown(last5),ten=breakdown(games[-10:]),
                results=[[g['day'],g['opponent'],g['home'],g['gf'],g['ga']] for g in games[-10:]])
    return dict(common=common,split=breakdown(loc),recentHits=recent,counts=counts,n=len(games),last=games[-1]['day'],form=''.join('V' if g['gf']>g['ga'] else 'P' if g['gf']<g['ga'] else 'N' for g in games[-5:]),
        scored=avg('gf'),against=avg('ga'),xg=avg('x') if all(g['hasX'] for g in games) else None,
        venue=len(loc),vg=avg('gf',loc) if loc else None,va=avg('ga',loc) if loc else None,
        attack=rate('gf','x'),defense=rate('ga','y'),halves=len(halves),
        combo=sum(1<=g['first']<=4 and 1<=g['gf']+g['ga']-g['first']<=4 for g in halves),
        first=sum(g['first'] for g in halves),total=sum(g['gf']+g['ga'] for g in halves))
def market_profile(rows):
    """Fit opponent-adjusted ratings from completed matches. Export aggregates only."""
    from statistics import median
    pairs=[]
    for r in rows:
        try:
            odds=[float(r['AvgC'+k]) for k in ('H','D','A','>2.5','<2.5')]
        except (ValueError,TypeError,KeyError):
            continue
        if not all(1<x<500 for x in odds):continue
        h,d,a,o,u=[1/x for x in odds]
        if not (1<h+d+a<1.3 and 1<o+u<1.3):continue
        pairs.append((r['HomeTeam'],r['AwayTeam'],math.log(h/a),math.log(o/u),h+d+a,o+u))
    if len(pairs)<30:return None
    base=[mean(g[k] for g in pairs) for k in (2,3)]
    result={}
    for col,sign in [(2,-1),(3,1)]:
        # Ridge regression by coordinate descent. Difference for 1X2, sum for totals.
        games={}
        for g in pairs:
            a,b=g[:2]
            y=g[col]-base[col-2]
            games.setdefault(a,[]).append((b,y))
            games.setdefault(b,[]).append((a,sign*y))
        rating=dict.fromkeys(games,0)
        for _ in range(24):
            for team,group in games.items():
                rating[team]=sum(y-sign*rating[other] for other,y in group)/(len(group)+1.5)
        for team,value in rating.items():
            result.setdefault(team,[len(games[team])]).append(value)
    return dict(n=len(pairs),base=base,teams=result,
                margin=[median(g[k] for g in pairs) for k in (4,5)])

def summary(rows):
    base=[mean(int(r[k]) for r in rows) for k in ('FTHG','FTAG')]
    teams={t:[stats(rows,t,h) for h in (True,False)] for t in sorted(set(r['HomeTeam'] for r in rows)|set(r['AwayTeam'] for r in rows))}
    details={}
    for team,(home,away) in teams.items():
        if home and away:
            details[team]=home.pop('common')
            away.pop('common')
    # Points on the field only, without administrative deductions or tie-breaks.
    points=dict.fromkeys(teams,0)
    for r in rows:
        h,a=int(r['FTHG']),int(r['FTAG'])
        points[r['HomeTeam']]+=3 if h>a else int(h==a)
        points[r['AwayTeam']]+=3 if a>h else int(h==a)
    return dict(base=base,teams=teams,points=points,details=details,through=date(rows[-1]),profile=market_profile(rows))
out=Path('data/scout.json')
data=json.loads(out.read_text()) if out.exists() else {'leagues':{},'extra':[]}
import re
prices={k:v for k,v in data.get('prices',{}).items() if k[:10]>=today}
data['prices']=prices
errors=[]
def problem(name,e):
    print(name,str(e)[:120])
    errors.append(name)
def record(day,league,home,away,market,value,source,kick=None,**meta):
    try:q=float(value)
    except (ValueError,TypeError):return
    if not 1<q<100:return
    key='|'.join((day,league,home,away))
    seq=prices.setdefault(key,{}).setdefault(market,[])
    if seq and seq[-1]['source']!=source:
        if source=='Betscanner' and now.timestamp()*1000-seq[-1]['time']<43200000:return
        seq.clear()
    stamp=int(now.timestamp()*1000)
    if seq and seq[-1]['time']==stamp:return
    seq.append(dict(price=q,time=stamp,source=source,kick=kick,**meta))
    del seq[:-48]

def comparison():
    url='https://betscanner.it/calcio/competizioni/premier-league-1/incontri?q=101166%7C1X2%7C1'
    html=(Path(os.environ['LOCAL_CSV'])/'premier.html').read_text() if os.getenv('LOCAL_CSV') else retry(lambda:urlopen(url,timeout=12).read().decode())
    names={"Hull City":"Hull","Leeds United":"Leeds","Tottenham Hotspur":"Tottenham","Brighton & Hove Albion":"Brighton","Manchester City":"Man City","Manchester United":"Man United","Nottingham Forest":"Nott'm Forest","AFC Bournemouth":"Bournemouth","Newcastle United":"Newcastle","Coventry City":"Coventry","Ipswich Town":"Ipswich"}
    html=html.replace(chr(92)+'"', '"')
    for match in re.finditer('{"eventId":',html):
        try:
            event=json.JSONDecoder().raw_decode(html[match.start():])[0]
            dt=datetime.fromisoformat(event['startTimeIso'].replace('Z','+00:00')).astimezone(rome)
            if dt<=now or dt>now+timedelta(days=4):continue
            teams=[names.get(t,t) for t in (event['homeTeam']['name'],event['awayTeam']['name'])]
            if not all(t in data['leagues']['Premier League']['teams'] for t in teams):continue
            for group in event['markets']:
                if group['name'] not in ['1X2','GG/NG','DOPPIA CHANCE','MULTIGOL','UNDER/OVER']:continue
                for item in group['quotes']:
                    k=item['name']
                    if group['name']=='MULTIGOL' and k!='2-4':continue
                    k={'GG':'Goal','NG':'No Goal','2-4':'Multigol 2–4'}.get(k,k.title().replace('.',','))
                    if k in ['1','X','2','1X','X2','12','Goal','No Goal','Multigol 2–4','Over 1,5','Over 2,5','Under 2,5','Under 3,5','Over 3,5','Under 1,5']:
                        record(dt.date().isoformat(),'Premier League',*teams,k,item['value'],'Betscanner',dt.strftime('%H:%M'))
        except (KeyError,ValueError,TypeError):continue

quick=os.getenv("QUICK_REFRESH")=="1" and bool(data["leagues"])
if not data.get('learning') or data['learning']['month']!=today[:8]+'01':quick=False
train=not quick and (not data.get('learning') or data['learning']['month']!=today[:8]+'01')
inputs={}
success=0
for code,league in ([] if quick else codes.items()):
    try:
        rows=sorted([r for r in fetch('mmz4281/2627/'+code+'.csv') if r.get('FTHG','').isdigit() and r['FTAG'].isdigit() and date(r)<today],key=date)
        s=summary(rows)
        if s['through']>=data['leagues'].get(league,{}).get('through',''):
            inputs[league]=rows
            s['checked']=now.isoformat(timespec='minutes')
            data['leagues'][league]=s
            success+=1
            for r in rows:
                home,away=r['HomeTeam'],r['AwayTeam']
                ident='|'.join([league,home,away])
                event=dict(league=league,date=date(r),home=home,away=away,goals=[int(r['FTHG']),int(r['FTAG'])])
                if r.get('HTHG','').isdigit() and r.get('HTAG','').isdigit():
                    event['ht']=[int(r['HTHG']),int(r['HTAG'])]
                if r.get('HxG') and r.get('AxG'):event['xg']=[float(r['HxG']),float(r['AxG'])]
                if r.get('HR','').isdigit() and r.get('AR','').isdigit():event['red']=[int(r['HR']),int(r['AR'])]
                data.setdefault('events',{})[ident]=event
        else:problem('Statistiche '+league,'Serie arretrata')
    except Exception as e: problem('Statistiche '+league,e)
if train and len(inputs)==len(codes):
    analysis=learning.evaluate({l:learning.replay(v) for l,v in inputs.items()},today)
    data['learning']=analysis
    data.setdefault('experiments',{})[analysis['month']]=analysis
for league,rows in inputs.items():
    info=data['leagues'][league]
    experiment=data.get('learning',{})
    idx=experiment.get('leagues',{}).get(league,{}).get('index',0)
    weights=learning.GRID[idx]
    for team,sides in info['teams'].items():
        history=[learning.pair(r)[int(r['AwayTeam']==team)] for r in rows if team in (r['HomeTeam'],r['AwayTeam'])]
        for side,t in enumerate(sides):
            if t:
                t['baseline']=[t['attack'],t['defense']]
                t['attack'],t['defense']=learning.rates(history,side,weights)
    info['weightIndex']=idx
    info['shrink']=weights[-1]

if not success and not quick and not data['leagues']:raise RuntimeError('No data available')
try:
    extra=[]
    for r in fetch('fixtures.csv'):
        if r.get('Div') in codes and date(r)>=today:
            dt=datetime.strptime(r['Date']+' '+r['Time'],'%d/%m/%Y %H:%M').replace(tzinfo=ZoneInfo('Europe/London')).astimezone(rome)
            if dt<=now:continue
            for market,col in zip(['1','X','2','Over 2,5','Under 2,5'],['H','D','A','>2.5','<2.5']):
                # Prefer the wider published average. Otherwise average distinct available providers.
                price=r.get('Avg'+col)
                values=[]
                for prefix in ('B365','BFD','BV','BW','PP','SKB'):
                    try:q=float(r.get(prefix+col) or 0)
                    except ValueError:continue
                    if 1<q<100:values.append(q)
                sample={}
                if len(values)>=2:
                    sample=dict(mean=round(mean(values),3),median=median(values),n=len(values),low=min(values),high=max(values))
                    if not price:price=round(mean(values),2)
                record(dt.date().isoformat(),codes[r['Div']],r['HomeTeam'],r['AwayTeam'],market,price,'Football-Data',dt.strftime('%H:%M'),**sample)
            extra.append(dict(date=dt.date().isoformat(),time=dt.strftime('%H:%M'),league=codes[r['Div']],home=r['HomeTeam'],away=r['AwayTeam']))
    if extra:data['extra']=extra
    else:problem('Football-Data · nessuna quota futura','')
    for f in extra:
        ident='|'.join([f['league'],f['home'],f['away']])
        if 'goals' not in data.setdefault('events',{}).get(ident,{}) and not data['events'].get(ident,{}).get('closed'):
            data['events'][ident]=f
except Exception as e:problem('Football-Data · calendario e quote',e)
try:comparison()
except Exception as e:problem('Betscanner',e)
data['issues']=errors
if not os.getenv('LOCAL_CSV'):
    try:
        from league_feed import collect
        from team_news import get
        shared=lru_cache(maxsize=256)(get)
        collect(data,now,quick,shared)
    except Exception as e: problem('ESPN · calendario',e)
    try:
        from team_news import update
        update(data,now,shared)
    except Exception as e:problem('Formazioni',e)
def compact(v):
    if isinstance(v,dict):return {k:compact(x) for k,x in v.items()}
    if isinstance(v,list):return list(map(compact,v))
    return round(v,4) if isinstance(v,float) else v
data['checked']=now.isoformat(timespec='seconds')
if success==len(codes):data['lastStats']=data['checked']
if any(h and h[-1]['time']==int(now.timestamp()*1000) for book in prices.values() for h in book.values()):
    data['lastPrices']=data['checked']
else:errors.append('Nessuna nuova quota acquisita')
data['issues']=list(dict.fromkeys(errors))
if data.get('lastPrices')==data['checked'] and (success==len(codes) or quick) and not data['issues']:
    data['lastSuccess']=data['checked']
data['learning']=json.loads(json.dumps(data.get('learning',{})),parse_float=lambda x:round(float(x),7))
data['extra']=[g for g in data['extra'] if g['date']>=today]
# The same JavaScript runs on the site and freezes the first daily publication.
snapshot=subprocess.run(['node','scripts/record.cjs'],input=json.dumps({**compact(data),**{k:data[k] for k in ('archive','revisions') if k in data}}),text=True,capture_output=True,timeout=45)
if snapshot.returncode:raise RuntimeError(snapshot.stderr[:1200])
data.update(json.loads(snapshot.stdout))
payload=compact(data)
for name in ['learning','experiments','archive','issues','bulletin','revisions']:
    if name in data:payload[name]=data[name]
tmp=out.with_suffix('.tmp')
tmp.write_text(json.dumps(payload,separators=(',',':'))+'\n')
tmp.replace(out)
