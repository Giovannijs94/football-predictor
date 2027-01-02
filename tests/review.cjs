const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {opinions,ledger,summaryOf,outcome,select,schedule,prepareData}=vm.runInNewContext(
 ['markets','model','history'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n')+
 ';({opinions,ledger,summaryOf,outcome,select,schedule,prepareData})')
const tips=[{market:'2'},{score:[0,1]},{market:'1X'},{market:'Over 2,5'}]
assert.equal(opinions(tips,'1X').ratio,.5)
assert.equal(opinions(tips,'Goal').ratio,null)
assert.equal(outcome('1 DNB',[0,0]),'refund')
assert.equal(outcome('2 + Under 3,5',[1,3]),false)
assert.equal(outcome('2 + Under 3,5',[1,2]),true)
assert.equal(outcome('Goal',[2,0]),false)
const manual=JSON.parse(fs.readFileSync('data/editorial.json'))
const fixtures=JSON.parse(fs.readFileSync('data/fixtures.json'))
const games=schedule(fixtures,null,null,manual)
const moved=games.filter(f=>f.home==='Estoril'&&f.away==='Alverca')
assert.equal(moved.length,1)
assert.equal(moved[0].date,'2026-12-30')
const records=ledger(games,manual.archive,{})
const singles=summaryOf(records.filter(t=>t.category==='Singole'&&t.replay))
assert.equal(singles.n,5)
assert.equal(singles.w,3)
assert.equal(summaryOf(records.filter(t=>t.category==='Schedine'&&t.replay)).roi,-100)
const side={n:17,venue:8,counts:{Goal:6},recentHits:{Goal:4},common:{results:[[0,0,0,0],[0,0,0,0],[0,0,0,0]]}}
const model={a:side,b:side,markets:{'Over 1,5':.80,'1–4 1T + 1–4 2T':.55,Goal:.6}}
const old={'Over 1,5':[{price:1.28,time:Date.now()-43201000,source:'test'}]}
assert.equal(select(model,old,'Tutti').top,null)
assert.ok(select(model,old,'Goal').picks.find(m=>m.name==='Goal').blocked)
const now=Date.now(),data={prices:{A:{'1':[{price:2,time:now,source:'Football-Data'}]}}}
prepareData(data,{observed:{A:{at:new Date(now-300000).toISOString(),values:{'1':3}}}},[])
assert.equal(data.prices.A['1'].length,1)
const joint=[{market:'1 + Under 3,5'}]
assert.equal(opinions(joint,'X2').no,1)
assert.equal(opinions(joint,'Over 3,5').no,1)
assert.equal(opinions(joint,'1').yes,0)
assert.equal(opinions(joint,'Over 1,5').ratio,null)
assert.equal(opinions(joint,'1 + Under 3,5').yes,1)
assert.equal(outcome('1 + Goal',[2,1]),true)
assert.equal(outcome('1 + Goal',[2,0]),false)
assert.equal(outcome('1 + Goal',[1,1]),false)
assert.equal(opinions([{market:'1 + Goal'}],'No Goal').no,1)
assert.equal(opinions([{market:'1 + Goal'}],'Goal').yes,0)
