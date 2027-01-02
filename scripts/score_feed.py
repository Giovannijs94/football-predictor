"""Small ESPN snapshots for Pages. Never put a running score in the final goals field."""
import json,re
from team_news import ESPN,as_time

STOP={'STATUS_POSTPONED':'Rinviata','STATUS_CANCELED':'Annullata','STATUS_CANCELLED':'Annullata',
      'STATUS_ABANDONED':'Sospesa','STATUS_SUSPENDED':'Sospesa','STATUS_DELAYED':'In ritardo',
      'STATUS_INTERRUPTED':'Interrotta'}

def scoreboard(ev,sides,code,now):
    match=ev['competitions'][0]
    state=ev['status']['type']
    name=state.get('name')
    if name in STOP:phase=STOP[name]
    elif state.get('completed') and state['state']=='post' and name in (None,'STATUS_FULL_TIME','STATUS_FINAL'):phase='Finale'
    elif name=='STATUS_HALFTIME' or name=='STATUS_HALF_TIME':phase='Intervallo'
    elif state['state']=='in':phase='In corso'
    elif name=='STATUS_SCHEDULED':phase='In programma'
    else:phase='Da verificare'
    teams=[str(t['team'].get('id','')) for t in sides]
    stream=dict(id=str(ev.get('id','')),code=code,teams=teams,at=int(now.timestamp()*1000),phase=phase)
    if phase not in ('Intervallo','In corso','Finale'):return stream
    if all(re.fullmatch(r'\d{1,2}',str(r.get('score',''))) for r in sides):
        stream['score']=[int(t['score']) for t in sides]
    stream['clock']=ev['status'].get('displayClock','')
    events=[]
    for e in match.get('details') or []:
        kind='red' if e.get('redCard') else 'yellow' if e.get('yellowCard') else 'own' if e.get('ownGoal') else 'goal' if e.get('scoringPlay') else None
        if not kind or e.get('shootout'):continue
        side=str((e.get('team') or {}).get('id'))
        who=(e.get('athletesInvolved') or [{}])[0]
        events.append([kind,(e.get('clock') or {}).get('displayValue',''),teams.index(side) if side in teams else -1,who.get('displayName','')])
    stream['items']=events
    return stream

def appearances(row):
    """Only explicit appearances and per-match stats, including explicit zeros."""
    table={}
    for p in row.get('roster',[]):
        stats={s['name']:s.get('value') for s in p.get('stats',[])}
        pid=p['athlete']['id']
        if stats.get('appearances')!=1:continue
        g,a=stats.get('totalGoals'),stats.get('goalAssists')
        if all(isinstance(v,(float,int)) and v>=0 and int(v)==v for v in (g,a)):
            table[pid]=[int(g),int(a)]
    return table

def final_details(obj,stream):
    match=obj['header']['competitions'][0]
    if str(match.get('id'))!=stream['id'] or not match['status']['type'].get('completed'):return {}
    sides=sorted(match['competitors'],key=lambda t:t['homeAway']!='home')
    if [r['team']['id'] for r in sides]!=stream['teams'] or [int(r['score']) for r in sides]!=stream['score']:return {}
    result={}
    if all(len(r.get('linescores',[]))==2 and all(str(v.get('displayValue','')).isdigit() for v in r['linescores']) for r in sides):
        parts=[[int(v['displayValue']) for v in r['linescores']] for r in sides]
        if [sum(v) for v in parts]==stream['score']:result['ht']=[v[0] for v in parts]
    players={}
    for row in obj.get('rosters',[]):
        if row['team']['id'] not in stream['teams']:continue
        players.update(appearances(row))
    if players:result['players']=players
    return result

def enrich(f,old,fetch):
    live=f['stream']
    if not live.get('id') or not live['id'].isdigit() or 'goals' not in f:return
    if old.get('stream',{}).get('id')==live['id'] and old.get('goals')==f['goals'] and old.get('ht') and old.get('players'):return
    try:
        obj=json.loads(fetch(ESPN+live['code']+'/summary?event='+live['id']))
        f.update(final_details(obj,live))
    except Exception as e:print('Parziali e giocatori',live['id'],str(e)[:90])

def recent_players(obj,team,day,code,old,fetch):
    """One bounded sample per team, reusing the latest lineup request and cached matches."""
    games=next((x.get('events',[]) for x in obj.get('lastFiveGames',[]) if x['team']['id']==team),[])
    cache={r['game']:r for r in old.get('sample',[])}
    rows=[]
    for g in sorted(games,key=lambda x:x['gameDate'],reverse=True)[:5]:
        ident=g['id']
        if as_time(g['gameDate']).date().isoformat()>=day:continue
        if ident in cache:
            rows.append(cache[ident]);continue
        try:
            prev=json.loads(fetch(ESPN+code+'/summary?event='+ident))
            match=prev['header']['competitions'][0]
            if str(match.get('id'))!=ident or not match['status']['type'].get('completed'):continue
            date=as_time(match['date']).date().isoformat()
            if date>=day:continue
            roster=next(x for x in prev['rosters'] if x['team']['id']==team)
            players=appearances(roster)
            starters=[p['athlete']['id'] for p in roster['roster'] if p.get('starter')]
            if len(starters)==11 and all(i in players for i in starters):
                rows.append(dict(game=ident,day=date,starts={i:players[i] for i in starters}))
        except Exception as e:print('Forma giocatori',ident,str(e)[:80])
    return rows
