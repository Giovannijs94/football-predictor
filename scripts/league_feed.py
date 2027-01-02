"""Supplement one league season and retain verified historical outcomes."""
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta,datetime
import html,json,re
from score_feed import scoreboard,enrich
from team_news import ESPN,SOURCES,club_map,norm,as_time,get

def collect(data,now,quick,fetch=get):
    events=data.setdefault('events',{})
    def work(league):
        names=club_map(data['leagues'][league]['teams'])
        code=SOURCES[league][0]
        # Soccer scoreboard accepts a single YYYYMMDD. Extend Serie B
        # once a day because OpenFootball has no calendar for this league.
        def fixtures():
            offsets=[0] if quick else [-1,0,1]
            extend=league=='Serie B' and not quick and data.get('serieBChecked')!=now.date().isoformat()
            if extend:offsets+=list(range(2,29))
            failed=0
            for offset in offsets:
                day=(now.date()+timedelta(days=offset)).strftime('%Y%m%d')
                try:
                    page=json.loads(fetch(ESPN+code+'/scoreboard?dates='+day))
                    yield from page['events']
                except Exception as e:
                    print('Calendario ESPN',league,day,str(e)[:100])
                    data.setdefault('issues',[]).append('ESPN · '+league)
                    failed+=1
                    if failed>=2:break
            if extend and not failed:data['serieBChecked']=now.date().isoformat()
        batch=[]
        for ev in fixtures():
            try:
                match=ev['competitions'][0]
                stamp=as_time(ev['date'])
                if not '2026-07-01'<=stamp.date().isoformat()<'2027-07-01':continue
                sides=[next(r for r in match['competitors'] if r['homeAway']==side) for side in ['home','away']]
                clubs=[next((names[norm(r['team'][k])] for k in ('shortDisplayName','displayName','name') if r['team'].get(k) and norm(r['team'][k]) in names),None) for r in sides]
                if not all(clubs) or clubs[0]==clubs[1]:continue
                state=ev['status']['type']
                f=dict(league=league,verified=True,date=stamp.date().isoformat(),time=stamp.strftime('%H:%M'),home=clubs[0],away=clubs[1])
                live=scoreboard(ev,sides,code,now)
                f['stream']=live
                if live['phase']=='Finale' and 'score' in live:
                    f['goals']=live['score']
                    enrich(f,events.get('|'.join([league,*clubs]),{}),fetch)
                elif live['phase']!='In programma':
                    f['closed']=True
                    f['state']=live['phase'] if live['phase']!='Finale' else 'Da verificare'
                elif match.get('timeValid') is False:
                    f['time']=None
                    f['closed']=True
                batch.append(f)
            except (KeyError,StopIteration,TypeError,ValueError):continue
        return batch
    active=[l for l in SOURCES if l in data['leagues']]
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs={l:pool.submit(work,l) for l in active}
        for l,job in jobs.items():
            try:
                updates=job.result()
                print('Partite ESPN',l,len(updates))
                for f in updates:
                    key='|'.join([l,f['home'],f['away']])
                    old=events.get(key,{})
                    if 'goals' in f and old.get('goals')==f['goals'] and old.get('date')==f['date']:
                        f={**old,**f}
                        f.pop('closed',None);f.pop('state',None)
                    if 'goals' in f or 'goals' not in old:events[key]=f
            except Exception as e: print('ESPN',l,str(e)[:100])

def extract_tip(page,link,now,kick,clubs,names):
    """Only explicit tips for a verified match. Ignore unrecognised markets."""
    if kick<=now:return
    flat=html.unescape(re.sub(r'<[^>]+>',' ',page))
    flat=' '.join(flat.split())
    by=re.search(r'\bby ([^·|]{2,55}?)\s*·\s*(\d{1,2} [A-Za-z]+ 20\d\d) at (\d{1,2}:\d\d [ap]m)',flat,re.I)
    if not by:return
    from zoneinfo import ZoneInfo
    published=datetime.strptime(by[2]+' '+by[3],'%d %B %Y %I:%M %p').replace(tzinfo=ZoneInfo('Europe/London'))
    if published>now or kick-published>timedelta(days=14):return
    for p in re.findall(r'<p\b[^>]*>(.*?)</p>',page,re.I|re.S):
        text=' '.join(html.unescape(re.sub('<[^>]+>',' ',p)).split())
        m=re.fullmatch(r'(.+?) vs (.+?) tip:\s*(.+?)\.?',text,re.I)
        if not m or [names.get(norm(m[i])) for i in (1,2)]!=clubs:continue
        value=m[3].lower()
        market={'both teams to score':'Goal','both teams not to score':'No Goal','draw':'X'}.get(value)
        if re.fullmatch(r'(under|over) [123]\.5 goals',value):market=value[:-6].capitalize().replace('.',',')
        for i in (1,2):
            team=m[i].lower()
            if value==team+' to win':market=str(i)
            if value=='double chance - '+team+' to win or draw':market='1X' if i==1 else 'X2'
            if value==team+' to win & under 3.5 goals':market=str(i)+' + Under 3,5'
        if market:
            return dict(author=by[1].strip(),source='The Stats Zone',published=published.isoformat(timespec='minutes'),url=link,market=market)
