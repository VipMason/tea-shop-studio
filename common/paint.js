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
