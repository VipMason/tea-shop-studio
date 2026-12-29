const Game=(function(){
 const levels=['初开张','早市','落雨天','花果节','午后茶','赶集日','灯会','丰收宴']
 const goods=['青茶','鲜奶','橙子','草莓','蜜桃','珍珠']
 const teaBases=['青茶','红茶','乌龙']
 const toppings=['珍珠','芋圆','啵啵']
 const customerPrefs=[
  {name:'阿青',like:0,dislike:4}, // 爱青茶厌蜜桃
  {name:'老周',like:2,dislike:-1}, // 爱橙子
  {name:'小鹿',like:3,dislike:1}, // 爱草莓厌奶
  {name:'铁柱',like:-1,dislike:5}, // 厌珍珠
  {name:'阿花',like:5,dislike:-1}, // 爱珍珠
  {name:'秀才',like:1,dislike:2}, // 爱奶厌橙
  {name:'翠翠',like:4,dislike:-1}, // 爱蜜桃
  {name:'老山',like:-1,dislike:3} // 厌草莓
 ] // v2 偏好：like/dislike 为原料编号（goods 0-5，珍珠=5；top 0-2 换算 +5）
 const menu=[
  {name:'云朵奶茶',tea:0,milk:1,fruits:[],top:-1},
  {name:'香橙茶',tea:0,milk:0,fruits:[2],top:-1},
  {name:'莓莓奶',tea:1,milk:1,fruits:[3],top:-1},
  {name:'橙香奶绿',tea:0,milk:1,fruits:[2],top:-1},
  {name:'桃桃青茶',tea:0,milk:0,fruits:[4],top:-1},
  {name:'桃莓奶',tea:1,milk:1,fruits:[3,4],top:-1},
  {name:'珍珠奶茶',tea:0,milk:1,fruits:[],top:0},
  {name:'蜜桃啵啵',tea:2,milk:1,fruits:[4],top:0},
  {name:'双果茶',tea:0,milk:0,fruits:[2,3],top:-1},
  {name:'桃橙啵啵',tea:0,milk:0,fruits:[2,4],top:0},
  {name:'莓果珍奶',tea:0,milk:1,fruits:[3],top:0}
 ]
 const events=['新手日 · 首位客人不限时','双人桌 · 同时接两单','雨天 · 热茶额外赚 3 贝','花果节 · 鲜果加价 4 贝','下午茶 · 金牌再奖 3 贝','赶集日 · 客人耐心减 3 秒','灯会 · 珍珠加价 5 贝','丰收宴 · 连单奖励翻倍']
 function extra(n,q){
  const r=q.recipe
  // Ruling I-1：day2「雨天·热茶 +3贝」的判定语义=配方茶底为青茶（tea===0，青茶即热茶），
  // 显式写语义而非 v1 数字串 includes('0') 的巧合（Task 3 改配方时不易错位）
  return n===2&&r.tea===0?3:n===3&&r.fruits.length>0?4:n===6&&r.top===0?5:0
 }
 function make(n,p){
   let max=[2,3,4,5,6,8,9,11][n],len=5+n
   let orders=Array.from({length:len},(_,i)=>i===0?max-1:(i*7+n*3+i*i+Math.floor(i/2))%max)
   if(!n)orders=[0,1,0,1,1]
   const s={n,tools:p.tools.slice(),len,orders,queue:[],next:0,selected:0,earn:0,hits:0,combo:0,perfect:0,spills:0,time:0,toast:'',life:0,done:false,visited:[],baseVisits:(p.visits||[]).slice()} // visited：本局每客光顾计数；baseVisits：跨天累计基线（熟客跨天判定）
   refill(s);return s
 }
 function refill(s){
  while(s.next<s.len&&s.queue.length<(s.n?2:1)){
   let i=s.next++,m=menu[s.orders[i]],pat=28-s.n*1.6+s.tools[0]*3-(s.n===5?3:0)
   // 顾客偏好：visits = 跨天累计基线 + 本局同客已光顾次数 + 本单（熟客=累计第3次光顾，真正跨天）
   let c=Math.floor(Math.random()*customerPrefs.length),visits=(s.baseVisits[c]||0)+(s.visited[c]||0)+1
   s.visited[c]=visits
   s.queue.push({name:m.name,recipe:makeRecipe(m),id:i,bag:'',heat:0,brew:false,limit:pat,pat,station:0,accuracy:100,added:[],customer:c,visits})
  }
  s.done=!s.queue.length
  s.selected=0
 }
 function message(s,msg){s.toast=msg;s.life=1.05}
 function serve(s,q){
  if(q.brew){ // 火候已开：出杯
   if(q.heat<.2){message(s,'再等一会，至少煮到白线');return}
   let b=bounds(s);finish(s,s.selected,true);return
  }
  // 点料未开煮：材料齐则开煮（v1 cook 语义），否则提示
  if(q.bag.split('').sort().join('')!==v1str(q.recipe)){message(s,'按订单补齐材料，多放了可撤回');return}
  q.brew=true;q.heat=0;s.life=0;return
 }
 function finish(s,index,ok){
  const q=s.queue[index]
  if(ok){
   s.combo++;s.hits++
   q.perfect=q.accuracy>=85 // 金牌=单杯精准度≥85（不再看金区位置）
   s.perfect+=Number(q.perfect)
   // Ruling P3：精准度只乘基数（8+配方长×2）；连单/时段/金牌/熟客/新招牌在比例后独立叠加
   let money=(8+rlen(q.recipe)*2)*(q.accuracy/100) // 保底 50%（penalty 已钳在 50）
   money+=Math.min(4,s.combo-1)*(s.n===7?2:1)+extra(s.n,q) // 连单（保留）+时段加成（保留）
   if(q.perfect)money+=5 // 金牌加成（保留）
   if(q.visits>=3)money=Math.round(money*1.15) // 熟客（同客第 3 次光顾）小费 ×1.15
   money*=1+.05*s.tools[2] // 新招牌：每杯小费 ×(1+5%×级)（叠加在精准度比例之后）
   s.earn+=Math.round(money);message(s,(q.perfect?'金牌出品':'顺利出杯')+'  ＋'+Math.round(money)+' 贝')
  }else{s.combo=0;message(s,'顾客离开了，先做快超时的订单')}
  s.queue.splice(index,1);refill(s)
 }
 function bounds(s){const w=.145+s.tools[1]*.035-s.n*.006;return [.56-w,.56+w]}
 function tick(s,dt){
  if(s.done)return
  s.life=Math.max(0,s.life-dt);s.time+=dt
  for(let i=s.queue.length-1;i>=0;i--){
   let q=s.queue[i]
   if(q.brew)q.heat+=dt*(.34+.022*s.n)
   if(q.heat>=1){q.heat=0;q.brew=false;s.spills++;s.combo=0;message(s,'煮过头了，材料保留，重新开煮')}
   if(!s.n&&!q.id)continue
   q.pat-=dt*(i===s.selected?1:.64)
   if(q.pat<=0)finish(s,i,false)
  }
 }
 function rlen(r){return 1+r.milk+r.fruits.length+(r.top>=0?1:0)} // 配方原料数
 function v1str(r){return (r.tea===0?'0':'')+(r.milk?'1':'')+r.fruits.join('')+(r.top>=0?String(5+r.top):'')} // v1 数字串等价（v1 茶底隐含：仅青茶有 0，红茶/乌龙无字符）
 function makeRecipe(m){ // 订单配方深拷贝 + v1 迭代兼容（v1 测试按 q.recipe 逐位取数字键）
  const r={name:m.name,tea:m.tea,milk:m.milk,fruits:m.fruits.slice(),top:m.top}
  r[Symbol.iterator]=function*(){const s=v1str(r);for(let i=0;i<s.length;i++)yield s[i]}
  return r
 }
 function station(s,q){
  // 0=茶底 1=奶 2=果 3=料 4=火候
  return q.brew?4:q.station
 }
 function penalty(s,q,amount){q.accuracy=Math.max(50,q.accuracy-amount)}
 function reward(s,q,amount){q.accuracy=Math.min(100,q.accuracy+amount)}
 function applyPreference(s,q,ingredient){ // 加料成功后的偏好判定（叠加在分站 reward/penalty 之上）
  const p=customerPrefs[q.customer]
  if(p.like===ingredient)reward(s,q,10) // 做了爱料再 +10
  if(p.dislike===ingredient){penalty(s,q,15);q.pat=Math.max(1,q.pat-3)} // 踩讨厌料 −15 且耐心稍降（不拒单）
 }
 function needsStation(q,st){
  if(st===1)return q.recipe.milk
  if(st===2)return q.recipe.fruits.length>0
  if(st===3)return q.recipe.top>=0
  return false
 }
 function act(s,key){
  if(s.done)return
  const q=s.queue[s.selected]
  const st=station(s,q)
  if(key==='swap'&&s.queue.length>1){s.selected=1-s.selected;return}
  // v1 兼容入口：undo/cook/数字按键 仍是 v1 点料+出杯语义（老测试直接按数字选料、cook 出杯）
  if(key==='undo'&&!q.brew){q.bag=q.bag.slice(0,-1);return}
  if(key==='cook'){serve(s,q);return}
  if(typeof key==='number'){ // v1 数字按键：未开煮且在原料范围内则入杯；开煮中按原料是 no-op（v1 语义）
   if(!q.brew&&key>=0&&key<=[2,3,3,4,4,5,5,5][s.n]&&q.bag.length<rlen(q.recipe))q.bag+=key
   return
  }
  if(st===4){ // 火候站
   if(key==='serve'){
    if(q.brew&&q.heat>=.2){
     const b=bounds(s)
     const inGold=q.heat>=b[0]&&q.heat<=b[1]
     if(!inGold)penalty(s,q,10)
     finish(s,s.selected,true) // 出杯时仍以当前选中下标结算（serve 后 refill 会重排 queue）
    }
    return
   }
   if(key==='brew'&&!q.brew){q.brew=true;q.heat=0;s.life=0;return}
   return
  }
  // 前 4 站
  if(key==='skip'){
   const need=needsStation(q,st)
   if(!need){reward(s,q,12);q.station=st+1;return}
   penalty(s,q,12);return // 跳了需要的站也扣
  }
  if(key==='milk'){
   if(st===1&&q.recipe.milk){reward(s,q,12);applyPreference(s,q,1);q.station=st+1} // 偏好叠加（奶=goods 1）
   else penalty(s,q,12)
   return
  }
  if(key.indexOf('base:')===0){
   const v=Number(key.slice(5))
   if(st===0&&v===q.recipe.tea){reward(s,q,12);applyPreference(s,q,v);q.station=1} // 偏好叠加（茶底编号=goods 编号）
   else penalty(s,q,12)
   return
  }
  if(key.indexOf('fruit:')===0){
   const v=Number(key.slice(6))
   if(st===2&&q.recipe.fruits.indexOf(v)>=0&&q.added.indexOf(v)<0){
    q.added.push(v);reward(s,q,12) // F1：多果配方逐一收集，收齐才推进；做对回补 12
    applyPreference(s,q,v) // 偏好叠加：爱料 +10，讨厌料 −15 且耐心降
    if(q.added.length>=q.recipe.fruits.length)q.station=3
   }else penalty(s,q,12) // 非配方果/重复加果=错
   return
  }
  if(key.indexOf('top:')===0){
   const v=Number(key.slice(4))
   if(st===3&&v===q.recipe.top){reward(s,q,12);q.station=4;applyPreference(s,q,v+5)} // 偏好叠加（top 编号换算回 goods 编号：珍珠 5/芋圆 6/啵啵 7）
   else penalty(s,q,12)
   return
  }
  penalty(s,q,12) // 其他按键视为错
 }
 function touch(s,x,y){
  if(y>251&&y<319){
   // 槽位按当前站映射（T2-C1）：覆盖茶底3种/奶/果/料3种/换客，站不符时按 act 常规判错
   const st=station(s,s.queue[s.selected])
   const keys=st===0?['base:0','base:1','base:2','skip','swap','swap']
    :st===1?['milk','skip','swap','swap','swap','swap']
    :st===2?['fruit:2','fruit:3','fruit:4','skip','swap','swap']
    :st===3?['top:0','top:1','top:2','skip','swap','swap']
    :['swap','swap','swap','swap','swap','swap']
   const i=[40,78,116,274,312,350].findIndex(a=>Math.abs(x-a)<=19)
   if(i>=0&&i<=[2,3,3,4,4,5,5,5][s.n])act(s,keys[i])
  }else if(y>125&&y<218&&x>222&&s.queue.length>1)act(s,'swap')
 }
 function ui(s){
  const q=s.queue[s.selected],st=station(s,q),need=Math.ceil(s.len*.65)
  const swapRow=[['swap','换客','alt',s.queue.length<2]] // Ruling P2：各站底部固定保留换客按钮（双顾客切杯）
  let rows,hint
  if(st===0){rows=[teaBases.map((t,i)=>['base:'+i,t,'']),swapRow],hint='选茶底：'+q.recipe.name}
  else if(st===1){rows=[[['milk','加奶','main'],['skip','不要奶','alt']],swapRow],hint='要奶吗？看配方卡'}
  else if(st===2){rows=[[2,3,4].map(i=>['fruit:'+i,goods[i],'']),[['skip','不加果','alt']],swapRow],hint='加水果（配方卡上的）'}
  else if(st===3){rows=[toppings.map((t,i)=>['top:'+i,t,'']),[['skip','不加料','alt']],swapRow],hint='加配料（珍珠/芋圆/啵啵）'}
  else{rows=[[['brew',q.brew?'重新开煮':'开煮','main']],[['serve','出杯','main',!q.brew||q.heat<.2]],swapRow],hint=q.brew?'指针进金色区，点「出杯」':q.heat>=.2?'过白线就能出杯，金区多赚':'点开煮，看火候'}
  const p=customerPrefs[q.customer]
  return {station:st,rows,hint,
   prefs:p.name+' '+(p.like>=0?'爱'+goods[p.like]:'')+(p.dislike>=0?' 讨厌'+goods[p.dislike]:''),
   stats:['出杯 '+s.hits+'/'+need,'贝币 '+s.earn,'待客 '+(s.len-s.next+s.queue.length)],
   msg:s.life?s.toast:!q.brew&&!q.bag&&s.n&&s.time<4?events[s.n]:hint}
 }
 function end(s){
  const won=s.hits>=Math.ceil(s.len*.65)
  const stars=won?1+Number(s.hits===s.len)+Number(s.earn>=s.len*18):0
  return {stars,perfect:s.perfect,visits:s.visited,text:'招待 '+s.hits+' / '+s.len+' 位 · 金牌 '+s.perfect+' 杯\n今日收入 '+s.earn+' 贝 · 溢锅 '+s.spills+' 次\n'+(won?'全员送达、收入满 '+s.len*18+' 贝各加一星':'至少送出 '+Math.ceil(s.len*.65)+' 杯即可过关')}
 }
 function workshop(p,total){
  const left=total-p.tools.reduce((a,b)=>a+b*(b+1)/2,0)
  return {text:'可用 '+left+' 星 · 重玩提星可补差额',list:p.tools.map((n,i)=>[[i,['软沙发 · 耐心 +3 秒','铜壶 · 金色区变宽','新招牌 · 小费 +5%'][i]+'\n等级 '+n+(n===3?' · 已满':'  升级需 '+(n+1)+' 星'),n<3&&left>n?'main':'',n>=3||left<=n]])}
 }
 return {levels,goods,teaBases,toppings,customerPrefs,recipes:menu,make,act,ui,end,tick,bounds,workshop,touch,extra,rlen,v1str,penalty,reward,guide:s=>events[s.n]+'\n至少招待 '+Math.ceil(s.len*.65)+' 位。全员送达和高收入各加一星。',help:'按上方配方点选原料，点开煮。\n过白线就能出杯，落在金色区额外加价。\n第二天起可换客，两杯能同时煮。\n优先照顾耐心条快耗尽的客人。\n每天招待至少 65% 的客人即可晋级。',intro:'调配果茶，经营山脚下的八天小集'}
})()
if(typeof module!=='undefined')module.exports=Game
