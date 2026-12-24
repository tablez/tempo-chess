const root=new URL('./',location.href).href,base='zchess:'+root
const pointer=root+'offline-active',saved=root+'offline-state',list=root+'offline-list.json'
const prefix=base+'pack:',url=root+'sw.js'
const size=n=>(n/1e6).toFixed(2)+' MB'
const total=m=>Object.values(m.files).reduce((s,x)=>s+x[1],0)
const entries=m=>Object.entries(m.files)
function supported(){
 try{return !!(window.isSecureContext&&navigator.serviceWorker&&window.caches&&crypto.subtle&&navigator.locks&&crypto.randomUUID)}
 catch{return false}
}
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('')
const message=s=>Object.assign(new Error(s),{visible:true})
async function current(){
 const key=await (await caches.match(pointer,{cacheName:base}))?.text()
 const data=key?.startsWith(prefix)&&await (await caches.match(saved,{cacheName:key}))?.json()
 return data?{...data,key}:null
}
function controller(){
 return navigator.serviceWorker.controller?.scriptURL===url
}
async function timed(path,signal,read){
 const ctrl=new AbortController(),stop=()=>ctrl.abort(),timer=setTimeout(stop,15000)
 signal.addEventListener('abort',stop,{once:true})
 try{
  if(signal.aborted)throw message('已取消')
  const r=await fetch(path,{signal:ctrl.signal,cache:'no-store',redirect:'error',credentials:'omit'})
  if(!r.ok)throw Error()
  return await read(r)
 }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
}
async function manifest(signal){
 const m=await timed(list,signal,r=>r.json())
 if(m.format!==1||!m.files?.['index.html']||!m.files['offline.js']||!m.files['stockfish.wasm']||
  !entries(m).every(([k,v])=>(/^[\w.-]+\.(?:js|css|html|svg)$/.test(k)||k==='stockfish.wasm')&&k!=='sw.js'&&
   /^[a-f0-9]{64}$/.test(v[0])&&Number.isSafeInteger(v[1])&&v[1]>0)||
  (await sha(new TextEncoder().encode(JSON.stringify(m.files)))).slice(0,12)!==m.version)
  throw message('文件清单不完整，请稍后再试。')
 return m
}
async function verified(r,file,[hash,bytes]){
 const data=file.endsWith('.wasm')?await r.arrayBuffer():new TextEncoder().encode((await r.text()).replace(/\r\n/g,'\n'))
 if(data.byteLength!==bytes||await sha(data)!==hash)throw Error(file)
 const type={html:'text/html;charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',wasm:'application/wasm'}
 return new Response(data,{headers:{'Content-Type':type[file.split('.').pop()]}})
}
async function register(){
 const existing=await navigator.serviceWorker.getRegistration(root)
 if(existing?.scope===root&&[existing.active,existing.waiting,existing.installing].some(w=>w&&w.scriptURL!==url))
  throw message('此路径已有其他离线服务，未作替换。')
 if(controller()&&existing?.active?.scriptURL===url)return
 await navigator.serviceWorker.register(url,{scope:root,updateViaCache:'none'})
 for(let i=0;i<100;i++){
  if(controller())return
  await new Promise(ok=>setTimeout(ok,100))
 }
 throw message('离线服务未就绪，请重新打开大厅后再试。')
}
async function prune(keep){
 for(const key of await caches.keys())if(key.startsWith(prefix)&&!keep.includes(key))await caches.delete(key)
}
async function store(m,old,ctrl,progress){
 const {signal}=ctrl,items=entries(m)
 const name=prefix+crypto.randomUUID(),cache=await caches.open(name)
 let index=0,done=0,received=0,failure
 async function pull(){
  while(!signal.aborted&&index<items.length){
   const [file,info]=items[index++]
   let value
   if(old?.files[file]?.[0]===info[0]){
    try{
     const local=await caches.match(root+file,{cacheName:old.key})
     if(local)value=await verified(local,file,info)
    }catch{}
   }
   for(let attempt=0;!value&&attempt<3&&!signal.aborted;attempt++){
    try{value=await timed(root+file+'?zc-file='+m.version+'-'+attempt,signal,r=>verified(r,file,info))}
    catch{
     if(attempt===2&&!signal.aborted)throw message('未能获取或核对 '+file+'，请检查网络后重试。')
    }
   }
   if(signal.aborted)return
   await cache.put(root+file,value)
   received+=info[1];progress(++done,items.length,received)
  }
 }
 try{
  const workers=Array.from({length:5},()=>pull().catch(e=>{failure??=e;ctrl.abort()}))
  await Promise.all(workers)
  if(failure)throw failure
  if(signal.aborted)throw message('已取消。')
  await register()
  const data={...m,time:Date.now()}
  await cache.put(saved,new Response(JSON.stringify(data)))
  const manager=await caches.open(base)
  if(signal.aborted)throw message('已取消。')
  await manager.put(pointer,new Response(name))
  // A prior page may still be using its original immutable snapshot.
  await prune([name,old?.key]).catch(()=>{})
  return {...data,key:name}
 }catch(e){await caches.delete(name).catch(()=>{});throw e}
}
async function remove(){
 await caches.delete(base)
 await prune([])
 const reg=await navigator.serviceWorker.getRegistration(root)
 if(reg?.scope===root&&reg.active?.scriptURL===url)await reg.unregister()
}
async function locked(fn){
 return navigator.locks.request(base,{ifAvailable:true},async lock=>{
  if(!lock)throw message('另一个页面正在管理离线文件，请稍后重试。')
  return fn()
 })
}
function badge(button,local,update=false){
 if(!button?.isConnected)return
 button.dataset.ready=local?'yes':'no'
 button.querySelector('span').textContent=local?(update?'有更新':'可离线'):'离线游玩'
}
export async function status(button){
 if(!supported()||!controller())return
 const local=await current()
 if(!local)return
 const intact=(await (await caches.open(local.key)).keys()).length===entries(local).length+1
 if(!intact){button.querySelector('span').textContent='修复离线版';return}
 badge(button,local)
 if(navigator.onLine){
  const m=await manifest(new AbortController().signal)
  if((await current())?.version===local.version)badge(button,local,m.version!==local.version)
 }
}
export async function show(dialog,button){
 if(!dialog.isConnected||dialog.open)return
 dialog.innerHTML='<div class="vHead"><h2>离线游玩</h2><button id="offClose" aria-label="关闭">✕</button></div>'+
 '<div class="offPanel"><div class="offSummary"><div id="offIcon">'+button.querySelector('svg').outerHTML+'</div><div><b id="offTitle">正在读取离线状态…</b><small id="offMeta"></small></div></div>'+
 '<div class="offLines"><p><b>10 款游戏</b>断网后可从原地址进入、续玩和切换。</p><p><b>四棋训练</b>评测、开局、学堂、战报、复盘与题库。</p><p><b>本机分析</b>含 Stockfish 10，兼容已缓存的 17.1。</p></div>'+
 '<progress hidden id="offProgress" max="100" value="0"></progress><div id="offText" role="status" aria-live="polite"></div>'+
 '<small>离线版保存在当前浏览器。清理站点数据会删除存档，请先到成长档案备份。</small></div>'+
 '<div id="offActions"><button id="offRemove" hidden>移除</button><button id="offCheck" hidden>检查文件</button><button id="offMain" class="primary" disabled>准备离线</button></div>'
 const q=id=>dialog.querySelector('#off'+id),main=q('Main'),close=q('Close'),del=q('Remove'),test=q('Check'),bar=q('Progress')
 let local,remote,ctrl,broken=false,opened=true,busy=false
 const say=t=>{if(opened)q('Text').textContent=t}
 function display(){
  if(!opened)return
  const count=local||remote
  q('Title').textContent=local?(broken?'离线文件需修复':'已准备好离线游玩'):'在本机保存游戏'
  q('Meta').textContent=count?size(total(count))+' · '+(local?'保存于 '+new Date(local.time).toLocaleDateString():'游戏与练习'):'请联网准备一次'
  const update=local&&remote&&remote.version!==local.version
  badge(button,broken?null:local,update)
  main.textContent=broken?'修复离线文件':!local?'准备离线':update?'更新离线版':'检查更新'
  main.disabled=false
  test.hidden=del.hidden=!local
  test.disabled=del.disabled=false
  if(update)say('发现新版本。更新完成前仍可用原版。')
 }
 function busyMode(b){
  busy=b
  test.disabled=del.disabled=b
  main.disabled=false
  bar.hidden=!b
  if(b){bar.value=0;main.textContent='取消';bar.scrollIntoView({block:'nearest'})}
  else display()
 }
 function error(e){
  return e.visible?e.message:e.name==='QuotaExceededError'?'浏览器空间不足，请释放空间后再试。':'暂时无法读取文件，请检查连接与浏览器存储权限。'
 }
 async function task(action){
  if(busy){ctrl.abort();return}
  ctrl=new AbortController()
  busyMode(true)
  try{
   const result=await locked(async()=>{
    local=await current()
    if(action==='remove'){
     main.disabled=true
     await remove();local=null;broken=false
     return '已移除离线游戏文件。对局、成绩和独立的引擎缓存均保留。'
    }
    if(action==='verify'&&local){
     let checked=0
     say('正在核对本机文件…')
     for(const [file,info] of entries(local)){
      if(ctrl.signal.aborted)throw message('已取消。')
      try{await verified(await caches.match(root+file,{cacheName:local.key}),file,info)}
      catch{broken=true;return '发现缺少或损坏的文件，联网后可修复。'}
      bar.value=++checked*100/entries(local).length
     }
     broken=!controller()
     return broken?'离线服务未连接，请联网修复。':'已核对全部 '+checked+' 个文件，可以断网游玩。'
    }
    say('正在获取最新清单…')
    const requestedUpdate=(remote&&remote.version!==local?.version)||broken
    remote=await manifest(ctrl.signal)
    if(ctrl.signal.aborted)throw message('已取消。')
    if(local&&!broken&&(remote.version===local.version||!requestedUpdate))return local.version===remote.version?'当前已是最新版本。':'有新版本可用，点「更新离线版」开始。'
    const replacing=!!local
    local=await store(remote,local,ctrl,(n,all,bytes)=>{
     if(!opened)return
     bar.value=n*100/all
     say(n===all?'正在启用离线游玩…':'已核对 '+n+' / '+all+' 项　'+size(bytes))
    })
    broken=false
    return replacing?'已更新，请重新打开大厅使用新版本。':'准备完成。收藏当前网址，断网时可直接打开。'
   })
   if(!opened)return
   busyMode(false);say(result);q('Text').scrollIntoView({block:'nearest'})
   if(result.startsWith('已更新')){
    main.textContent='重新打开大厅'
    main.onclick=()=>location.replace('./?hall=1')
    test.hidden=del.hidden=true
   }
  }catch(e){
   if(!opened)return
   busyMode(false);say((ctrl.signal.aborted&&!e.visible&&e.name!=='QuotaExceededError'?'已取消。':error(e))+(local?' 原有离线版仍保留。':''))
   q('Text').scrollIntoView({block:'nearest'})
  }
 }
 const end=()=>{opened=false;ctrl?.abort();dialog.onclose=null}
 close.onclick=()=>dialog.close()
 dialog.onclose=end
 dialog.showModal()
 if(!supported()){
  q('Title').textContent='这里暂时无法离线保存'
  say('请在支持离线存储的浏览器中通过 HTTPS 打开。在线游戏不受影响。')
  main.hidden=true;return
 }
 main.onclick=()=>task('save')
 test.onclick=()=>task('verify')
 del.onclick=()=>{
  if(!busy&&confirm('移除这个浏览器保存的离线游戏文件？对局、题库与成绩会保留。'))task('remove')
 }
 try{
  local=await current()
  if(!opened)return
  if(local){
   broken=!controller()||(await (await caches.open(local.key)).keys()).length!==entries(local).length+1
   display()
   say(broken?'文件或离线服务不完整，请联网修复。':'离线包已启用。可检查本地文件，或联网获取更新。')
   if(!navigator.onLine)return
  }
  if(!local&&!navigator.onLine){
   display();say('当前已断网。请恢复网络后准备离线文件。');return
  }
  ctrl=new AbortController()
  const checking=ctrl
  const m=await manifest(ctrl.signal)
  if(!opened||busy||ctrl!==checking)return
  remote=m;display()
  if(!local)say('下载时请保持此窗口打开。仅保存游戏文件，不含个人存档。')
 }catch(e){
  if(opened&&!busy){display();say(local?'暂时无法检查更新，可以检查本地文件。':error(e))}
 }
}
