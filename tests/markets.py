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
