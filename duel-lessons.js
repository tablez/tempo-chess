// Curated positions are separate from the player's collection and rated history.
const points=a=>a.map(i=>[-1,i])
function challenge(id,k,title,goal,moves,answer,feedback,met){
 const n=k==='chess'?8:k==='five'?15:9
 return {id:'coach-'+id,k,n,title,goal,theme:title,moves:[...moves,answer],real:{path:[answer]},lines:[{path:[answer]}],feedback,met}
}
export const lessons=[
 challenge('shelter','chess','守住王翼','执白。走一步，让黑方下一手无法将死。',
  ['f2f3','e7e5'],'e2e4','不要同时放空 f2 和 g3。即便黑后将军，也要保留应将手段。',
  f=>!new Chess(f.fen).moves().some(m=>m.endsWith('#'))),
 challenge('target','chess','寻找一手杀','执白。用后和象的配合一步将死。',
  ['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6'],'h5f7','象从 c4 保护 f7，黑王不能吃掉白后。',
  f=>f.win===1),
 challenge('horse','xiang','中路反击','执黑。红炮刚吃中卒，立刻将它吃掉。',
  [[64,67],[1,20],[67,31]],[20,31],'红炮深入中路，黑马可以跃入中路回吃。',
  f=>f.move[1]===31),
 challenge('shield','xiang','双马护中','执黑。跳起另一匹马，让两匹马都守住中卒。',
  [[70,67],[1,20],[88,69]],[7,24],'两匹马从两侧看住中卒，接着可考虑出车。',
  f=>f.move[0]===7&&f.move[1]===24),
 challenge('ko','go','角上打劫','执黑。提掉左下角的白子，观察白方如何应对。',
  points([63,72,48,64,32,74]),[-1,73],'黑提白后，白不能立刻回提还原盘面，必须先在别处找机会。',
  f=>!f.state.b[72]),
 challenge('liberty','go','两子逃生','执黑。救出 D4、E4 的两颗黑子，让它们至少有三气。',
  points([48,39,49,40,9,47,10,58,11,57]),[-1,50],'这两子原本只有一气。向右接出后，出现三个新的气口。',
  (f,g)=>f.state.b[48]===1&&g.chain(f.state,48).libs.size>=3),
 challenge('stop','five','堵住冲四','执白。黑方下一手就能成五，先封住唯一的胜点。',
  points([110,109,111,45,112,59,113]),[-1,114],'横线一端已经被白子挡住，补住另一端就能化解冲四。',
  f=>f.move[1]===114),
 challenge('fork','five','造出双杀','执黑。一手造出两个能成五的点。',
  points([110,94,111,95,112,96]),[-1,113],'造出两端都通畅的四连。对手只能挡一端，下一手记得兑现。',
  (f,g)=>{const s={...f.state,t:1};return g.legal(s).filter(m=>g.play(s,m).win===1).length>=2})
]
export const accomplished=c=>{try{return localStorage.getItem('tempo.drill.'+c.id)==='done'}catch{return false}}
export function complete(c){
 try{localStorage.setItem('tempo.drill.'+c.id,'done');return true}catch{return false}
}
export function miniature(k,task){
 const {b,n}=task.origin.state,rows=b.length/n,chess=k==='chess',stone=k==='go'||k==='five'
 const margin=chess?0:.6
 let svg='<svg aria-hidden="true" viewBox="'+[-margin,-margin,n+margin*2,rows+margin*2].join(' ')+'"><rect x="-1" y="-1" width="22" height="22" fill="'+(chess?'#f6efd9':'#efd3a0')+'"/>'
 for(let i=0;i<b.length;i++){
  const x=i%n,y=i/n|0
  if(chess){
   if((x+y)%2)svg+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="#8ead9a"/>'
  }else{
   if(!x)svg+='<path d="M.5 '+(y+.5)+'h'+(n-1)+'" stroke="#866031" stroke-width=".045"/>'
   if(!y)svg+='<path d="M'+(x+.5)+' .5v'+(rows-1)+'" stroke="#866031" stroke-width=".045"/>'
  }
 }
 b.forEach((p,i)=>{
  if(!p)return
  const x=i%n,y=i/n|0
  if(chess)svg+='<image x="'+x+'" y="'+y+'" width="1" height="1" href="'+(p>0?'w':'b')+' PNBRQK'[Math.abs(p)]+'.svg"/>'
  else{
   svg+='<circle cx="'+(x+.5)+'" cy="'+(y+.5)+'" r=".47" fill="'+(!stone?'#fdf1cd':p>0?'#243330':'#fff')+'" stroke="#64451d" stroke-width=".05"/>'
   if(!stone)svg+='<text x="'+(x+.5)+'" y="'+(y+.76)+'" font-size=".79" text-anchor="middle" fill="'+(p>0?'#b22b22':'#202828')+'">'+task.g.sym(p)+'</text>'
  }
 })
 return svg+'</svg>'
}
