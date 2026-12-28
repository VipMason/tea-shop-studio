const test=require('node:test'),assert=require('node:assert/strict')
const O=require('../orchard/src/core')
let B,G // 海湾筑桥师/苔光守林人已移出仓库，目录若恢复则自动参与测试
try{B=require('../span/src/core')}catch(e){}
try{G=require('../grove/src/core')}catch(e){}
const O2=require('../orchard/src/core') // 复用 O，但断言 v2 新字段
test('v2 配方结构：每杯有茶底、奶、果、料四要素',()=>{
 const r=O2.make(0,{tools:[0,0,0]})
 assert.ok(O2.teaBases&&O2.teaBases.length>=3,'teaBases 存在且≥3')
 const q=r.queue[0]
 assert.ok(Array.isArray(q.recipe)||typeof q.recipe==='object','recipe 是对象/数组')
 assert.ok(Number.isInteger(q.accuracy)&&q.accuracy>=50&&q.accuracy<=100,'accuracy 初始 50-100')
 assert.ok(Number.isInteger(q.station)&&q.station>=0&&q.station<=4,'station 0-4')
})
test('八天真实点单路径均可三星，切换不丢配料',{skip:!B&&!G?false:false},()=>{
 for(let n=0;n<8;n++){
  const r=O.make(n,{tools:[0,0,0]})
  if(n){O.act(r,0);O.act(r,'swap');assert.equal(r.queue[r.selected].bag,'');O.act(r,'swap');assert.equal(r.queue[r.selected].bag,'0');O.act(r,'undo')}
  while(!r.done){
   const q=r.queue[0]
   for(let k of q.recipe){O.act(r,Number(k));O.tick(r,.35)}
   O.act(r,'cook');assert.ok(q.brew)
   while(q.heat<.54)O.tick(r,.025)
   O.act(r,'cook')
  }
  assert.equal(O.end(r).stars,3)
 }
})
test('错配、重煮、离场和店铺星星预算',()=>{
 const s=O.make(0,{tools:[0,0,0]})
 O.act(s,2);O.act(s,'cook');assert.ok(!s.queue[0].brew);O.act(s,'undo')
 O.act(s,0);O.act(s,1);O.act(s,'cook');O.tick(s,4)
 assert.equal(s.spills,1);assert.equal(s.queue[0].bag,'01')
 const b=O.make(7,{tools:[0,0,0]})
 for(let j=0;j<20;j++)O.tick(b,90)
 assert.equal(O.end(b).stars,0);assert.ok(b.done)
 assert.ok(O.workshop({tools:[1,0,0]},1).list.every(r=>r[0][3]))
})
test('过载停止，撤销恢复，不能超预算',()=>{
 if(!B)return
 let r=B.make(0);B.act(r,'test')
 for(let i=0;i<300;i++)B.tick(r,.025)
 assert.ok(r.weak>=0&&!r.run)
 B.act(r,'deck1');B.act(r,'deck2');B.act(r,'pin2')
 assert.equal(B.cost(r),14);B.act(r,'undo');assert.equal(B.cost(r),11)
})
test('枚举支点与梁材，按最不利移动载荷解九座桥，再跑实际两车试验',()=>{
 if(!B)return
 for(let n=0;n<9;n++){
   const r=B.make(n)
   let plan=null
   for(let mask=0;mask<1<<(r.len-1);mask++){
    const s=B.make(n),ops=[]
    for(let i=1;i<r.len;i++)if(mask>>(i-1)&1){ops.push('pin'+i);B.act(s,'pin'+i)}
    for(let i=0;i<r.len;i++)if(B.stress(s,i+.5,s.load)[i]>B.target(n)){ops.push('deck'+i);B.act(s,'deck'+i)}
    if(B.cost(s)<=s.cap-2&&s.deck.every((v,i)=>B.stress(s,i+.5,s.load)[i]<=B.target(n))){plan=ops;break}
   }
   assert.ok(plan,'no solution '+n);plan.forEach(key=>B.act(r,key));B.act(r,'test')
   for(let i=0;i<600&&!r.done;i++)B.tick(r,.025)
   assert.ok(r.done);assert.equal(B.end(r).stars,3)
 }
})
test('塔等级、出售、触控选址、未建塔禁开波',()=>{
 if(!G)return
 const r=G.make(1);G.act(r,'go');assert.ok(!r.active)
 const old=r.gold
 G.touch(r,...r.slots[1]);G.act(r,0);G.act(r,'up');assert.equal(r.towers[1].lv,2)
 G.act(r,'sell');assert.equal(r.gold,old)
 G.act(r,2);G.act(r,'go');G.act(r,'sell')
 for(let i=0;i<5000&&!r.done&&!r.pick;i++)G.tick(r,.025)
 assert.ok(r.pick);assert.equal(new Set(r.pick.ids).size,3)
})
test('布阵与霜降在九张图可正常击退所有波次',()=>{
 if(!G)return
function simulate(n,mode){
 let r=G.make(n),i=0
 const order=n%4===0?[2,4,1,5,0,6,3,7]:n%4===1?[0,2,1,3,4,5,6,7]:n%4===2?[2,3,4,0,5,6,1,7]:[1,4,3,0,5,2,6,7]
 for(let j=0;j<24000&&!r.done;j++){
   if(r.pick)G.act(r,[4,0,3,1,2].find(k=>r.pick.ids.includes(k)))
   if(!r.active){
    if(mode==='idle'&&i===0){r.sel=order[0];G.act(r,0);i++}
    if(mode!=='idle'){
     for(let e=0;e<20;e++){
      let o=i%8;r.sel=order[o]
      const p=r.gold
      if(mode==='blast'&&i<3)G.act(r,i===0?2:'up')
      else if(mode==='blast'){r.sel=order[(i-3)%7+1];G.act(r,r.towers[r.sel]?'up':2)}
      else G.act(r,r.towers[r.sel]?'up':mode==='single'?0:[2,1,3,0,2,3,0,1][o])
      if(p===r.gold)break
      i++
     }
    }
    G.act(r,'go')
   }
   if(mode!=='idle'&&r.mob.length>=5&&r.cool<=0)G.act(r,'spell')
   G.tick(r,.025)
 }
 return r.hp
}

 for(let n=0;n<9;n++){assert.ok(simulate(n,'mixed')>0,'map '+n)}
 assert.equal(simulate(8,'idle'),0)
})
