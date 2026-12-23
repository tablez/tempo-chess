'use strict'
// The compressed parts are generated locally from the unmodified GPL release.
async function fetchEngine(url,signal,notify,forceFull=false){
 if(!forceFull&&window.DecompressionStream){
  try{return await fetchParts(url,signal,notify)}
  catch(e){
   if(signal.aborted)throw e
   notify(0)
  }
 }
 const response=await fetch(url,{signal})
 if(!response.ok)throw Error('engine HTTP '+response.status)
 const reader=response.body.getReader(),parts=[]
 let received=0
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  received+=value.byteLength;parts.push(value)
  notify(Math.floor(received*100/7280741))
 }
 return verifyEngine(new Blob(parts,{type:'application/wasm'}))
}
async function verifyEngine(blob){
 if(blob.size!==7280741)throw Error('incomplete')
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
 if(sum!=='7ca31bedd166148931a1cc84dbd8dd9cf001744e9994caf23a3c6ff4988d7086')throw Error('wrong engine version')
 return blob
}
async function fetchParts(url,signal,notify){
 const cacheName='tempo-chunks-03e3232'
 let cache=null
 try{cache=await caches.open(cacheName)}catch{}
 let next=0,completed=0,stopped=false
 const chunks=[],controllers=new Set()
 const abort=()=>{stopped=true;for(let c of controllers)c.abort()}
 signal.addEventListener('abort',abort,{once:true})
 if(signal.aborted)abort()
 async function pull(){
  while(!stopped&&next<15){
   const i=next++,href=new URL('parts-03e3232/'+i+'.bin',url).href
   const size=i<14?393216:102616
   let data
   try{data=await (await cache?.match(href))?.blob()}catch{}
   if(data?.size!==size){
    for(let retry=0;retry<3;retry++){
     if(stopped)return
     const ctrl=new AbortController()
     controllers.add(ctrl)
     let timer
     const resetTimer=()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>ctrl.abort(),45000*(retry+1))
     }
     resetTimer()
     try{
      let file=await fetch(href+(retry?'?retry='+retry:''),{signal:ctrl.signal})
      if(file.status===404){abort();throw Error('missing')}
      if(!file.ok)throw Error('HTTP '+file.status)
      const reader=file.body.getReader(),parts=[]
      while(true){
       const {done,value}=await reader.read()
       if(done)break
       resetTimer()
       parts.push(value)
      }
      data=new Blob(parts)
      if(data.size!==size)throw Error('short chunk')
      try{await cache?.put(href,new Response(data))}catch{}
      break
     }catch(e){if(retry===2||stopped)throw e}
     finally{controllers.delete(ctrl);clearTimeout(timer)}
    }
   }
   chunks[i]=data
   if(!stopped)notify(Math.floor(++completed*100/15))
  }
 }
 try{
  await Promise.all([pull(),pull(),pull(),pull()])
  if(stopped||signal.aborted)throw Error('aborted')
  let stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
  try{
   const data=new Blob([await new Response(stream).blob()],{type:'application/wasm'})
   return await verifyEngine(data)
  }catch(e){
   if(cache)await caches.delete(cacheName).catch(()=>{})
   throw e
  }
 }finally{
  abort();signal.removeEventListener('abort',abort)
 }
}
