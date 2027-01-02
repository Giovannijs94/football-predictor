"""Public comparison parser and fail-closed checks. Test snapshots are never published."""
import json,sys
from pathlib import Path
from datetime import datetime
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from market_sources import details,football_price,ROME
from check_live import validate

price,info=football_price({'AvgH':1.72,'B365H':1.70,'BFDH':1.74,'BFEH':9},'H')
assert price==1.72 and info['n']==2 and info['median']==1.72
price,info=football_price({'AvgH':1.75,'B365H':1.70,'MaxH':1.83,'BFEH':1.72},'H')
assert 'n' not in info and price==1.75
dt=datetime(2027,1,2,18,0,tzinfo=ROME)
event=dict(eventId=42,homeTeam={'name':'A'},awayTeam={'name':'B'})
def page(operators=8,**opts):
    head=dict(**event,competitionHref='/calcio/competizioni/leag/incontri',dateLabel='02/01/27',kickoffTime='18:00')
    head.update(opts)
    data=dict(contentOnly=True,sport='football',eventId=42,markets=[
        {'name':'DOPPIA CHANCE','providersCount':operators,'quotes':[{'quoteName':'1X','value':'1.40'}]},
        {'name':'DOPPIA CHANCE 1T','providersCount':operators,'quotes':[{'quoteName':'1X','value':'1.12'}]}])
    return json.dumps(head,separators=(',',':'))+json.dumps(data,separators=(',',':'))
assert details(page(),event,dt,'leag')=={'1X':(1.4,8)}
for text in [page(1),page(homeTeam={'name':'B'}),page(kickoffTime='18:30'),page(dateLabel='03/01/27'),page(eventId=43),'']:
    assert details(text,event,dt,'leag')=={}
print('Confronto offerte, campionato, squadre, quota, data e orario OK')

from extra_prices import market,displayed
from score_feed import scoreboard,final_details
for group,label,expected in [
    ('1X2 + UNDER/OVER','2 + UNDER 3.5','2 + Under 3,5'),
    ('DOPPIA CHANCE + UNDER/OVER','1X + OVER 1.5','1X + Over 1,5'),
    ('1X2 + GG/NG','1 + NG','1 + No Goal'),
    ('DOPPIA CHANCE + MULTIGOL','X2 + 1-4','X2 + Multigol 1–4'),
    ('GG/NG + UNDER/OVER','GG + OVER 2.5','Goal + Over 2,5'),
    ('MULTIGOL OSPITE','1-3','Multigol trasferta 1–3'),
    ('MULTIGOL - 2° TEMPO','1-2','Multigol 2T 1–2'),
    ('PARZIALE/FINALE','X-1','PT/FT X/1'),
    ('MARCATORE','Mario Rossi','Marcatore · mariorossi'),
    ('SEGNA O FA ASSIST','Mario Rossi','Gol o assist · mariorossi')]:
    assert market(group,label)==expected
    assert displayed(group,[group,label,'1.88'])=={expected:1.88}
    assert not displayed(group,[group,label,'1.88',label,'1.77'])
for group,label in [('SEGNA O FA ASSIST O SOSTITUTO','Mario Rossi'),('MARCATORE O SUO SOSTITUTO','Mario Rossi'),
                    ('1X2 + UNDER/OVER - 1° TEMPO','1 + OVER 1.5'),('PARZIALE/FINALE','1-3'),
                    ('1X2 + UNDER/OVER','1X + OVER 1.5'),('GG/NG + UNDER/OVER','NG + OVER 2.5')]:
    assert market(group,label) is None
sides=[dict(team={'id':str(i)},homeAway=s,score='1',linescores=[{'displayValue':'1'},{'displayValue':'0'}]) for i,s in enumerate(('home','away'))]
ev=dict(id='41',competitions=[{'details':[{'redCard':True,'team':{'id':'1'}}]}],
        status={'displayClock':"45'+1'",'type':{'name':'STATUS_HALFTIME','state':'in'}})
snapshot=scoreboard(ev,sides,'ita.1',dt)
assert snapshot['phase']=='Intervallo' and snapshot['items'][0][0]=='red'
ev['status']['type']={'name':'STATUS_FULL_TIME','completed':True,'state':'post'}
final=scoreboard(ev,sides,'ita.1',dt)
obj={'header':{'competitions':[{'id':'41','status':ev['status'],'competitors':sides}]}}
assert final_details(obj,final)['ht']==[1,1]
sides[0]['score']='2'
assert not final_details(obj,final)
print('Mercati estesi, cartellini e parziali verificati')
