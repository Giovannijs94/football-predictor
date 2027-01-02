"""Public pre-match team sheets. Require matching league, both clubs and local date."""
import subprocess
import html
import json
import re
import unicodedata
from datetime import datetime, timedelta
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor

ROME=ZoneInfo('Europe/Rome')
SITE='https://www.thestatszone.com/'
ESPN='https://site.api.espn.com/apis/site/v2/sports/soccer/'
SOURCES={
 'Premier League':('eng.1','english-premier-league'),
 'Serie A':('ita.1','italian-serie-a'), 'Serie B':('ita.2',None),
 'La Liga':('esp.1','spanish-primera'), 'Bundesliga':('ger.1','german-bundesliga'),
 'Ligue 1':('fra.1','french-ligue-1'), 'Eredivisie':('ned.1',None),
 'Primeira Liga':('por.1',None)}
def norm(name):
    return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',name.lower()))

SYNONYMS={
 'Roma':['AS Roma'],'Espanol':['Espanyol','RCD Espanyol'],'Verona':['Hellas Verona'],'Vicenza':['L.R. Vicenza'],'Sudtirol':['FC Südtirol'],
 'Virtus Entella':['Entella'],'Sp Lisbon':['Sporting CP','Sporting Lisbon'],'Sp Braga':['Braga','SC Braga'],
 'Alverca':['FC Alverca'],'Estoril':['Estoril Praia'],'Famalicao':['FC Famalicao'],
 'Hull':['Hull City'],'Leeds':['Leeds United'],'Man City':['Manchester City'],
 'Tottenham':['Spurs','Tottenham Hotspur'],'Brighton':['Brighton & Hove Albion','Brighton Hove Albion'],
 'Man United':['Man Utd','Manchester United'],"Nott'm Forest":['Nottingham Forest','Forest'],
 'Coventry':['Coventry City'],'Ipswich':['Ipswich Town'],'Newcastle':['Newcastle United'],
 'Bournemouth':['AFC Bournemouth'],'Inter':['Inter Milan','Internazionale'],'Milan':['AC Milan'],
 'Ath Madrid':['Atletico Madrid','Atletico'],'Ath Bilbao':['Athletic Bilbao','Athletic Club'],
 'Sociedad':['Real Sociedad'],'Vallecano':['Rayo Vallecano'],'Betis':['Real Betis'],
 'Dortmund':['Borussia Dortmund'],'Bayern Munich':['Bayern','Bayern Munchen'],
 'Leverkusen':['Bayer Leverkusen'],'Ein Frankfurt':['Eintracht Frankfurt','Frankfurt'],
 "M'gladbach":['Borussia Monchengladbach','Gladbach'],'Paris SG':['PSG','Paris Saint Germain']}
def club_map(teams):
    return {norm(n):t for t in teams for n in [t,*SYNONYMS.get(t,[])]}

def get(url):
    if url.startswith(SITE):
        return subprocess.check_output(['curl','-fsSL','--max-time','15',url],timeout=18).decode('utf-8',errors='replace')
    with urlopen(url,timeout=10) as r:
        return r.read().decode('utf-8',errors='replace')

def as_time(iso):
    return datetime.fromisoformat(iso.replace('Z','+00:00')).astimezone(ROME)

def parse_preview(page):
    kick=re.search(r'Kick-off date/time.{0,150}?datetime="([^"]+)"',page,re.S|re.I)
    if not kick:return
    blocks=re.split(r'<h2[^>]*>[^<]{1,60} team news\s*</h2>',page,flags=re.I)
    if len(blocks)!=3:return
    sides=[]
    for block in blocks[1:]:
        block=block.split('<h2')[0]
        paragraphs=[html.unescape(re.sub('<[^>]+>','',s)).strip() for s in re.findall(r'<p[^>]*>(.*?)</p>',block,re.S)]
        info={}
        for p in paragraphs:
            match=re.match(r'Predicted XI\s*\(([0-9-]+)\)\s*:\s*(.+)',p,re.I)
            if match:
                players=[s.strip() for s in re.split('[;,]',match[2]) if s.strip()]
                if len(players)==11:info.update(shape=match[1],xi=players)
            for label,k in [('Unavailable','out'),('Questionable','doubt')]:
                if p.lower().startswith(label.lower()+':'):
                    names=p.split(':',1)[1].strip()
                    info[k]=[x.strip() for x in names.split(',') if norm(x) not in ('','none','na','tbc','unknown')]
        sides.append(info)
    if all(s.get('xi') or s.get('out') for s in sides):
        return as_time(kick[1]),sides

