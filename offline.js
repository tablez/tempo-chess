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
async function timed(path,signal,read,timeout){
 const ctrl=new AbortController(),stop=()=>ctrl.abort(),timer=setTimeout(stop,timeout)
 signal.addEventListener('abort',stop,{once:true})
 try{
  if(signal.aborted)throw message('已取消')
  const r=await fetch(path,{signal:ctrl.signal,cache:'no-store',redirect:'error',credentials:'omit'})
  if(!r.ok)throw Error()
  return await read(r)
 }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
}
async function validate(m){
 if(m?.format!==1||!m.files?.['index.html']||!m.files['offline.js']||!m.files['stockfish.wasm']||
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
// The worker can only see a published pack. Partial downloads live in a
// separate cache, survive navigation and never replace a working installation.
const partial=base+'partial',plan=root+'offline-plan',install=prefix+'install:'
function stopIfNeeded(signal){
 if(signal?.aborted)throw message('已暂停。')
}
async function retry(signal,fn,onRetry){
 for(let i=0;i<3;i++){
  stopIfNeeded(signal)
  try{return await fn(i)}
  catch(err){
   stopIfNeeded(signal)
   if(i===2||!navigator.onLine)throw err
   onRetry?.(i+1)
   await new Promise(resolve=>setTimeout(resolve,i?850:300))
  }
 }
}
async function manifest(signal,onRetry){
 try{return await retry(signal,async()=>validate(await timed(list,signal,r=>r.json(),9000)),onRetry)}
 catch(e){throw e.visible?e:message('未能读取最新清单，联网后可重试。')}
}
async function parallel(rows,fn,n=5){
 let i=0,failure
 async function work(){
  try{while(!failure&&i<rows.length)await fn(...rows[i++])}
  catch(e){failure??=e}
 }
 await Promise.all(Array.from({length:n},work))
 if(failure)throw failure
}
async function pending(){
 if(!await caches.has(partial))return null
 try{
  const m=await validate(await (await caches.match(plan,{cacheName:partial})).json())
  return {m}
 }catch{return {invalid:true}}
}
// Always check the bytes against the new manifest, even if a download was
// interrupted before saving its metadata, or the user has skipped a release.
async function inventory(m,old,signal){
 const files=new Map(),items=entries(m)
 const temp=await caches.has(partial)
 let reused=0,downloaded=0,bytes=0
 await parallel(items,async(file,info)=>{
  stopIfNeeded(signal)
  const sources=[]
  if(old?.files[file]?.[0]===info[0])sources.push(old.key)
  if(temp)sources.push(partial)
  for(const name of sources){
   const cached=await caches.match(root+file,{cacheName:name})
   if(!cached)continue
   try{
    files.set(file,await verified(cached,file,info))
    bytes+=info[1]
    if(name===partial)downloaded++
    else reused++
    break
   }catch{}
  }
 })
 return {files,reused,downloaded,bytes,items,all:items.length,total:total(m),version:m.version}
}
async function discard(){
 await caches.delete(partial)
 await clearInterrupted()
}
async function clearInterrupted(){
 const active=await (await caches.match(pointer,{cacheName:base}))?.text()
 for(const key of await caches.keys()){
  if(key.startsWith(install)&&key!==active&&!await caches.match(saved,{cacheName:key}))await caches.delete(key)
 }
}
// Fetch whole groups only on a cold start. A partially cached group uses
// individual files, so resuming never re-downloads an already verified item.
function batches(m,missing){
 if(typeof DecompressionStream!=='function'||!Array.isArray(m.groups)||m.groups.length!==10)return []
 const want=new Set(missing.map(([file])=>file)),out=[]
 for(const [i,names] of m.groups.entries()){
  if(!Array.isArray(names)||!names.length||new Set(names).size!==names.length||!names.every(f=>want.has(f)))continue
  names.forEach(f=>want.delete(f))
  out.push([i,names])
 }
 return out
}
async function unpack(r,m,names){
 const size=names.reduce((a,f)=>a+m.files[f][1],0)
 if(size>3000000)throw Error()
 const encoded=await r.text()
 if(encoded.length>2*size+128)throw Error()
 const data=Uint8Array.from(atob(encoded.trim()),x=>x.charCodeAt(0))
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const all=new Uint8Array(size)
 let cursor=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  if(cursor+value.length>size){await reader.cancel();throw Error()}
  all.set(value,cursor);cursor+=value.length
 }
 if(cursor!==size)throw Error()
 cursor=0
 const result=[]
 for(const file of names){
  const info=m.files[file],part=all.subarray(cursor,cursor+info[1])
  result.push([file,await verified(new Response(part),file,info)])
  cursor+=info[1]
 }
 return result
}
async function store(m,old,ctrl,progress,inventoryReady,report){
 const {signal}=ctrl
 await clearInterrupted()
 stopIfNeeded(signal)
 const cache=await caches.open(partial)
 await cache.put(plan,new Response(JSON.stringify(m)))
 for(const req of await cache.keys()){
  if(req.url!==plan&&!Object.hasOwn(m.files,req.url.slice(root.length)))await cache.delete(req)
 }
 const stats=await inventory(m,old,signal),{items,files}=stats
 inventoryReady(stats)
 const missing=items.filter(([file])=>!files.has(file))
 const write=async(file,value)=>{
  stopIfNeeded(signal)
  const copy=value.clone()
  await cache.put(root+file,value)
  files.set(file,copy)
  stats.bytes+=m.files[file][1]
  progress(stats)
 }
 const groups=batches(m,missing)
 const fetchOne=async(file,info)=>{
  stopIfNeeded(signal)
  let value
  try{
   value=await retry(signal,i=>timed(root+file+'?zc-file='+m.version+'-'+i,signal,
    r=>verified(r,file,info),info[1]>100000?45000:15000),
    i=>report('正在重试 '+file+' · '+i+' / 2'))
  }catch(e){
   if(signal.aborted)throw e
   throw message('未能获取或核对 '+file+'。检查网络后可继续。')
  }
  await write(file,value)
 }
 async function fetchGroup(i,names){
  stopIfNeeded(signal)
  let rows
  try{
   rows=await timed(root+'offline-'+i+'.txt?zc-part='+m.version,signal,r=>unpack(r,m,names),30000)
  }catch{
   stopIfNeeded(signal)
   report('有分包未通过核对，稍后将逐项补齐。')
   return
  }
  for(const [file,value] of rows)await write(file,value)
 }
 let failure
 const guard=fn=>async(...args)=>{
  try{await fn(...args)}catch(e){failure??=e;ctrl.abort();throw failure}
 }
 if(groups.length){
  report('正在分组下载。暂停后可以从已核对的文件继续。')
  await parallel(groups,guard(fetchGroup),3)
 }
 await parallel(missing.filter(([file])=>!files.has(file)),guard(fetchOne))
 stopIfNeeded(signal)
 report('正在启用离线游玩…')
 try{await register()}catch(e){
  throw e.visible?e:message('离线服务启用失败。已核对的文件会保留，请联网重试。')
 }
 stopIfNeeded(signal)
 const name=install+crypto.randomUUID(),pack=await caches.open(name)
 try{
  await parallel(items,async file=>{
   stopIfNeeded(signal)
   await pack.put(root+file,files.get(file))
  })
  const data={...m,time:Date.now()}
  await pack.put(saved,new Response(JSON.stringify(data)))
  const manager=await caches.open(base)
  stopIfNeeded(signal)
  await manager.put(pointer,new Response(name))
  await caches.delete(partial).catch(()=>{})
  await prune([name,old?.key]).catch(()=>{})
  return {...data,key:name}
 }catch(e){await caches.delete(name).catch(()=>{});throw e}
}
async function remove(){
 await discard()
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
function badge(button,local,update=false,draft=false){
 if(!button?.isConnected)return
 button.dataset.ready=local?'yes':'no'
 button.querySelector('span').textContent=draft?(local?'继续更新':'继续下载'):local?(update?'有更新':'可离线'):'离线游玩'
}
export async function status(button){
 if(!supported())return
 const [local,draft]=await Promise.all([current(),pending()])
 if(!local||!controller()){badge(button,null,false,draft);return}
 const intact=(await (await caches.open(local.key)).keys()).length===entries(local).length+1
 if(!intact){button.querySelector('span').textContent='修复离线版';return}
 badge(button,local,false,draft)
 if(!draft&&navigator.onLine){
  const m=await manifest(new AbortController().signal)
  if((await current())?.version===local.version)badge(button,local,m.version!==local.version,await pending())
 }
}
export async function show(dialog,button){
 if(!dialog.isConnected||dialog.open)return
 dialog.innerHTML='<div class="vHead"><h2>离线游玩</h2><button id="offClose" aria-label="关闭">✕</button></div>'+
 '<div class="offPanel"><div class="offSummary"><div id="offIcon">'+button.querySelector('svg').outerHTML+'</div><div><b id="offTitle">正在读取离线状态…</b><small id="offMeta"></small></div></div>'+
 '<section id="offTransfer" hidden><div class="offRow"><b id="offPhase"></b><b id="offPercent"></b></div>'+
 '<progress id="offProgress" max="100" value="0" aria-label="离线文件进度"></progress>'+
 '<div class="offRow"><span id="offCount"></span><span id="offLeft"></span></div>'+
 '<div id="offBytes"></div></section>'+
 '<div id="offText" role="status" aria-live="polite"></div>'+
 '<div class="offLines"><p><b>10 款游戏</b>断网后可进入、续玩和切换。</p><p><b>四棋训练</b>评测、开局、学堂、战报、复盘与题库。</p><p><b>本机分析</b>含 Stockfish 10，兼容已缓存的 17.1。</p></div>'+
 '<div id="offFoot"><small>仅保存在当前浏览器。清理站点数据前请先备份存档。</small><button id="offDiscard" hidden>清除未完成下载</button></div></div>'+
 '<div id="offActions"><button id="offRemove" hidden>移除</button><button id="offCheck" hidden>检查文件</button><button id="offMain" class="primary" disabled>准备离线</button></div>'
 const q=id=>dialog.querySelector('#off'+id),main=q('Main'),close=q('Close'),del=q('Remove'),test=q('Check'),bar=q('Progress'),drop=q('Discard')
 let local,remote,ctrl,draft,stats,broken=false,opened=true,busy=false
 const say=t=>{
  if(!opened)return
  q('Text').textContent=t
  q('Text').classList.toggle('offWarn',/未能|不足|损坏|失败|不完整|暂时无法|已断网/.test(t))
 }
 const set=(id,t)=>{if(opened)q(id).textContent=t}
 const available=()=>local&&!broken
 const unit=n=>n<=0?'0 KB':n<100000?Math.ceil(n/1000)+' KB':size(n)
 function meter(phase,n,all,left='',details=''){
  if(!opened)return
  q('Transfer').hidden=false
  const pct=all?Math.floor(n*100/all):0
  set('Phase',phase);set('Percent',pct+'%');bar.value=pct
  set('Count',n+' / '+all+' 项');set('Left',left);set('Bytes',details)
 }
 function summary(s,phase){
  const n=s.files.size,remain=s.all-n
  meter(phase,n,s.all,remain?'还差 '+remain+' 项':'文件已齐',
   '复用 '+s.reused+' 项 · 已下载 '+(n-s.reused)+' 项 · 待核对 '+unit(s.total-s.bytes))
 }
 function display(){
  if(!opened)return
  const count=remote||draft?.m||local
  const update=local&&remote&&remote.version!==local.version
  const interrupted=draft&&(broken||!local||!remote||update)
  set('Title',broken?'离线文件需修复':interrupted?(local?'更新未完成 · 原版可用':'下载未完成'):local?'已准备好离线游玩':'在本机保存游戏')
  const cold=count&&!local&&!draft&&typeof DecompressionStream==='function'&&Number.isSafeInteger(count.packed)&&count.packed>0
  set('Meta',cold?'压缩包约 '+size(count.packed)+' · 展开 '+size(total(count)):
   count?entries(count).length+' 项 · '+size(total(count))+(local?' · 已安装 '+new Date(local.time).toLocaleDateString():''):'请联网准备一次')
  badge(button,available(),update,interrupted)
  main.textContent=interrupted?(broken?'继续修复':local?'继续更新':'继续下载'):broken?'修复离线文件':!local?'准备离线':update?'更新离线版':'检查更新'
  main.disabled=false
  test.hidden=del.hidden=!local
  test.disabled=del.disabled=false
  drop.hidden=!draft
  q('Transfer').hidden=true
  if(stats&&interrupted)summary(stats,'已暂停')
  else if(stats&&update)summary(stats,'本机可复用')
  else if(stats&&local&&!draft&&stats.all===stats.files.size)summary(stats,'已就绪')
  if(update)say('发现新版本。更新完成前仍可用原版。')
 }
 function busyMode(action){
  busy=!!action
  if(!busy){display();return}
  test.disabled=del.disabled=true
  drop.hidden=true
  main.disabled=action==='remove'||action==='discard'
  main.textContent=main.disabled?'处理中…':action==='save'?'暂停下载':'取消'
  q('Transfer').hidden=true
  q('Text').scrollIntoView({block:'nearest'})
 }
 function error(e){
  return e.visible?e.message:e.name==='QuotaExceededError'?'浏览器空间不足，请清理未完成下载或释放空间后重试。':'暂时无法读取文件，请检查连接与浏览器存储权限。'
 }
 async function inspect(){
  draft=await pending()
  const m=remote||draft?.m
  stats=m&&(draft||local&&m.version!==local.version)?await inventory(m,local):null
  if(stats&&local?.version===m.version&&stats.reused<stats.all)broken=true
 }
 async function task(action){
  if(busy){main.disabled=true;ctrl.abort();say('正在停止…');return}
  ctrl?.abort()
  ctrl=new AbortController()
  const {signal}=ctrl
  busyMode(action)
  try{
   const result=await locked(async()=>{
    local=await current()
    if(action==='remove'){
     await remove();local=draft=stats=null;broken=false
     return '已移除离线游戏文件。对局、成绩和独立的引擎缓存均保留。'
    }
    if(action==='discard'){
     await discard();draft=stats=null
     return '已清除未完成的下载。对局与已安装的离线文件均保留。'
    }
    if(action==='verify'&&local){
     let checked=0
     say('正在核对本机文件…')
     const items=entries(local)
     for(const [file,info] of items){
      if(signal.aborted)throw message('已取消。')
      try{await verified(await caches.match(root+file,{cacheName:local.key}),file,info)}
      catch{broken=true;stats=null;return '发现缺少或损坏的文件，联网后可修复。'}
      meter('检查文件',++checked,items.length)
     }
     broken=!controller()
     return broken?'离线服务未连接，请联网修复。':'已核对全部 '+checked+' 个文件，可以断网游玩。'
    }
    say('正在获取最新清单…')
    const requestedUpdate=(remote&&remote.version!==local?.version)||broken||draft
    remote=await manifest(signal,i=>say('正在重试清单 · '+i+' / 2'))
    stopIfNeeded(signal)
    if(local&&!broken&&(remote.version===local.version||!requestedUpdate)){
     await inspect()
     return local.version===remote.version?'当前已是最新版本。':'有新版本可用，点「更新离线版」开始。'
    }
    const replacing=!!local
    set('Title',broken?'正在修复离线文件':replacing?'正在更新 · 原版可用':'正在准备离线游玩')
    set('Meta',size(total(remote))+' · '+entries(remote).length+' 项')
    say('正在核对本机可用的文件…')
    const progress=s=>summary(s,'已核对')
    local=await store(remote,local,ctrl,progress,s=>{
     stats=s;progress(s)
     say('暂停或关闭后可继续。只下载缺少或损坏的文件。')
    },say)
    broken=false;draft=null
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
   try{await inspect()}catch{stats=null}
   if(!opened)return
   busyMode(false)
   const paused=e.message==='已暂停。'||signal.aborted&&e.name==='AbortError'
   say((paused?'已暂停，点继续可接着下载。':error(e))+(available()?' 原有离线版仍保留。':''))
   q('Text').scrollIntoView({block:'nearest'})
  }
 }
 const end=()=>{opened=false;ctrl?.abort();dialog.onclose=null;stats=null}
 close.onclick=()=>dialog.close()
 dialog.onclose=end
 dialog.showModal()
 if(!supported()){
  set('Title','这里暂时无法离线保存')
  say('请在支持离线存储的浏览器中通过 HTTPS 打开。在线游戏不受影响。')
  main.hidden=true;return
 }
 main.onclick=()=>task('save')
 test.onclick=()=>task('verify')
 del.onclick=()=>{
  if(!busy&&confirm('移除这个浏览器保存的离线游戏文件及未完成下载？对局、题库与成绩会保留。'))task('remove')
 }
 drop.onclick=()=>{
  if(!busy&&confirm('清除未完成的下载？已安装的版本与个人存档会保留。'))task('discard')
 }
 try{
  local=await current()
  if(!opened)return
  if(local)broken=!controller()||(await (await caches.open(local.key)).keys()).length!==entries(local).length+1
  await inspect()
  if(!opened)return
  if(local||draft||!navigator.onLine){
   display()
   say(draft?'进度已保留，联网后可继续。':broken?'文件或离线服务不完整，请联网修复。':local?'已启用。可检查本地文件，或联网获取更新。':'当前已断网。请恢复网络后准备离线文件。')
   if(!navigator.onLine)return
  }
  ctrl=new AbortController()
  const checking=ctrl
  if(!local&&!draft){
   set('Title','在本机保存游戏')
   set('Meta','正在获取文件清单…')
   say('清单读取缓慢时会自动重试。可以随时关闭。')
  }
  const m=await manifest(ctrl.signal,i=>{if(checking===ctrl)say('正在重试清单 · '+i+' / 2')})
  if(!opened||busy||ctrl!==checking)return
  const next=(draft&&draft.m?.version!==m.version)||(local&&m.version!==local.version&&!draft)
  const preview=next?await inventory(m,local,checking.signal):stats
  if(!opened||busy||ctrl!==checking)return
  remote=m;stats=preview
  if(stats&&local?.version===m.version&&stats.reused<stats.all)broken=true
  display()
  if(draft)say(local?.version===m.version&&!broken?'已安装最新版本。可清除未完成下载。':next?'已按最新版本重新核对，旧进度中相同的文件可以复用。':'进度已保留。继续时会重新核对文件。')
  else if(!local)say('可随时暂停或关闭，回到这里继续。仅下载游戏文件。')
 }catch(e){
  if(opened&&!busy&&!ctrl?.signal.aborted){display();say(local?'暂时无法检查更新，可以检查本地文件。':error(e))}
 }
}
