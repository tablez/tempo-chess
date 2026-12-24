// From the project root run node tools/offline.cjs after staging runtime files.
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process')
const sha=data=>crypto.createHash('sha256').update(data).digest('hex')
const files={},contents={}
for(const file of cp.execFileSync('git',['ls-files'],{encoding:'utf8'}).trim().split('\n')){
 if(!/^[\w.-]+\.(html|js|css|svg)$/.test(file)&&file!=='stockfish.wasm')continue
 if(file==='sw.js')continue
 let data=fs.readFileSync(file)
 if(!file.endsWith('.wasm'))data=Buffer.from(data.toString('utf8').replace(/\r\n/g,'\n'))
 files[file]=[sha(data),data.length];contents[file]=data
}
for(const file of ['index.html','hall.js','offline.js','stockfish.wasm','archive-check.js'])if(!files[file])throw Error('Missing '+file)
// Split only the optional offline install into stable groups. Normal page
// loads never fetch them. The manifest's per-file hashes remain authoritative.
const groups=Array.from({length:10},()=>[]),zlib=require('node:zlib')
for(const file of Object.keys(files)){
 const large=['stockfish.wasm','extensions.js','replies.js'].indexOf(file)
 const group=large<0?3+Number.parseInt(sha(file).slice(0,4),16)%7:large
 groups[group].push(file)
}
let packed=0
for(const [i,names] of groups.entries()){
 const file='offline-'+i+'.txt',raw=Buffer.concat(names.map(f=>contents[f]))
 if(process.argv.includes('--check')){
  const stored=Buffer.from(fs.readFileSync(file,'utf8').trim(),'base64')
  if(!zlib.gunzipSync(stored).equals(raw))throw Error('Stale '+file)
 }else fs.writeFileSync(file,zlib.gzipSync(raw,{level:9}).toString('base64')+'\n')
 packed+=fs.readFileSync(file,'utf8').trim().length+1
}
console.log('Offline packs',groups.length,packed,'bytes')
const version=sha(JSON.stringify(files)).slice(0,12)
const json=JSON.stringify({format:1,version,files,groups,packed},null,1)+'\n'
if(process.argv.includes('--check')){
 if(fs.readFileSync('offline-list.json','utf8').replace(/\r\n/g,'\n')!==json)throw Error('Run node tools/offline.cjs to refresh the offline list')
}else fs.writeFileSync('offline-list.json',json)
console.log(version,Object.keys(files).length,Object.values(files).reduce((sum,x)=>sum+x[1],0))
