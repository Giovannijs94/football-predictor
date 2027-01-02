const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=['markets','model','history','tickets','live'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n')
const api=vm.runInNewContext(code+'\n;({parseLive,finalBox,jointMarkets,outcome,probabilities,select,marketMatch,ledger,key,buildSlips})',{openGame:()=>true})
const {parseLive,finalBox,jointMarkets,outcome,probabilities,select,marketMatch,ledger,key,buildSlips}=api
const team={halves:14,total:40,first:18},rates=[1.6,1.15],base=probabilities(rates,team,team)
const {probs}=jointMarkets(rates,team,team)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b].join(' != '))
for(const k of ['1','X','2']){
 close(probs[k+' + Under 2,5']+probs[k+' + Over 2,5'],base[k])
 close(probs[k+' + Goal']+probs[k+' + No Goal'],base[k])
 close(['1','X','2'].reduce((s,c)=>s+probs['PT/FT '+c+'/'+k],0),base[k])
}
assert.ok(Math.abs(probs['Goal + Over 2,5']-base.Goal*base['Over 2,5'])>.02)
close(probs['Goal + Over 2,5'],base.Goal-rates[0]*rates[1]*Math.exp(-rates[0]-rates[1]))
assert.equal(jointMarkets(rates,team,{halves:3}).probs['PT/FT 1/X'],undefined)
for(const [k,yes] of [['1 + Over 2,5',true],['X2 + Under 3,5',false],['1X + Multigol 2–4',true],
 ['1 + No Goal',false],['Goal + Over 2,5',true],['Multigol casa 1–2',true],['Multigol trasferta 2–4',false],
 ['Multigol 1T 1–2',true],['Multigol 2T 2–3',true],['PT/FT 2/1',true],['PT/FT 1/1',false],['1–4 1T + 1–4 2T',true]])
 assert.equal(outcome(k,[2,1],[0,1]),yes,k)
for(const ht of [undefined,[4,1],['1',0]])assert.equal(outcome('PT/FT 1/1',[2,1],ht),null)
const player={id:'88',name:'A B'}
assert.equal(outcome('Marcatore · A B',[2,1],null,{},player),null)
assert.equal(outcome('Marcatore · A B',[2,1],null,{88:[0,1]},player),false)
assert.equal(outcome('Gol o assist · A B',[2,1],null,{88:[0,1]},player),true)
assert.equal(outcome('Gol o assist · A B',[2,1],null,{88:[1,1]},player),true)
assert.equal(outcome('Gol o assist · A B',[2,1],null,{88:[0,0]},player),false)
assert.equal(marketMatch('1X + Over 2,5','Doppia chance + Under/Over'),true)
const f={league:'Serie A',date:'2027-01-02',home:'A',away:'B',time:'19:00',stream:{id:'10',teams:['5','8'],code:'ita.1'}}
const c={id:'10',competitors:[{homeAway:'away',team:{id:'8'},score:'1'},{homeAway:'home',team:{id:'5'},score:'2'}],
 details:[{scoringPlay:true,team:{id:'8'},clock:{displayValue:"25'"},athletesInvolved:[{displayName:'A B'}]},{redCard:true,yellowCard:true}]}
const ev={id:'10',date:'2027-01-02T18:00Z',competitions:[c],status:{displayClock:"45'+1'",type:{name:'STATUS_HALFTIME',state:'in'}}}
const parse=(event=ev)=>parseLive(f,event,Date.now())
assert.equal(parse({...ev,id:'9'}),undefined)
assert.equal(parse({...ev,date:'2027-01-01T18:00Z'}),undefined)
assert.equal(parse({...ev,competitions:[{...c,competitors:c.competitors.slice(1)}]}),undefined)
assert.equal(parse().goals,undefined)
assert.equal(parse().stream.score.join(),'2,1')
assert.equal(parse().stream.items[1][0],'red')
const archived={day:{at:'2027-01-02',singles:[{id:key(f),market:'1 + Goal',q:2}]}}
const result=()=>ledger([{...f,...parse()}],archived,{})[0]
assert.equal(result().status,'In corso')
assert.equal(result().profit,null)
ev.status.type={name:'STATUS_SECOND_HALF',state:'in'}
assert.equal(result().legs[0].ok,null)
ev.status.type={name:'STATUS_POSTPONED',state:'post',completed:true}
assert.equal(parse().state,'Rinviata')
assert.equal(result().profit,null)
ev.status.type={name:'STATUS_FULL_TIME',state:'post',completed:true}
assert.equal(result().status,'Vinta')
assert.equal(result().profit,1)
c.competitors[0].linescores=[{displayValue:'1'},{displayValue:'0'}]
c.competitors[1].linescores=[{displayValue:'0'},{displayValue:'2'}]
const box={header:{competitions:[{...c,status:ev.status}]}}
assert.equal(finalBox(parse().stream,box).ht.join(),'0,1')
c.competitors[1].score='1'
assert.equal(result().status,'Persa')
assert.equal(result().legs[0].audit.tags[0],'Combo incompleta')
assert.equal(finalBox(parse().stream,box).ht,undefined)
const k='1X + Over 1,5'
const at=Date.now()-50
const sample={source:'Betscanner',time:at,compared:at,price:1.44,kick:'19:00',direct:true,providers:8,
 link:'https://betscanner.it/calcio/eventi/10-a-b'}
const common={gf:1.5,ga:1,xg:1.4,xga:1,goals1:1,goals2:1.5}
const side={n:18,venue:9,vg:1,va:1,counts:{[k]:6},recentHits:{[k]:3},common:{recent:{n:5,...common},ten:{n:10,...common}}}
const info={out:[],doubt:[],defensiveChanges:[]}
const model={kick:f.time,a:side,b:side,markets:{[k]:.7},features:{[k]:{group:'Doppia chance + Under/Over'}},
 statsAt:Date.now(),standings:[10,5],rest:[6,5],context:{teams:[info,info],pace:[]}}
const selectWith=s=>select(model,{[k]:[s]},'Tutti')
for(const update of [{direct:false},{providers:1},{kick:'15:15'},{source:'Football-Data'}])
 assert.ok(selectWith({...sample,...update}).picks[0].blocked)
assert.ok(!selectWith(sample).picks[0].blocked)
const games=[...Array(20)].map((_,i)=>({...f,home:'A'+i,model,...selectWith(sample)}))
const best=buildSlips(games,'Combo',false,new Set()).best
assert.equal(best[40].legs.length,10)
assert.ok(best[2])
assert.ok(!buildSlips(games,'Combo',true,new Set()).best[40])
console.log('Dirette, schede giocatori, combo, dipendenza, quote e archivio OK')
