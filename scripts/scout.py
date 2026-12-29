"""Generate pre-match summaries only. Only aggregate statistics are published."""
import csv, io, json, os, math
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.request import urlopen
from statistics import mean

rome=ZoneInfo('Europe/Rome')
now=datetime.now(rome)
today=now.date().isoformat()
codes=dict(zip('E0 I1 I2 D1 SP1 F1 P1 N1'.split(),['Premier League','Serie A','Serie B','Bundesliga','La Liga','Ligue 1','Primeira Liga','Eredivisie']))
def fetch(file):
    raw=Path(file.split('/')[-1]).read_bytes() if os.getenv('LOCAL_CSV') else urlopen('https://www.football-data.co.uk/'+file,timeout=25).read()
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
        games.append(dict(day=date(r),venue=h==side,gf=gf,ga=ga,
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
    return dict(n=len(games),last=games[-1]['day'],form=''.join('V' if g['gf']>g['ga'] else 'P' if g['gf']<g['ga'] else 'N' for g in games[-5:]),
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
    return dict(base=base,teams=teams,through=date(rows[-1]),profile=market_profile(rows))
out=Path('data/scout.json')
data=json.loads(out.read_text()) if out.exists() else {'leagues':{},'extra':[]}
success=0
for code,league in codes.items():
    try:
        rows=sorted([r for r in fetch('mmz4281/2627/'+code+'.csv') if r.get('FTHG','').isdigit() and r['FTAG'].isdigit() and date(r)<today],key=date)
        s=summary(rows)
        if s['through']>=data['leagues'].get(league,{}).get('through',''):
            data['leagues'][league]=s
            success+=1
    except Exception as e: print(league,e)
if not success: raise RuntimeError('No valid updates')
try:
    extra=[]
    for r in fetch('fixtures.csv'):
        if r.get('Div') in codes and date(r)>=today:
            dt=datetime.strptime(r['Date']+' '+r['Time'],'%d/%m/%Y %H:%M').replace(tzinfo=ZoneInfo('Europe/London')).astimezone(rome)
            extra.append(dict(date=dt.date().isoformat(),time=dt.strftime('%H:%M'),league=codes[r['Div']],home=r['HomeTeam'],away=r['AwayTeam']))
    if extra:data['extra']=extra
except Exception as e:print(e)
def compact(v):
    if isinstance(v,dict):return {k:compact(x) for k,x in v.items()}
    if isinstance(v,list):return list(map(compact,v))
    return round(v,4) if isinstance(v,float) else v
out.write_text(json.dumps(compact(data),separators=(',',':'))+'\n')
