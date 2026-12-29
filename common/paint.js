const canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
const {sin,cos,PI,abs,max,min,floor,sqrt}=Math,TAU=PI*2
const W=390
let H=800
function fit(){
 const w=canvas.clientWidth,h=canvas.clientHeight,r=min(devicePixelRatio||1,2)
 canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
 H=h*W/w;c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
}
function fill(color){c.fillStyle=color;c.fill()}
function grad(y,b,...stops){const g=c.createLinearGradient(0,y,0,b);stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g}
function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,col,a){c.beginPath();c.ellipse(x,y,w,h,a||0,0,TAU);fill(col)}
function path(points,clr,thick){
 c.beginPath();c.moveTo(points[0],points[1])
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 if(thick){c.lineJoin='round';c.lineCap='round';c.lineWidth=thick;c.strokeStyle=clr;c.stroke()}else{c.closePath();fill(clr)}
}
function box(x,y,w,h,r,col){
 c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);fill(col)
}
function at(x,y,s,a,fn){c.save();c.translate(x,y);c.scale(s,s);c.rotate(a);fn();c.restore()}
function star(x,y,r,col){
 path([x,y-r,x+r*.25,y-r*.22,x+r*.8,y,x+r*.23,y+r*.19,x,y+r,x-r*.23,y+r*.19,x-r*.8,y,x-r*.25,y-r*.22],col)
}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');oval(x,y,r,r,g)}
function label(txt,x,y,size,col){c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px sans-serif';c.fillText(txt,x,y)}
function cloud(x,y,s,col){at(x,y,s,0,()=>{oval(0,0,50,8,col);oval(-19,-6,19,13,col);oval(4,-10,20,20,col);oval(24,-4,17,10,col)})}
function hill(y,h,k,t,col){
 let p=[-2,H];for(let x=-2;x<=394;x+=4)p.push(x,y+h*(sin(x*k+t)+.23*cos(2.6*x*k+2*t)))
 p.push(394,H);path(p,col)
}
function bird(x,y,s,t,col){at(x,y,s,0,()=>{const w=5+4*sin(t);path([-10,-w,-4,-w*.7,0,0,5,-w*.8,11,-w],col,2)})}
// v2 配方卡小图标：茶底杯/奶瓶/果/料（手绘风，返回在 (0,0) 处绘制的函数，供 scene.js recipeCard 用 at() 调用）
function teaBaseIcon(k){
 const col=['#79a94e','#a95a3e','#d9a441'][k] // 青茶绿/红茶棕/乌龙黄
 return()=>{
  box(-7,3,14,13,3,col)          // 杯身
  path([-7,8,-12,11,-7,15],col,2.2) // 手柄
  rect(-6,5,12,4,'#fff2cf')      // 茶面高光
  oval(0,17,9,3,'#efe0c0')       // 杯碟
  path([-2,-1,2,-6],'#fff7e088',1.5) // 热气
 }
}
function milkIcon(){
 return()=>{
  box(-4,-10,8,18,3,'#fff6e8')   // 瓶身
  rect(-2,-13,4,5,'#fff6e8')     // 瓶颈
  box(-3,-15,6,3,2,'#e8b84b')    // 瓶盖
  path([5,0,9,6,5,12],'#7ec3d4') // 奶滴
 }
}
function fruitIcon(k){
 return()=>{
  if(k===2){oval(0,0,9,9,'#ff9417');oval(3,-3,3,1.6,'#fff3ba9c');oval(3,-7,5,2.6,'#276251')} // 橙+叶
  else if(k===3){oval(0,3,8,9,'#e74b42');oval(0,-4,6,4,'#276251');for(let j=0;j<5;j++)oval((j%3-1)*4,1+floor(j/3)*6,1,1.5,'#ffdb78')} // 莓+籽
  else if(k===4){oval(0,1,8,10,'#ff9280');oval(2,-8,5,2.6,'#276251');path([2,-7,3,-2,3,3],'#58332a',1.2)} // 桃+柄
  else oval(0,0,8,8,'#b0a088')
 }
}
function topIcon(k){
 const col=['#4a3d3f','#9c7ad0','#ffa245'][k] // 珍珠黑/芋圆紫/啵啵橙
 return()=>{
  for(let i=0;i<3;i++){oval((i-1)*6,i%2*2,4.6,4.6,col);oval((i-1)*6-1.3,i%2*2-1.5,1.4,1.3,'#fff8e0cc')} // 三珠+高光
 }
}
