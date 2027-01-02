const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const now=Date.parse('2027-01-02T09:00:00Z')
const MockDate=class extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
const openGame=f=>!f.closed&&!f.done&&f.date==='2027-01-02'&&f.time>'10:00'
const api=vm.runInNewContext(['markets','model','history','tickets'].map(k=>fs.readFileSync('assets/'+k+'.js','utf8')).join('\n')+
 '\n;({targets,buildSlips,select,key,legId,comparisonProof,learnForty,sourceHistory,ledger})',{Date:MockDate,openGame})
const {targets,buildSlips,select,key,legId,comparisonProof,learnForty,sourceHistory,ledger}=api
assert.equal(targets.join(),'2,3,10,20,40')
// Deterministic fixtures exist in this isolated test only.
function fixture(i,q=1.45){
 const common={gf:1.5,ga:1,xg:1.4,xga:1,goals1:1,goals2:1.5}
 const side={n:18,venue:9,vg:1,va:1,counts:{1:6},recentHits:{1:3},common:{recent:{n:5,...common},ten:{n:10,...common}}}
 const team={out:[],doubt:[],defensiveChanges:[]}
 const f={home:'H'+i,away:'A'+i,date:'2027-01-02',league:'L',time:'19:00'}
 const model={kick:f.time,statsAt:now-60000,markets:{'1':1/q},standings:[20,18],rest:[5,5],
  a:side,b:side,context:{teams:[team,team],pace:[]}}
 const sample={time:now-10000,source:'Football-Data',price:q,kick:f.time,n:3,mean:q,median:q,low:q-.01,high:q+.01}
 return {...f,model,...select(model,{'1':[sample]},'Tutti')}
}
const games=Array.from({length:10},(_,i)=>fixture(i))
const build=(rows,skip=new Set())=>buildSlips(rows,'Tutti',false,skip)
const result=build(games)
const full=result.best[40]
assert.equal(full.legs.length,10)
assert.ok(full.total>=38&&full.total<=42)
assert.equal(full.legs.every(l=>l.study.proof.n===3),true)
assert.equal(build(games.slice(1)).best[40],undefined)
assert.equal(build([...games.slice(1),games[1]]).best[40],undefined)
assert.equal(build(games,new Set([legId(games[0],games[0].picks[0])])).best[40],undefined)
assert.equal(build(Array.from({length:11},(_,i)=>fixture(i,1.4))).best[40].legs.length,11)
assert.equal(build(Array.from({length:10},(_,i)=>fixture(i,1.2))).forty.reason,'range')
assert.equal(build(Array.from({length:10},(_,i)=>fixture(i,1.7))).forty.reason,'high')
for(const goal of [38,42])assert.ok(build(Array.from({length:10},(_,i)=>fixture(i,goal**.1))).best[40])
for(const props of [{time:'10:00'},{closed:true},{done:true},{state:'Rinviata'},{date:'2027-01-01'},{goals:[1,0]},{time:'20:01'}])
 assert.equal(build([...games.slice(1),{...games[0],...props}]).best[40],undefined)
for(const props of [{time:now+1},{time:now-43200000},{kick:'20:00'},{n:1},{mean:null},{source:'Betscanner'},{price:null}]){
 const one=fixture(0)
 Object.assign(one.picks[0].series[0],props)
 assert.equal(build([...games.slice(1),one]).best[40],undefined)
}
for(const props of [{late:true},{pending:true},{statsAt:now-86400000},{statsAt:NaN}]){
 const one=fixture(0)
 Object.assign(one.model,props)
 assert.equal(build([...games.slice(1),one]).best[40],undefined)
}
const noX=fixture(0);noX.model.a.common.ten.xg=null
assert.equal(build([...games.slice(1),noX]).best[40],undefined)
const sample={source:'Betscanner',time:now,price:1.45,kick:'18:00',providers:12,compared:now,link:'https://betscanner.it/calcio/eventi/123-a-b'}
assert.ok(comparisonProof(sample,'18:00'))
for(const props of [{providers:1},{compared:now-43200000},{link:'https://example.com'},{source:'Football-Data',other:1.78}]){
 assert.equal(comparisonProof({...sample,...props},'18:00'),null)
}
assert.ok(comparisonProof({...sample,source:'Football-Data',other:1.44},'18:00'))
const settled=games.map((f,i)=>({...f,goals:i?[1,0]:[0,0],done:true}))
const first={at:'2027-01-02T09:00:00Z',slips:{40:games.map(g=>({id:key(g),market:'1',q:1.45,p:.69}))}}
const original=JSON.stringify(first)
const [slip]=ledger(settled,{today:first},{})
assert.equal(slip.status,'Persa')
assert.equal(slip.legs.filter(l=>l.audit).length,1)
assert.equal(original,JSON.stringify(first))
const history=(n,date,ok,variant=false)=>Array.from({length:n},(_,i)=>({...slip,variant,date,legs:[{id:date+'|'+i,market:'1',p:.7,ok}]}))
const fit=(outcome,validation=true)=>learnForty([...history(140,'2026-10-10',true),...history(60,'2026-11-24',validation),
 ...history(50,'2026-12-24',outcome),...history(40,'2027-01-02',false),...history(120,'2026-10-01',false,true)],'2027-01-02')
assert.equal(fit(true).training,140)
assert.equal(fit(false).test,50)
assert.equal(fit(true).promoted,true)
assert.equal(fit(false).adjustment['1'],fit(true).adjustment['1'])
assert.equal(fit(true,false).promoted,false)
assert.equal(learnForty([slip],'2027-01-02').promoted,false)
assert.equal(Object.keys(sourceHistory([{category:'Esperti',date:'2027-01-02'}],'2027-01-02')).length,0)
console.log('Quota 40 · vincoli, fonti, orari, esiti, apprendimento OK')
