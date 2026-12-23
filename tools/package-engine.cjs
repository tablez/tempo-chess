const fs=require('fs'),zlib=require('zlib'),crypto=require('crypto')
const name='stockfish-17.1-lite-single-03e3232'
const original=fs.readFileSync(name+'.wasm')
const data=zlib.gzipSync(original,{level:9})
const hash=crypto.createHash('sha256').update(original).digest('hex')
const size=384*1024,dir='parts-03e3232'
fs.mkdirSync(dir,{recursive:true})
for(let i=0;i*size<data.length;i++)fs.writeFileSync(dir+'/'+i+'.bin',data.subarray(i*size,(i+1)*size))
console.log({hash,parts:Math.ceil(data.length/size),size:data.length})
