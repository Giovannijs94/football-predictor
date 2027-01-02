const assert=require('node:assert/strict')
const vm=require('node:vm')
const {marketSignal,matchSignals,select,teamContext}=vm.runInNewContext(
 require('node:fs').readFileSync('assets/markets.js','utf8')+'\n'+require('node:fs').readFileSync('assets/model.js','utf8')+';({marketSignal,matchSignals,select,teamContext})')
const now=Date.now()
const sample=(price,time=now,source='A')=>({price,time,source})
const over='Over 2,5',under='Under 2,5',u35='Under 3,5'
const market={[over]:[sample(2,now-3600000),sample(1.8)],[under]:[sample(1.8,now-3600000),sample(2)]}
assert.ok(marketSignal(market,over).drop)
assert.ok(marketSignal(market,under).warning)
assert.ok(!marketSignal({[over]:market[over],[under]:market[over]},over).drop)
assert.equal(marketSignal({X:[sample(4,now-10000,'B'),sample(3)]},'X').change,null)
assert.equal(marketSignal({X:[sample(4,now-90000000),sample(3)]},'X').shift,null)
const t={n:17,venue:8,counts:{[under]:6,[u35]:7},recentHits:{[under]:4,[u35]:5},
 common:{recent:{gf:1,ga:1,xg:1,xga:1,sot:4,allowed:4}},split:{xg:1,xga:1}}
const base={[u35]:[sample(1.24)]}
function check(team,hist,news){
 const model={a:team,b:team,markets:{[under]:.7,[u35]:.81},context:matchSignals(team,team,news,hist)}
 return select(model,hist,'Tutti')
}
assert.equal(check(t,base).top.name,u35)
assert.equal(check(t,{...base,...market}).top,null)
assert.equal(check({...t,common:{recent:{gf:2,ga:2,xg:1.9,xga:1.4,sot:6,allowed:6}}},base).top,null)
assert.ok(check(t,base).picks.find(m=>m.name===under).blocked)
const espn={teams:[{leaders:[{name:'Test Player',surname:'Player',id:'1',goals:11}]}]}
const news={espn,preview:{teams:[{xi:['Someone'],out:[]}]}}
assert.ok(teamContext(news,0).missing)
assert.ok(!teamContext(news,0).scorerOut)
news.preview.teams[0].out=['Player (Injured)']
assert.ok(teamContext(news,0).scorerOut)
espn.teams[0].confirmed={ids:['1'],xi:['Test Player']}
assert.ok(!teamContext(news,0).missing)
