let seed=318619
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const G=require('../grove/src/core')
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
for(const m of ['idle','single','mixed','blast'])console.log(m,G.levels.map((_,i)=>Array.from({length:8},()=>simulate(i,m)).join('/')))
