// From the project root run node tools/offline.cjs after staging runtime files.
const fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process')
const sha=data=>crypto.createHash('sha256').update(data).digest('hex')
const files={}
for(const file of cp.execFileSync('git',['ls-files'],{encoding:'utf8'}).trim().split('\n')){
 if(!/^[\w.-]+\.(html|js|css|svg)$/.test(file)&&file!=='stockfish.wasm')continue
 if(file==='sw.js')continue
 let data=fs.readFileSync(file)
 if(!file.endsWith('.wasm'))data=Buffer.from(data.toString('utf8').replace(/\r\n/g,'\n'))
 files[file]=[sha(data),data.length]
}
for(const file of ['index.html','hall.js','offline.js','stockfish.wasm','archive-check.js'])if(!files[file])throw Error('Missing '+file)
const version=sha(JSON.stringify(files)).slice(0,12)
const json=JSON.stringify({format:1,version,files},null,1)+'\n'
if(process.argv.includes('--check')){
 if(fs.readFileSync('offline-list.json','utf8').replace(/\r\n/g,'\n')!==json)throw Error('Run node tools/offline.cjs to refresh the offline list')
}else fs.writeFileSync('offline-list.json',json)
console.log(version,Object.keys(files).length,Object.values(files).reduce((sum,x)=>sum+x[1],0))
