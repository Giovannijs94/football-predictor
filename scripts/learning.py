"""Chronological league replay. No prices, rankings or future team statistics."""
import math
from collections import defaultdict
from datetime import datetime, timedelta, date
from itertools import groupby
from statistics import mean

# season, last five, last ten, venue, xG fraction, shrinkage
GRID=[(.4,.3,0,.3,.4,5),(.45,.1,.2,.25,.6,6),(.6,.1,.15,.15,.7,8),
      (.35,.2,.15,.3,.7,4),(.5,.2,.15,.15,.2,9),(.25,.15,.25,.35,.55,8)]

def rates(history,side,w):
    venue=[g for g in history if g[0]==side]
    groups=(history,history[-5:],history[-10:],venue or history)
    return [sum(weight*sum((1-w[4])*g[i]+w[4]*g[i+2] for g in group)/len(group)
                for weight,group in zip(w,groups) if weight) for i in [1,2]]

def pair(r):
    h,a=int(r['FTHG']),int(r['FTAG'])
    x,y=float(r.get('HxG') or h),float(r.get('AxG') or a)
    return (0,h,a,x,y),(1,a,h,y,x)

def probabilities(h,a):
    def poisson(x):
        p=[math.exp(-x)]
        for k in range(1,17):p.append(p[-1]*x/k)
        return p
    ph,pa=poisson(h),poisson(a)
    draw=sum(p*q for p,q in zip(ph,pa))
    win=sum(p*sum(pa[:i]) for i,p in enumerate(ph))
    z=h+a
    return (win,draw,1-win-draw,1-math.exp(-z)*(1+z+z*z/2),(1-ph[0])*(1-pa[0]))

def replay(rows,wide=None):
    by=defaultdict(list)
    last={}
    scored=[0,0]
    n=0
    trace=[]
    day=lambda r:datetime.strptime(r['Date'],'%d/%m/%Y').date()
    for d,group in groupby(sorted(rows,key=day),key=day):
        games=list(group)
        for r in games:
            clubs=r['HomeTeam'],r['AwayTeam']
            if any(len(by[t])<6 or sum(g[0]==i for g in by[t])<2 or (d-last[t]).days>35 for i,t in enumerate(clubs)):continue
            base=[x/n for x in scored]
            if min(base)<=0:continue
            h,a=int(r['FTHG']),int(r['FTAG'])
            labels=(h>a,h==a,h<a,h+a>2,h*a>0)
            count=min(len(by[t]) for t in clubs)
            scores=[]
            extended=[]
            enough=wide is not None and count>=10 and all(sum(g[0]==i for g in by[t])>=4 for i,t in enumerate(clubs))
            for w in GRID:
                stats=[rates(by[t],i,w) for i,t in enumerate(clubs)]
                alpha=count/(count+w[-1])
                expected=[base[i]*(1-alpha+alpha*(stats[i][0]+stats[1-i][1])/sum(base)) for i in (0,1)]
                pred=probabilities(*expected)
                scores.append(sum((p-y)**2 for p,y in zip(pred,labels))/5)
                if enough:
                    one,x,two,over,goal=pred
                    z=sum(expected)
                    pmf=[math.exp(-z)*z**i/math.factorial(i) for i in range(5)]
                    estimates=(*pred,one+x,two+x,one+two,1-goal,1-sum(pmf[:2]),sum(pmf[:4]),sum(pmf[2:]))
                    actual=(*labels,h>=a,h<=a,h!=a,h*a==0,h+a>=2,h+a<=3,2<=h+a<=4)
                    extended.append([(p-y)**2 for p,y in zip(estimates,actual)])
            if enough:wide.append((d,extended))
            trace.append((d,scores))
        # Even the other games from the same day are invisible to predictions.
        for r in games:
            for t,g in zip([r['HomeTeam'],r['AwayTeam']],pair(r)):
                by[t].append(g)
                last[t]=d
                scored[g[0]]+=g[1]
            n+=1
    return trace

def evaluate(traces,asof):
    # Fixed monthly boundary. Last 21 completed days before month start are untouched.
    end=date.fromisoformat(asof).replace(day=1)
    test=end-timedelta(days=21)
    validation=test-timedelta(days=28)
    def split(t):
        return [[v for d,v in t if lo<=d<hi] for lo,hi in
                [(date.min,validation),(validation,test),(test,end)]]
    def loss(rows,i):
        return mean(x[i] for x in rows) if rows else None
    def choose(a,b,min_a,min_b):
        best=min(range(len(GRID)),key=lambda i:loss(a,i)) if a else 0
        # Select on training data. A separate validation period can veto, never re-fit.
        promote=len(a)>=min_a and len(b)>=min_b and best!=0 and loss(b,best)<loss(b,0)-.001
        return best,promote
    train,val,hold=split([row for tr in traces.values() for row in tr])
    default,active=choose(train,val,240,100)
    result={'month':end.isoformat(),'testFrom':test.isoformat(),'validFrom':validation.isoformat(),
            'grid':GRID,'training':len(train),'validation':len(val),'test':len(hold),
            'global':default,'promoted':active,'leagues':{},'validationBase':loss(val,0),
            'validationNew':loss(val,default),'baseline':loss(hold,0)}
    applied=[];challenger=[]
    for league,t in traces.items():
        a,b,c=split(t)
        local,ok=choose(a,b,85,40)
        candidate=local if ok else default
        idx=local if ok else default if active else 0
        if idx and len(b)>=15 and loss(b,idx)>loss(b,0)+.002:idx=0
        applied.extend(x[idx] for x in c)
        challenger.extend(x[candidate] for x in c)
        result['leagues'][league]=dict(n=len(c),train=len(a),validation=len(b),index=idx,
            candidate=candidate,old=loss(c,0),new=loss(c,idx),trial=loss(c,candidate))
    result['trial']=mean(challenger) if challenger else None
    result['deployed']=mean(applied) if applied else None
    return result

def experiment(inputs,asof):
    """Use the same fitted profiles on an untouched, broader set of markets. No odds or ROI inferred."""
    extra={league:[] for league in inputs}
    result=evaluate({league:replay(rows,extra[league]) for league,rows in inputs.items()},asof)
    keys=['1','X','2','Over 2,5','Goal','1X','X2','12','No Goal','Over 1,5','Under 3,5','Multigol 2–4']
    test=[(scores[0],scores[result['leagues'][league]['index']]) for league,trace in extra.items()
          for day,scores in trace if result['testFrom']<=day.isoformat()<result['month']]
    markets={key:round(mean(used[i] for base,used in test),6) for i,key in enumerate(keys)} if test else {}
    result['wideTest']={'n':len(test),'markets':markets,
        'base':mean(mean(base) for base,used in test) if test else None,
        'active':mean(mean(used) for base,used in test) if test else None}
    return result