def lineup(row):
    players=[p for p in row.get('roster',[]) if p.get('starter') is True]
    if len(players)!=11:return
    return dict(shape=row.get('formation',''),xi=[p['athlete']['displayName'] for p in players],
                ids=[p['athlete']['id'] for p in players],
                roles=[p.get('position',{}).get('abbreviation','') for p in players])

def leaders(summary,team):
    out={}
    for entry in summary.get('leaders',[]):
        if entry['team']['id']!=team:continue
        for group in entry.get('leaders',[]):
            field={'goalsLeaders':'goals','assistsLeaders':'assists'}.get(group.get('name'))
            if not field:continue
            for line in group['leaders'][:3]:
                p=line['athlete']
                m=re.search(r'(?:Goals|Assists):\s*(\d+)',line.get('displayValue',''))
                if not m:continue
                item=out.setdefault(p['id'],dict(name=p['displayName'],surname=p.get('lastName',''),id=p['id']))
                item[field]=int(m[1])
                line=re.fullmatch(r'M: (\d+), G: (\d+): A: (\d+)',line.get('shortDisplayValue',''))
                if line:item.update(matches=int(line[1]),goals=int(line[2]),assists=int(line[3]))
    return list(out.values())

def espn_game(code,event_id,clubs,day,current,now,fetch,players=False):
    base=ESPN+code+'/summary?event='
    obj=json.loads(fetch(base+event_id))
    event=obj['header']['competitions'][0]
    if as_time(event['date']).date().isoformat()!=day or event['status']['type']['state']!='pre':return
    sides=[]
    for index,side in enumerate(('home','away')):
        row=next(r for r in obj['rosters'] if r['homeAway']==side)
        team=row['team']['id']
        if team!=clubs[index]:return
        info=dict(leaders=leaders(obj,team))
        xi=lineup(row)
        if xi:info['confirmed']=xi
        if players:
            from score_feed import recent_players
            old=(current.get('teams') or [{},{}])[index]
            info['sample']=recent_players(obj,team,day,code,old,fetch)
        for recent in obj.get('lastFiveGames',[]):
            if recent['team']['id']!=team:continue
            games=[g for g in recent.get('events',[]) if as_time(g['gameDate'])<now]
            if not games:continue
            last=max(games,key=lambda x:x['gameDate'])
            old=(current.get('teams') or [{},{}])[index].get('previous',{})
            if old.get('game')==last['id']:
                info['previous']=old
                continue
            try:
                prior=json.loads(fetch(base+last['id']))
                item=next(r for r in prior['rosters'] if r['team']['id']==team)
                prev=lineup(item)
                if prev:info['previous']=dict(prev,game=last['id'],day=as_time(last['gameDate']).date().isoformat())
            except Exception as e: print('Ultimo XI',team,str(e)[:90])
        sides.append(info)
    h2h=[]
    for group in obj.get('seasonseries',[]):
        if group.get('type')!='head-to-head':continue
        for match in group.get('events',[])[:5]:
            if match.get('status')!='post' or match['date'][:10]>=day:continue
            rivals=sorted(match['competitors'],key=lambda t:t['homeAway']!='home')
            if sorted(t['team']['id'] for t in rivals)!=sorted(clubs):continue
            h2h.append([match['date'][:10],rivals[0]['team']['abbreviation'],rivals[0]['score'],rivals[1]['score'],rivals[1]['team']['abbreviation']])
    return dict(teams=sides,h2h=h2h,link='https://www.espn.com/soccer/match/_/gameId/'+event_id,checked=now.isoformat(timespec='minutes'))

