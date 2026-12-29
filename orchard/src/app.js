(async function(){
 const $=s=>document.querySelector(s),keys=$('#keys'),sheet=$('aside')
 let profile={stars:[],tools:[0,0,0],visits:[]},s,home=true,locked=true,clock=0,prev=0,signature=''
 const count=Game.levels.length,total=()=>profile.stars.reduce((a,b)=>a+b,0)
 function unlock(){let n=0;while(n<count-1&&profile.stars[n])n++;return n}
 function rows(box,list,cb,activeRow){
   box.textContent=''
   list.forEach((row,i)=>{
    const d=document.createElement('div');d.className='row'+(i===activeRow?' active':'')
    row.forEach(entry=>{
      let [id,txt,style,off]=entry,b=document.createElement('button')
      b.textContent=txt;b.disabled=!!off;b.className=style||'';b.dataset.key=id
      b.addEventListener('click',()=>{Store.tap();cb(id)})
      d.appendChild(b)
    })
    box.appendChild(d)
   })
 }
 function resize(){
  fit();view.k=Math.min(1,H/390);view.x=(390-390*view.k)*.5;view.y=(H-390*view.k)*.5
 }
 const view={k:1,x:0,y:0}
 function close(){sheet.hidden=true;locked=false;refresh();resize()}
 function popup(title,body,list,cb,tag){
  locked=true;sheet.hidden=false;$('#eyebrow').textContent=tag||document.title
  $('h2').textContent=title;$('#details').textContent=body
  rows($('#choices'),list,cb);$('article').scrollTop=0
 }
 function start(n){home=false;s=Game.make(n,profile);signature='';close()}
 function goHome(){home=true;s=Game.make(unlock(),profile);signature='';close()}
 function levels(){
  const list=[]
  for(let i=0;i<count;i+=3){
   let row=[]
   for(let j=i;j<Math.min(i+3,count);j++){
    const stars=profile.stars[j]||0
    row.push([j,(j+1)+' · '+Game.levels[j]+'\n'+(j>unlock()?'未解锁':'★'.repeat(stars)+'☆'.repeat(3-stars)),j===unlock()?'main':'',j>unlock()])
   }
   list.push(row)
  }
  list.push([['close','返回','alt']])
  popup('旅程地图','已获得 '+total()+' / '+count*3+' 星',list,id=>id==='close'?close():start(id))
 }
 function menu(){
  if(home)return levels()
  popup('稍作休息',Game.guide(s),[[['resume','继续','main']],[['retry','重新挑战'],['home','回到首页']]],id=>id==='retry'?start(s.n):id==='home'?goHome():close())
 }
 function help(){popup('怎么玩',Game.help,[[['ok','知道了','main']]],close)}
 function result(){
  const r=Game.end(s),old=profile.stars[s.n]||0
  if(r.stars>old)profile.stars[s.n]=r.stars
  // 熟客跨天累计：本局每客光顾数写回 profile（存档）
  r.visits&&Object.keys(r.visits).forEach(c=>{profile.visits[c]=(profile.visits[c]||0)+r.visits[c]})
  Store.save(profile)
  let list=[]
  if(r.stars&&s.n+1<count)list.push([['next','下一站 · '+Game.levels[s.n+1],'main']])
  if(Game.workshop)list.push([['shop','升级茶铺','alt']])
  list.push([['retry','重新挑战',r.stars?'':'main'],['home','回到首页']])
  popup(r.stars?'★'.repeat(r.stars)+'☆'.repeat(3-r.stars):'再试一次',r.text,list,id=>{
   if(id==='shop')return workshop(true)
   if(id==='home')return goHome()
   start(s.n+(id==='next'?1:0))
  },r.stars&&s.n===count-1?'旅程完成':Game.levels[s.n])
 }
 function workshop(after){
   const shop=Game.workshop(profile,total())
   popup('茶铺工坊',shop.text,shop.list.concat([[['close','返回','alt']]]),id=>{
    if(id==='close')return after?result():goHome()
    profile.tools[id]++;Store.save(profile);workshop(after)
   })
 }
 function update(){
  if(s.done)return result()
  if(s.pick){
   const p=s.pick
   popup(p.name,p.text,p.rows,id=>{Game.act(s,id);close();update()})
   return
  }
  refresh()
 }
 function action(id){
  if(locked)return
  if(home){
    if(id==='levels')return levels()
    if(id==='shop')return workshop(false)
    if(id==='help')return help()
    return start(unlock())
  }
  Game.act(s,id);update()
 }
 function refresh(){
  $('#brand').hidden=!home;$('#stats').hidden=home
  const data=home?{msg:Game.intro,rows:[[['play',(total()?'继续 · ':'启程 · ')+Game.levels[unlock()],'main big']],[['levels','关卡  '+(unlock()+1)+' / '+count],Game.workshop?['shop','茶铺工坊','alt']:['help','玩法手册','alt']]]}:Game.ui(s)
  let sig=JSON.stringify(data.rows)
  if(sig!==signature){signature=sig;rows(keys,data.rows,action,home?null:(data.station===4?1:0));resize()}
  const text=home?'★ '+total()+' / '+count*3:(s.n+1)+' · '+Game.levels[s.n]
  if($('#chapter').textContent!==text)$('#chapter').textContent=text
  // 消费 ui().msg：toast/开场介绍优先，其余为 ui().hint 站提示（Brief Step 6）
  if($('#prompt').textContent!==data.msg)$('#prompt').textContent=data.msg
  if(!home){
    let area=$('#stats')
    data.stats.forEach((item,i)=>{
     if(!area.children[i])area.appendChild(document.createElement('span'))
     if(area.children[i].textContent!==item)area.children[i].textContent=item
    })
  }
 }
 function pointer(e){
  if(home||locked||!Game.touch)return
  const q=canvas.getBoundingClientRect()
  const x=((e.clientX-q.left)*390/q.width-view.x)/view.k,y=((e.clientY-q.top)*H/q.height-view.y)/view.k
  Game.touch(s,x,y);Store.tap();update()
 }
 function frame(time){
  let dt=Math.min(.12,(time-prev)/1000);prev=time
  if(!locked){
   clock+=dt
   if(!home){
    while(dt>0&&!s.done&&!s.pick){let delta=Math.min(dt,.025);Game.tick(s,delta);dt-=delta}
    update()
   }
   if(locked){requestAnimationFrame(frame);return}
   c.clearRect(0,0,W,H)
   c.save();c.translate(view.x,view.y);c.scale(view.k,view.k)
   if(!s.done)Scene.draw(s,clock,home)
   c.restore()
  }
  requestAnimationFrame(frame)
 }
 let saved=await Store.init()
 if(saved&&Array.isArray(saved.stars)&&Array.isArray(saved.tools)&&saved.tools.length===3){
  profile.stars=saved.stars.slice(0,count).map(x=>Number.isInteger(x)&&x>=0&&x<=3?x:0)
  profile.tools=saved.tools.map(x=>Number.isInteger(x)&&x>=0&&x<=3?x:0)
  if(Array.isArray(saved.visits))profile.visits=saved.visits.map(x=>Number.isInteger(x)&&x>=0?x:0)
 }
 $('#menu').addEventListener('click',menu);$('#help').addEventListener('click',help)
 if(window.PointerEvent)canvas.addEventListener('pointerdown',pointer)
 else canvas.addEventListener('touchstart',e=>pointer(e.touches[0]))
 window.addEventListener('resize',()=>{Store.inset();resize()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!home&&!locked)menu()})
 goHome();requestAnimationFrame(frame)
})()
