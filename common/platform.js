const Store=(function(){
 const key=document.body.className,x=window.xhs,api=x&&x.miniTool,local=!x&&window.previewCache
 let v=0,last=0,queue=Promise.resolve()
 async function call(name,params){
  if(!api||typeof api[name]!=='function')return null
  try{return await Promise.race([api[name](params||{}),new Promise(r=>setTimeout(()=>r(null),1500))])}
  catch(e){console.warn(name+' unavailable');return null}
 }
 async function inset(){
  const a=v>=9490?await call('getWindowInfo'):null,b=a&&a.menuButtons||{}
  const m=Math.max(a&&a.safeArea&&a.safeArea.top||0,...[b.capsule,b.back,b.me,b.share].map(r=>r&&r.width?r.bottom||0:0))
  document.documentElement.style.setProperty('--top',(m?m+5:x?84:12)+'px')
 }
 async function init(){
  const q=x&&x.launchOptions&&x.launchOptions.miniToolEnv?x.launchOptions:await call('getLaunchOptions')
  v=Math.floor(Number(q&&q.miniToolEnv&&q.miniToolEnv.buildVersion||0)/1000)
  inset()
  try{const r=v>=9460?await call('getStorage',{key}):null
   return JSON.parse(local?local.read(key):r&&r.data)
  }catch(e){console.warn('Record unavailable');return null}
 }
 function save(data){
  const raw=JSON.stringify(data)
  queue=queue.then(async()=>{
   if(local){try{local.write(key,raw);return}catch(e){console.warn('Preview cache unavailable')}}
   else if(v>=9460&&await call('setStorage',{key,data:raw}))return
   document.querySelector('#storage').textContent='进度仅在本页保留'
  })
 }
 function tap(){if(v>=9500&&Date.now()-last>150){last=Date.now();call('vibrateShort',{type:'light'})}}
 return {init,save,tap,inset}
})()
