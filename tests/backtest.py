"""Small deterministic invariance tests, isolated from production data."""
import sys
from pathlib import Path
from datetime import date,timedelta
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from learning import replay, evaluate, GRID
rows=[dict(Date=(date(2026,8,1)+timedelta(days=i*3)).strftime('%d/%m/%Y'),
           HomeTeam='AB'[i%2],AwayTeam='BA'[i%2],FTHG=str(i%4),FTAG=str(i%3)) for i in range(24)]
before=replay(rows)
assert len(before)==18 and replay(rows[::-1])==before
assert replay(rows[:-1])==before[:-1]
assert replay([*rows[:-1],dict(rows[-1],FTHG='7')])[:-1]==before[:-1]
assert replay([*rows,dict(rows[-1],FTHG='7')])[-2]==before[-1]
def trial(n,margin,test):
    a=[(date(2026,10,1),[.25,.20]+[.26]*(len(GRID)-2))]*n
    b=[(date(2026,12,1),[.24,.24-margin]+[.25]*(len(GRID)-2))]*125
    c=[(date(2026,12,22),[.2,test]+[.22]*(len(GRID)-2))]*20
    return evaluate({'test':a+b+c},'2027-01-01')
assert not trial(10,.02,.15)['promoted']
assert not trial(300,.0009,.15)['promoted']
assert trial(300,.002,.99)['promoted']
assert trial(300,.002,.99)['leagues']['test']['index']==trial(300,.002,.01)['leagues']['test']['index']==1
print('Backtest: ordine, esclusione futuro e giornata, soglie e indipendenza del test OK')
