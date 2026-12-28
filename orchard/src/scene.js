const Scene=(function(){
 const ink='#58332a',milk='#fff6de',green='#276251'
 // v2 配方卡：图形图标链（茶底杯→奶瓶→果→料），全程可见不考记忆
 function recipeCard(x,y,recipe){
  const icons=[]
  icons.push(teaBaseIcon(recipe.tea))
  if(recipe.milk)icons.push(milkIcon())
  recipe.fruits.forEach(f=>icons.push(fruitIcon(f)))
  if(recipe.top>=0)icons.push(topIcon(recipe.top))
  icons.forEach((icon,i)=>at(x+i*34,y,1,0,icon))
 }
 // 偏好气泡文本：爱X、讨厌Y（显性显示，不用记）
 function prefsText(customer){
  const p=Game.customerPrefs[customer]
  return (p.like>=0?'爱'+Game.goods[p.like]+' ':'')+(p.dislike>=0?'讨厌'+Game.goods[p.dislike]:'')
 }
 function fruit(x,y,k,s){
  at(x,y,s,0,()=>{
   if(k===0){for(let d of [-1,1]){oval(6*d,0,6,15,green,d*.7);path([0,9,d*12,-7],'#c7da71',1.5)}}
   if(k===1){box(-10,-12,20,26,3,'#fcf2cf');path([-10,-12,-6,-19,8,-19,10,-12],'#4283a6');rect(-10,-6,20,13,'#5ea8ba');oval(0,0,4,4,milk)}
   if(k>=2&&k<=4){
    oval(0,0,14,14,['','','#ff9417','#e74b42','#ff9280'][k])
    oval(-5,-5,5,3,'#fff3ba9c',-.5);oval(4,-13,8,4,green,-.45)
    if(k===3)for(let j=0;j<6;j++)oval((j%3-1)*6,2+floor(j/3)*5,1,1.6,'#ffdb78')
    if(k===4)path([1,-8,3,-3,3,2],ink,1)
   }
   if(k===5)for(let i=0;i<6;i++){oval(i%3*9-9,floor(i/3)*10-3,5,5,ink);oval(i%3*9-10,floor(i/3)*10-5,1.4,1.3,milk)}
  })
 }
 function pet(x,y,k,s,t){
  at(x,y+sin(t*3+k)*2,s,0,()=>{
   const type=k%4,fur=['#de8540','#fff2dc','#ac7760','#44464d'][type]
   oval(0,34,35,34,green);oval(0,32,24,29,'#f9bf4b')
   for(let i of [-1,1]){
    if(type===1){oval(i*21,-37,11,28,fur,i*.19);oval(i*21,-38,5,18,'#f3afa4',i*.19)}
    else if(type===2){oval(i*32,-26,13,13,fur);oval(i*32,-26,8,8,ink)}
    else path([i*36,-6,i*36,-45,i*7,-26],fur)
   }
   oval(0,1,42,34,fur);oval(0,12,30,22,milk)
   for(let i of [-1,1]){
    oval(i*18,0,3.5,t%4<.12?1:5,'#2b1e24');oval(i*26,10,6,3,'#ef8d74')
    for(let j=0;j<2;j++)path([i*29,11+j*4,i*46,8+j*9],ink,1.2)
    oval(i*27,47,12,9,fur)
   }
   path([-5,6,5,6,0,11],ink);path([-7,13,-4,16,0,13,4,16,7,13],ink,1.8)
   if(!type)for(let j=-1;j<=1;j++)path([j*9-4,-29,j*9+4,-29,j*9,-16],'#a95525')
  })
 }
 function draw(s,t,home){
  const q=s.queue[s.selected],even=s.n>4,rain=s.n===2
  rect(-230,-300,850,800,grad(-50,330,even?'#bd89a3':rain?'#a5cbcc':'#ffe6b7','#ffdc9f','#e39761'))
  oval(303,82,42,42,'#fff6cc');cloud(80+sin(t*.3)*12,74,.9,milk)
  hill(132,26,.018,1,even?'#b06e77':'#9ba761');hill(164,24,.034,4,green)
  for(let i=0;i<10;i++){
   let x=i*56-55,y=137+cos(i)*20
   rect(x,y,46,68,'#ffcb88');rect(x+4,y+12,18,23,ink);rect(x+6,y+14,14,19,'#ffb653')
   path([x-8,y+4,x+6,y-17,x+38,y-17,x+54,y+4],'#a94831')
   for(let k=0;k<5;k++)oval(x+k*12,y+68,11,17,k%2?green:'#6c983d')
  }
  if(rain)for(let i=0;i<60;i++){let y=(i*29+t*220)%230;path([i*19%390,y,i*19%390-3,y+10],'#fff9dc88',2)}
  for(let d of [16,374]){box(d-7,10,14,262,6,ink);rect(d-4,20,5,234,'#bb6232')}
  for(let i=-3;i<14;i++){
   let x=i*39,col=i%2?'#d9472b':'#fff1c7'
   rect(x,-50,40,72,col);oval(x+19,20,20,17,'#7d4039');oval(x+19,16,20,17,col)
   rect(x,3,39,5,'#8e36252b')
  }
  if(home){
   for(let i=0;i<4;i++){let x=50+i*96;path([x,28,x,67],ink,2);glow(x,73,40,'#ffb13c');oval(x,71,15,19,'#ec592a');oval(x,71,9,18,'#ffaf3c');rect(x-7,88,14,5,ink)}
   pet(78,201,1,1.03,t);pet(306,205,2,1.04,t);pet(193,156,0,1.94,t)
   at(192,89,1.4,-.12,()=>{oval(0,0,35,8,green);oval(0,-5,24,14,green);star(0,-10,7,'#fed370')})
  }else{
   pet(92,192,q.id+s.n,1.23,t)
   const other=s.queue[1-s.selected]
   if(other){
    pet(294,185,other.id+s.n,.85,t)
    box(218,125,147,32,13,milk);label((other.brew?'在煮 ':'等候 ')+other.name,291,139,14,ink)
    rect(224,149,133*(other.pat/other.limit),4,'#e45934')
    if(other.brew)rect(224,155,133*other.heat,5,'#f6bb21')
   }
   box(30,40,330,79,19,'#985032');box(30,36,330,79,19,milk)
   label(prefsText(q.customer),195,30,14,ink) // 偏好气泡（订单卡上方）
   label(q.name+'  ·  '+(8+Game.rlen(q.recipe)*2+Game.extra(s.n,q))+' 贝',195,55,22,ink)
   recipeCard(195-(q.recipe.milk+q.recipe.fruits.length+(q.recipe.top>=0?1:0))*17,88,q.recipe) // 配方卡：图形图标链
   box(50,101,290,6,3,'#efdbba');rect(50,101,290*q.pat/q.limit,6,q.pat/q.limit>.25?'#69a760':'#d64c31')
  }
  rect(-250,245,900,380,'#b36137');for(let i=0;i<7;i++){rect(-220,245+i*32,850,28,'#e6a461');rect(-220,245+i*32,850,3,'#ffd594')}
  if(home){
    for(let k=0;k<6;k++){
      let x=73+122*(k%3),y=278+floor(k/3)*65
      box(x-54,y-18,108,56,8,ink);box(x-50,y-14,100,48,6,'#925332')
      for(let i=0;i<6;i++)fruit(x+(i%3-1)*29,y+floor(i/3)*18,k,.99)
      box(x-55,y+19,110,16,5,'#ffcc82');label(Game.goods[k],x,y+27,13,ink)
    }
  }else{
    oval(195,316,54,9,'#984e2c')
    path([158,222,232,222,221,315,170,315],'#fffcdf')
    let h=q.brew||q.station>=4?76:q.station*19 // 站推进即灌杯：0空→4满
    rect(171,310-h,48,h,q.recipe.fruits.indexOf(3)>=0?'#ff8077':'#faa932')
    box(154,218,82,11,5,green)
    if(q.brew)for(let j=0;j<4;j++)oval(170+15*j,210-(t*38+j*12)%47,4,8,'#fff7ccaa')
    for(let i=0;i<6;i++){c.globalAlpha=i>[2,3,3,4,4,5,5,5][s.n]?.32:1;fruit(i<3?40+i*38:274+(i-3)*38,286+sin(i)*6,i,1.16);c.globalAlpha=1}
    box(24,335,342,43,16,ink)
    if(q.brew){
      const b=Game.bounds(s)
      rect(44,350,302,13,'#a96341');rect(44+302*b[0],350,302*(b[1]-b[0]),13,'#ffca3a')
      rect(104,346,2,21,milk);box(41+302*q.heat,342,7,28,3,milk)
    }else label('第 '+(q.id+1)+' 位客人   ·   连单 × '+s.combo,195,356,17,milk)
  }
 }
 return {draw}
})()