def update(data,now,fetch=get):
    today=now.date().isoformat()
    end=(now+timedelta(days=1)).date().isoformat()
    news=data['news']={k:v for k,v in data.get('news',{}).items() if today<=k[:10]<=end}
    fixtures=json.loads(Path('data/fixtures.json').read_text())['fixtures']+data.get('extra',[])+list(data.get('events',{}).values())
    schedule={(x['date'][:10],x['league']) for x in fixtures if today<=x['date'][:10]<=end and x.get('goals_home') is None}
    def work(pair):
        day,league=pair
        code,slug=SOURCES[league]
        names=club_map(data['leagues'][league]['teams'])
        try:
            events=json.loads(fetch(ESPN+code+'/scoreboard?dates='+day.replace('-','')))['events']
        except Exception as e:
            data.setdefault('issues',[]).append('Distinte · '+league);print('Calendario ESPN',league,str(e)[:90]);events=[]
        for ev in events:
            try:
                kick=as_time(ev['date'])
                if kick<=now or kick.date().isoformat()!=day:continue
                teams=[next(t['team'] for t in ev['competitions'][0]['competitors'] if t['homeAway']==s) for s in ('home','away')]
                clubs=[names.get(norm(t.get('shortDisplayName',''))) or names.get(norm(t['displayName'])) for t in teams]
                if not all(clubs):continue
                key='|'.join([day,league,*clubs])
                info=news.setdefault(key,{})
                last=info.get('espn',{})
                players=day==today and any(k.startswith(('Marcatore · ','Gol o assist · ')) for k in data.get('prices',{}).get(key,{}))
                full=not players or all('sample' in t for t in last.get('teams',[{}]))
                if full and last.get('checked') and kick-now>timedelta(minutes=100) and now-as_time(last['checked'])<timedelta(hours=6):continue
                res=espn_game(code,ev['id'],[t['id'] for t in teams],day,last,now,fetch,players)
                if res:
                    if last.get('teams'):
                        for a,b in zip(last['teams'],res['teams']):
                            if a.get('confirmed') and not b.get('confirmed'):b['confirmed']=a['confirmed']
                            if a.get('sample') and not b.get('sample'):b['sample']=a['sample']
                            if a.get('leaders') and not b.get('leaders'):b['leaders']=a['leaders']
                    info['espn']=res
            except Exception as e:print('Partita ESPN',ev.get('id'),str(e)[:100])
    def previews(league):
        slug=SOURCES[league][1]
        if not slug:return
        names=club_map(data['leagues'][league]['teams'])
        index=fetch(SITE+'football/'+slug)
        links=re.findall(r'href="https://www\.thestatszone\.com/([a-z0-9-]+-vs-[a-z0-9-]+-preview-team-news-prediction-\d+)"',index)
        for link in list(dict.fromkeys(links))[:12]:
            try:
                home,away=[names.get(norm(x)) for x in link.split('-preview-team-news')[0].split('-vs-')]
                if not home or not away:continue
                old=next((v['preview'] for k,v in list(news.items()) if v.get('preview',{}).get('link')==SITE+link),None)
                if old and now-as_time(old['checked'])<timedelta(hours=3):continue
                page=fetch(SITE+link)
                parsed=parse_preview(page)
                if not parsed:continue
                kick,sides=parsed
                if kick<=now or kick.date().isoformat()>end:continue
                key='|'.join([kick.date().isoformat(),league,home,away])
                from league_feed import extract_tip
                try:
                    pick=extract_tip(page,SITE+link,now,kick,[home,away],names)
                    if pick:data.setdefault('experts',{}).setdefault(key,[pick])
                except Exception as e: print('Parere',str(e)[:80])
                news.setdefault(key,{})['preview']=dict(teams=sides,link=SITE+link,checked=now.isoformat(timespec='minutes'))
            except Exception as e:print('Anteprima',link,str(e)[:90])
    active=[p for p in schedule if p[1] in SOURCES and p[1] in data['leagues']]
    # A second match-specific report can flag disagreements until lineups arrive.
    for key,annotation in json.loads(Path('data/lineup-checks.json').read_text()).items():
        if today<=key[:10]<=end:news.setdefault(key,{})['check']=annotation
    with ThreadPoolExecutor(max_workers=3) as pool:
        for fn,items in [(work,active),(previews,sorted(set(l for _,l in active)))]:
            jobs=[pool.submit(fn,item) for item in items]
            for job in jobs:
                try:job.result()
                except Exception as e:data.setdefault('issues',[]).append('Formazioni');print('Formazioni',str(e)[:110])
