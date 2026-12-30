from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from league_feed import collect,extract_tip
from team_news import as_time,club_map
now=as_time('2026-12-30T14:00:00Z')
kick=as_time('2026-12-30T19:30:00Z')
clubs=['Coventry','Brentford']
def tip(text,stamp=kick):
    page='<span>by <a>Alex Lawes</a> · 28 December 2026 at 1:08 pm</span><p><strong>Coventry vs Brentford tip:</strong> '+text+'</p>'
    return extract_tip(page,'https://www.thestatszone.com/test',now,stamp,clubs,club_map(clubs))
assert tip('Both teams to score')['market']=='Goal'
assert tip('Brentford to win & under 3.5 goals')['market']=='2 + Under 3,5'
assert tip('Arsenal to win') is None
assert tip('Over 2.5 goals',now) is None
assert tip('Over 2.5 goals with a red card') is None
data={'leagues':{'Premier League':{'teams':dict.fromkeys(clubs)}}}
e={'competitions':[{'competitors':[{'homeAway':side,'team':{'displayName':team},'score':str(i)} for i,(side,team) in enumerate(zip(['home','away'],clubs))]}],'date':'2026-12-29T19:30:00Z','status':{'type':{'completed':True,'state':'post'}}}
def sample(url):
    assert url.split('dates=')[-1].isdigit()
    return json.dumps({'events':[e]})
collect(data,now,True,sample)
f=list(data['events'].values())[0]
assert f['time']=='20:30' and f['goals']==[0,1]

calls=[]
d={'leagues':{'Serie B':{'teams':{'Verona':{},'Arezzo':{}}}}}
def future(url):
    calls.append(url)
    return '{"events":[]}'
collect(d,now,False,future)
assert any(url.endswith('20270109') for url in calls)
calls.clear()
collect(d,now,False,future)
assert len(calls)==3
