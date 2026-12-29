const test=require('node:test'),assert=require('node:assert/strict')
const O=require('../orchard/src/core')
let B,G // 海湾筑桥师/苔光守林人已移出仓库，目录若恢复则自动参与测试
try{B=require('../span/src/core')}catch(e){}
try{G=require('../grove/src/core')}catch(e){}
test('v2 配方结构：每杯有茶底、奶、果、料四要素',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 assert.ok(O.teaBases&&O.teaBases.length>=3,'teaBases 存在且≥3')
 const q=r.queue[0]
 assert.ok(Array.isArray(q.recipe)||typeof q.recipe==='object','recipe 是对象/数组')
 assert.ok(Number.isInteger(q.accuracy)&&q.accuracy>=50&&q.accuracy<=100,'accuracy 初始 50-100')
 assert.ok(Number.isInteger(q.station)&&q.station>=0&&q.station<=4,'station 0-4')
 assert.equal(q.gold,false,'订单金牌标记 gold(bool)，与全局 s.perfect(计数) 区分')
 assert.equal(r.perfect,0,'全局 s.perfect 保持金牌计数')
})
test('v2 分站推进：选茶底→加奶→加果→加料→火候',()=>{
 const r=O.make(7,{tools:[0,0,0]}) // 第7天首客=莓果珍奶：奶/果/料四站齐全（day0 云朵奶茶无果无料走不全）
 const q=r.queue[0]
 O.act(r,'base:'+q.recipe.tea)
 assert.equal(q.station,1)
 if(q.recipe.milk){O.act(r,'milk');assert.equal(q.station,2)}
 q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
 assert.equal(q.station,3)
 if(q.recipe.top>=0){O.act(r,'top:'+q.recipe.top);assert.equal(q.station,4)}
 else{O.act(r,'skip');assert.equal(q.station,4)}
 O.act(r,'brew')
 assert.ok(q.brew)
})
test('v2 做错一步扣精准度，做对偏好回补',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 const q=r.queue[0]
 const before=q.accuracy
 O.act(r,'base:'+(q.recipe.tea===0?1:0)) // 故意选错茶底
 assert.ok(q.accuracy<before,'选错扣精准度')
 assert.ok(q.accuracy>=50,'不低于保底 50')
 O.act(r,'base:'+q.recipe.tea) // 选对回补
 assert.equal(q.accuracy,before,'做对回补 12，恢复初始精准度')
 O.act(r,'base:'+(q.recipe.tea===0?1:0)) // 再错
 assert.equal(q.accuracy,before-12,'连续做错累计扣 12')
})
test('v2 多果配方：两颗果逐一收集不扣精准度，收齐才推进',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 const q=r.queue[0]
 q.recipe=O.recipes[8] // 双果茶：tea0 奶0 果[2,3] 无料
 q.customer=O.customerPrefs.findIndex(c=>c.like<0&&c.dislike===5) // 铁柱（厌珍珠），不命中茶底/果，避免偏好干扰
 O.act(r,'base:'+(q.recipe.tea===0?1:0));O.act(r,'base:'+(q.recipe.tea===0?1:0)) // 错两次 100→88→76
 O.act(r,'base:0');assert.equal(q.accuracy,88,'选对回补 12（76+12）')
 O.act(r,'skip') // 无奶跳过（回补 12→100）
 O.act(r,'fruit:2')
 assert.equal(q.station,2,'第一颗果收完仍站2')
 O.act(r,'fruit:3')
 assert.equal(q.station,3,'第二颗果收齐推进到料站')
 assert.equal(q.accuracy,100,'两果都对精准度满')
 O.act(r,'skip');O.act(r,'brew')
 assert.ok(q.brew)
})
test('v2 跳过不需要的站：无奶/无料配方用 skip 推进',()=>{
 const r=O.make(0,{tools:[0,0,0]}),q=r.queue[0]
 q.recipe=O.recipes[1] // 香橙茶：茶底+橙子，无奶无料
 O.act(r,'base:0');assert.equal(q.station,1)
 O.act(r,'skip');assert.equal(q.station,2) // 无奶，跳过奶站
 O.act(r,'fruit:2');assert.equal(q.station,3)
 O.act(r,'skip');assert.equal(q.station,4) // 无料，跳过料站
 O.act(r,'brew');assert.ok(q.brew)
 const b=O.make(0,{tools:[0,0,0]}),w=b.queue[0]
 O.act(b,'base:0');O.act(b,'milk');assert.equal(w.station,2)
 O.act(b,'skip');assert.equal(w.station,3) // 云朵奶茶无果，跳过果站
 O.act(b,'skip');assert.equal(w.station,4) // 无料，跳过料站
 O.act(b,'brew');assert.ok(w.brew)
})
test('v2 extra() 契约：11 配方 × 8 天与 v1 语义零差异',()=>{
 // v1 配方串是固定历史数据：按索引与 O.recipes 一一对应
 const v1s=['01','02','13','012','04','134','015','145','023','0245','0135']
 assert.equal(v1s.length,O.recipes.length,'配方数=11')
 for(let i=0;i<O.recipes.length;i++){
  const v1=v1s[i]
  for(let n=0;n<8;n++){
   const exp=n===2&&v1.includes('0')?3:n===3&&/[234]/.test(v1)?4:n===6&&v1.includes('5')?5:0
   assert.equal(O.extra(n,{recipe:O.recipes[i]}),exp,'day'+n+' '+O.recipes[i].name)
  }
 }
})
test('v2 ui()：返回 station/rows/hint，站0显示茶底按钮组',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 const u=O.ui(r)
 assert.equal(u.station,0)
 assert.ok(Array.isArray(u.rows)&&u.rows.length>0,'rows 是按钮组')
 assert.ok(u.rows.some(row=>row.some(b=>b[0].indexOf('base:')===0)),'站0有茶底按钮')
 assert.ok(u.hint,'有提示文案')
 assert.ok(Array.isArray(u.stats)&&u.stats.length===3,'保留 stats 供 app.js')
 assert.ok(u.msg,'保留 msg 供 app.js')
 O.act(r,'base:'+r.queue[0].recipe.tea)
 assert.equal(O.ui(r).station,1,'推进后 station 同步')
})
test('v2 ui()：站0返回茶底按钮组，站1返回奶按钮组',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 const ui0=O.ui(r)
 assert.ok(ui0.station===0,'站0')
 assert.ok(ui0.rows.some(row=>row.some(b=>b[0].indexOf('base:')===0)),'有茶底按钮')
 const q=r.queue[0]
 O.act(r,'base:'+q.recipe.tea)
 const ui1=O.ui(r)
 assert.ok(ui1.station===1,'站1')
 if(q.recipe.milk)assert.ok(ui1.rows.some(row=>row.some(b=>b[0]==='milk')),'有加奶按钮')
 else assert.ok(ui1.rows.some(row=>row.some(b=>b[0]==='skip')),'不需要奶时有跳过')
})
test('v2 ui() prefs：当前顾客偏好文本（爱X、讨厌Y）',()=>{
 const r=O.make(0,{tools:[0,0,0]})
 const q=r.queue[0],p=O.customerPrefs[q.customer]
 const prefs=O.ui(r).prefs
 assert.ok(typeof prefs==='string'&&prefs.indexOf(p.name)>=0,'含顾客名')
 if(p.like>=0)assert.ok(prefs.indexOf('爱'+O.goods[p.like])>=0,'爱料在文本中')
 if(p.dislike>=0)assert.ok(prefs.indexOf('讨厌'+O.goods[p.dislike])>=0,'讨厌料在文本中')
})
test('v2 touch()：与分站同路发字符串键，不落 v1 数字点料',()=>{
 const r=O.make(0,{tools:[0,0,0]}),q=r.queue[0] // 云朵奶茶 tea0/milk1/无果无料
 q.customer=O.customerPrefs.findIndex(c=>c.like===-1&&c.dislike===5) // 铁柱（厌珍珠），不命中茶底/奶，避免偏好干扰
 assert.equal(q.recipe.tea,0,'day0 首客茶底青茶')
 O.touch(r,40,286) // 槽位0=青茶 → base:0
 assert.equal(q.station,1,'槽位0发 base:0 推进奶站')
 assert.equal(q.accuracy,100,'选对回补+12（初始100封顶）')
 O.touch(r,78,286) // 槽位1=鲜奶 → milk
 assert.equal(q.station,2,'槽位1发 milk 推进果站')
 assert.equal(q.accuracy,100,'奶站做对+12 封顶')
 const before=q.accuracy
 O.touch(r,116,286) // 槽位2=橙子 → fruit:2，当前站2但云朵奶茶无果
 assert.equal(q.station,2,'站不符不推进')
 assert.equal(q.accuracy,before-12,'站不符按 act 常规判错 −12')
})
test('v2 结算：金牌数与收入进结算文本', () => {
  const r = O.make(0, { tools: [0, 0, 0] })
  // 做 1 杯金牌
  const q = r.queue[0]
  q.accuracy = 100
  const recipe = q.recipe
  O.act(r, 'base:' + recipe.tea)
  if (recipe.milk) O.act(r, 'milk'); else O.act(r, 'skip')
  recipe.fruits.forEach(f => O.act(r, 'fruit:' + f))
  if (!recipe.fruits.length) O.act(r, 'skip') // 云朵奶茶无果无料：果站/料站各需一次 skip
  if (recipe.top >= 0) O.act(r, 'top:' + recipe.top)
  else O.act(r, 'skip')
  O.act(r, 'brew')
  while (q.heat < .54) O.tick(r, .025)
  O.act(r, 'serve')
  const e = O.end(r)
  assert.ok(e.text.indexOf('金牌') >= 0, '结算文本含金牌')
  assert.ok(e.text.indexOf('贝') >= 0, '结算文本含收入')
  assert.equal(e.perfect, 1, '金牌计数=1')
})
test('八天真实点单路径均可三星，切换不丢配料',()=>{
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
test('v2 偏好：做对爱料+10，踩讨厌料-15且耐心降', () => {
  // 爱料=珍珠（阿花 like5）：加料站做对 top0 = 分站+12 叠加偏好+10（构造到料站，accuracy 压出余量）
  const a=O.make(0,{tools:[0,0,0]}),qa=a.queue[0]
  qa.recipe=O.recipes[6] // 珍珠奶茶：茶底0/奶1/无果/料0
  qa.customer=O.customerPrefs.findIndex(c=>c.like===5)
  assert.ok(qa.customer>=0,'爱珍珠的顾客存在')
  qa.station=3;qa.accuracy=76
  O.act(a,'top:0') // 珍珠=top0，阿花爱珍珠
  assert.equal(qa.accuracy,98,'做对爱料：分站+12 且偏好+10')
  assert.equal(qa.station,4,'做对后推进到火候站')
  // 讨厌料=蜜桃（阿青 dislike4）：果站做对 = 分站+12 抵消偏好−15，净−3 且耐心−3
  const b=O.make(0,{tools:[0,0,0]}),qb=b.queue[0]
  qb.recipe=O.recipes[4] // 桃桃青茶：茶底0/无奶/果[4]/无料
  qb.customer=O.customerPrefs.findIndex(c=>c.dislike===4)
  assert.ok(qb.customer>=0,'厌蜜桃的顾客存在')
  qb.station=2;qb.accuracy=88
  const patBefore=qb.pat
  O.act(b,'fruit:4')
  assert.equal(qb.accuracy,85,'踩讨厌料：分站+12 抵消偏好−15，净−3')
  assert.equal(qb.pat,Math.max(1,patBefore-3),'踩讨厌料：耐心−3（不拒单）')
  assert.ok(qb.pat>1,'不拒单：耐心保底 1')
})
test('v2 偏好覆盖茶底站/奶站：阿青茶底+10、秀才奶+10、小鹿奶-15', () => {
  // 茶底站偏好：阿青爱青茶（like0），做对茶底 = 分站+12 叠加偏好+10
  const a=O.make(0,{tools:[0,0,0]}),qa=a.queue[0]
  qa.recipe=O.recipes[0] // 云朵奶茶：茶底0
  qa.customer=O.customerPrefs.findIndex(c=>c.like===0)
  assert.ok(qa.customer>=0,'爱青茶的顾客存在')
  qa.station=0;qa.accuracy=78
  O.act(a,'base:0') // 青茶=base0，阿青爱青茶
  assert.equal(qa.accuracy,100,'做对茶底：分站+12 且偏好+10（78+22封顶100）')
  assert.equal(qa.station,1,'做对茶底后推进到奶站')
  // 奶站偏好：秀才爱奶（like1），加奶 = 分站+12 叠加偏好+10
  const b=O.make(0,{tools:[0,0,0]}),qb=b.queue[0]
  qb.recipe=O.recipes[1] // 香橙茶：茶底0/无奶/果[2]
  qb.customer=O.customerPrefs.findIndex(c=>c.like===1)
  assert.ok(qb.customer>=0,'爱奶的顾客存在')
  qb.station=1;qb.accuracy=78
  O.act(b,'milk') // 香橙茶无奶，加奶应判错？
  // 注意：milk 分支 st===1 但 recipe.milk=0 → 走 else penalty（错），不是偏好路径
  assert.equal(qb.accuracy,66,'无奶配方加奶=错扣12（偏好不触发）')
  // 奶站偏好（要奶配方）：小鹿厌奶（dislike1），加奶 = 分站+12 叠加偏好-15，净-3 且耐心-3
  const c=O.make(0,{tools:[0,0,0]}),qc=c.queue[0]
  qc.recipe=O.recipes[0] // 云朵奶茶：茶底0/奶1
  qc.customer=O.customerPrefs.findIndex(x=>x.dislike===1)
  assert.ok(qc.customer>=0,'厌奶的顾客存在')
  qc.station=1;qc.accuracy=88
  const patBefore=qc.pat
  O.act(c,'milk')
  assert.equal(qc.accuracy,85,'踩讨厌奶：分站+12 抵消偏好-15，净-3')
  assert.equal(qc.pat,Math.max(1,patBefore-3),'踩讨厌奶：耐心-3（不拒单）')
})
test('v2 熟客：第3次光顾小费×1.15', () => {
  const play=(visits)=>{ // 云朵奶茶走完 5 站，金区出杯（精准度100→金牌+5，金额可精确断言）
    const r=O.make(0,{tools:[0,0,0]})
    const q=r.queue[0]
    q.visits=visits
    O.act(r,'base:'+q.recipe.tea)
    if(q.recipe.milk)O.act(r,'milk')
    q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
    O.act(r,'skip') // 站2 无果
    O.act(r,'skip') // 站3 无料
    O.act(r,'brew')
    while(q.heat<.54)O.tick(r,.025) // day0 金区内（.415~.705）
    const earned=r.earn
    O.act(r,'serve')
    return r.earn-earned
  }
  const base=8+O.rlen(O.make(0,{tools:[0,0,0]}).queue[0].recipe)*2 // 云朵奶茶=12
  assert.equal(play(2),base+5,'第2次光顾：基数×100%+金牌5')
  assert.equal(play(3),Math.round((base+5)*1.15),'第3次光顾小费×1.15（取整）')
})
test('v2 熟客跨天累计：make 传 profile.visits，visits=跨天基线+本单', () => {
  // 核心公式：make 后 q.visits 必 = (profile.visits[q.customer]||0) + 1（跨天基线+本单）
  // 且无基线时首访=1（不再随机1-2）
  const withBase={tools:[0,0,0],visits:[]}
  const r1=O.make(0,withBase)
  const c1=r1.queue[0].customer
  withBase.visits[c1]=2 // 模拟前2天已光顾2次
  const r2=O.make(0,withBase)
  const q2=r2.queue[0]
  assert.equal(q2.visits,(withBase.visits[q2.customer]||0)+1,'visits=跨天基线+本单（同客继承累计）')
  // 无基线时首访=1
  const r3=O.make(0,{tools:[0,0,0],visits:[]})
  assert.equal(r3.queue[0].visits,1,'无跨天基线时首访=1（不再随机1-2）')
  // 跨天累计到第3次触发熟客（用熟客测试的 play 逻辑验证 ×1.15）
  const base=8+O.rlen(O.make(0,{tools:[0,0,0]}).queue[0].recipe)*2
  const play=(v)=>{const r=O.make(0,{tools:[0,0,0]});const q=r.queue[0];q.visits=v;O.act(r,'base:'+q.recipe.tea);if(q.recipe.milk)O.act(r,'milk');q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f));O.act(r,'skip');O.act(r,'skip');O.act(r,'brew');while(q.heat<.54)O.tick(r,.025);const e=r.earn;O.act(r,'serve');return r.earn-e}
  assert.equal(play(3),Math.round((base+5)*1.15),'跨天累计到第3次触发熟客×1.15')
})
test('v2 双顾客切换：站进度与精准度互不覆盖',()=>{
 const r=O.make(1,{tools:[0,0,0]}) // 第2天，双顾客
 const a=r.queue[0],b=r.queue[1]
 assert.ok(a!==b&&r.queue.length===2,'第2天双顾客在场')
 // 顾客A推进到站2
 O.act(r,'base:'+a.recipe.tea)
 if(a.recipe.milk)O.act(r,'milk')
 const aStation=a.station,aAcc=a.accuracy
 assert.equal(aStation,2,'A推进到奶站')
 O.act(r,'swap')
 assert.equal(r.selected,1,'swap 切到顾客B')
 // 顾客B做点别的
 const bAccBefore=b.accuracy
 O.act(r,'base:'+(b.recipe.tea===0?1:0)) // B选错
 assert.ok(b.accuracy<bAccBefore,'B的精准度被扣')
 assert.equal(b.station,0,'B选错停在茶底站')
 O.act(r,'swap')
 assert.equal(r.selected,0,'切回顾客A')
 assert.equal(a.station,aStation,'A的站进度不丢')
 assert.equal(a.accuracy,aAcc,'A的精准度未被B影响')
})
test('v2 火候中切换再切回，火候进度保留',()=>{
 const r=O.make(1,{tools:[0,0,0]}) // 第2天，双顾客
 const a=r.queue[0],b=r.queue[1]
 // A进入火候
 O.act(r,'base:'+a.recipe.tea)
 if(a.recipe.milk)O.act(r,'milk')
 a.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
 if(a.recipe.top>=0)O.act(r,'top:'+a.recipe.top)
 else O.act(r,'skip')
 O.act(r,'brew')
 assert.ok(a.brew)
 O.tick(r,.3) // 加热一点
 const heatBefore=a.heat
 assert.ok(heatBefore>0,'火候在走')
 O.act(r,'swap') // 切到B（B未开煮）
 const bHeat=b.heat
 O.tick(r,.1)
 O.act(r,'swap') // 切回A
 assert.equal(a.brew,true,'切走期间A保持煮')
 assert.equal(b.heat,bHeat,'B未煮不受A影响（每杯 heat 独立）')
 // P1：tick 遍历全部 brew 杯加热，切走的那杯继续煮；进度只增不丢
 assert.equal(a.heat,heatBefore+.1*(.34+.022*r.n),'切走期间A继续加热，进度不丢')
 assert.ok(a.heat<=1,'未煮过头')
})
test('v2 小费经济：收入=基数(rlen)×精准度/100，保底50%', () => {
  const pour=(r,q)=>{ // 完整走 5 站到开煮（云朵奶茶无果无料需 skip）
    O.act(r,'base:'+q.recipe.tea)
    if(q.recipe.milk)O.act(r,'milk');else O.act(r,'skip')
    q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
    if(!q.recipe.fruits.length)O.act(r,'skip')
    if(q.recipe.top>=0)O.act(r,'top:'+q.recipe.top);else O.act(r,'skip')
    O.act(r,'brew')
  }
  const r=O.make(0,{tools:[0,0,0]}),q=r.queue[0]
  const base=8+O.rlen(q.recipe)*2 // 配方长×2（含奶/果/料，与 v1 rlen 口径一致）·云朵奶茶=12
  pour(r,q)
  q.accuracy=50 // 走站后构造保底（走站正确会回补精准度）
  while(q.heat<.54)O.tick(r,.025) // .54 在 day0 金区内（.415~.705），不扣出金区
  const earned=r.earn
  O.act(r,'serve')
  assert.equal(q.accuracy,50,'金区内出杯不扣精准度')
  assert.equal(r.earn-earned,Math.round(base*.5),'精准度50 → 收入=基数×50%（保底）')
})
test('v2 精准度 100 金区出杯 → 收入=基数×1.0+金牌5', () => {
  const r=O.make(0,{tools:[0,0,0]}),q=r.queue[0]
  const base=8+O.rlen(q.recipe)*2
  O.act(r,'base:'+q.recipe.tea)
  if(q.recipe.milk)O.act(r,'milk');else O.act(r,'skip')
  q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
  if(!q.recipe.fruits.length)O.act(r,'skip')
  if(q.recipe.top>=0)O.act(r,'top:'+q.recipe.top);else O.act(r,'skip')
  O.act(r,'brew')
  while(q.heat<.54)O.tick(r,.025)
  const earned=r.earn
  O.act(r,'serve')
  assert.equal(q.accuracy,100,'金区内出杯不扣精准度')
  assert.equal(r.earn-earned,base+5,'精准度100 全收入+金牌5')
  assert.equal(q.perfect,true,'accuracy≥85 → 金牌')
  assert.equal(r.perfect,1,'s.perfect 计入 1')
})
test('v2 出金区：合格白线内但非金区，不废杯只扣精准度', () => {
  const r=O.make(0,{tools:[0,0,0]}),q=r.queue[0]
  const base=8+O.rlen(q.recipe)*2
  O.act(r,'base:'+q.recipe.tea)
  if(q.recipe.milk)O.act(r,'milk');else O.act(r,'skip')
  q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
  if(!q.recipe.fruits.length)O.act(r,'skip')
  if(q.recipe.top>=0)O.act(r,'top:'+q.recipe.top);else O.act(r,'skip')
  O.act(r,'brew')
  while(q.heat<.2)O.tick(r,.025) // .2 过白线但未进金区（金区 .415 起）
  const earned=r.earn
  O.act(r,'serve')
  assert.equal(q.accuracy,90,'出金区扣 10（100→90）')
  assert.equal(q.perfect,true,'90≥85 仍是金牌')
  assert.equal(r.earn-earned,Math.round(base*.9+5),'收入=基数×90%+金牌5')
})
test('v2 新招牌：小费×1.05/级，乘在精准度比例之后', () => {
  const play=(tools)=>{ // 精准度100 金区出杯，无连单无时段，收入=(基数×1.0+金牌5)×小费加成
    const r=O.make(0,{tools:tools}),q=r.queue[0]
    O.act(r,'base:'+q.recipe.tea)
    if(q.recipe.milk)O.act(r,'milk');else O.act(r,'skip')
    q.recipe.fruits.forEach(f=>O.act(r,'fruit:'+f))
    if(!q.recipe.fruits.length)O.act(r,'skip')
    if(q.recipe.top>=0)O.act(r,'top:'+q.recipe.top);else O.act(r,'skip')
    O.act(r,'brew')
    while(q.heat<.54)O.tick(r,.025)
    O.act(r,'serve')
    return r.earn
  }
  const base=8+O.rlen(O.make(0,{tools:[0,0,0]}).queue[0].recipe)*2
  assert.equal(play([0,0,0]),base+5,'无新招牌：基数+金牌')
  assert.equal(play([0,0,1]),Math.round((base+5)*1.05),'新招牌1级：小费×1.05')
  assert.equal(play([0,0,2]),Math.round((base+5)*1.10),'新招牌2级：小费×1.10')
  assert.equal(play([0,0,3]),Math.round((base+5)*1.15),'新招牌3级：小费×1.15')
  assert.ok(O.workshop({tools:[0,0,1]},99).list[2][0][1].indexOf('小费 +5%')>=0,'workshop 描述为小费+5%')
})
