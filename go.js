const cache={}
function adj(n){
 return cache[n]??=Array.from({length:n*n},(_,i)=>[i%n?i-1:-1,i%n<n-1?i+1:-1,i>=n?i-n:-1,i+n<n*n?i+n:-1].filter(j=>j>=0))
}
function group(b,i,A){
 const seen=new Set([i]),libs=new Set(),cells=[i]
 for(let p of cells)for(let j of A[p]){
  if(b[j]===b[i]){if(!seen.has(j)){seen.add(j);cells.push(j)}}
  else if(!b[j])libs.add(j)
 }
 return {cells,libs}
}
function key(b){return b.join('')}
function make(n=19){
 let b=Array(n*n).fill(0)
 return {n,b,t:1,keys:[key(b)],pass:0,taken:[0,0],last:-1}
}
function place(s,i){
 if(s.b[i]!==0)return
 let {n,t}=s,b=s.b.slice(),A=adj(n),take=0
 b[i]=t
 for(let j of A[i])if(b[j]===-t){
  const g=group(b,j,A)
  if(!g.libs.size){take+=g.cells.length;for(let a of g.cells)b[a]=0}
 }
 const g=group(b,i,A)
 if(!g.libs.size)return
 const k=key(b)
 if(s.keys.includes(k))return
 return {b,take,g,k}
}
function legal(s){
 const A=adj(s.n),moves=[]
 for(let i=0;i<s.b.length;i++)if(!s.b[i]&&(A[i].every(j=>!s.b[j])||place(s,i)))moves.push([-1,i])
 moves.push([-1,-1])
 return moves
}
function chain(s,i){return group(s.b,i,adj(s.n))}
function area(s,dead=s.dead||[]){
 const n=s.n,b=s.b.slice()
 for(let i of dead)b[i]=0
 const counts=[0,7.5],seen=new Set(),A=adj(n),territory=Array(b.length).fill(0)
 for(let i=0;i<b.length;i++){
  if(b[i]){counts[b[i]===1?0:1]++;continue}
  if(seen.has(i))continue
  let queue=[i],colors=new Set()
  seen.add(i)
  for(let p of queue)for(let j of A[p]){
   if(b[j])colors.add(b[j])
   else if(!seen.has(j)){seen.add(j);queue.push(j)}
  }
  if(colors.size===1){
   const t=[...colors][0];counts[t===1?0:1]+=queue.length
   for(let j of queue)territory[j]=t
  }
 }
 return {counts,territory}
}
function adjudicate(s,dead=[]){
 if(s.pass!==2||!Array.isArray(dead)||dead.length>s.b.length)throw Error('数子信息不合法')
 const marked=new Set(dead)
 for(const i of marked){if(!Number.isInteger(i)||!s.b[i]||adj(s.n)[i].some(j=>s.b[j]===s.b[i]&&!marked.has(j)))throw Error('需要整块标记死子')}
 const [b,w]=area(s,marked).counts
 return {...s,dead:[...marked],win:b>w?1:-1,end:'黑 '+b+' · 白 '+w+'（含贴目） · '+(b>w?'黑':'白')+'胜 '+Math.abs(b-w)+' 目'+(marked.size?' · 已扣除 '+marked.size+' 颗死子':'')}
}
function play(s,[,i]){
 if(i===-1){
  let o={...s,pass:s.pass+1,t:-s.t,last:-1}
  return o.pass===2?adjudicate(o):o
 }
 const {b,take,k}=place(s,i),taken=s.taken.slice()
 taken[s.t===1?0:1]+=take
 return {...s,b,taken,pass:0,t:-s.t,keys:s.keys.concat(k),last:i}
}
function rank(s,actual){
 const {n,b,t}=s,A=adj(n),groups=[],rows=[],size=n*n,opening=s.keys.length<=n*.7
 for(let i=0;i<size;i++)if(b[i]&&!groups[i]){
  const g=group(b,i,A)
  for(let j of g.cells)groups[j]=g
 }
 for(let i=0;i<size;i++){
  if(b[i])continue
  let adjacent=A[i],x=i%n,y=i/n|0,dx=Math.min(x,n-x-1),dy=Math.min(y,n-y-1),edge=Math.min(dx,dy)
  const around=new Set(adjacent.map(j=>groups[j]).filter(Boolean))
  let friends=0,enemies=0,save=0,atari=0,pressure=0
  for(let g of around){
   const k=g.libs.size,len=g.cells.length
   if(b[g.cells[0]]===t){
    friends++;if(k===1)save+=len
   }else{
    enemies++;if(k===2)atari+=len
    if(k===3)pressure++
   }
  }
  let near=0,ally=0,foe=0
  for(let u=Math.max(0,x-3);u<=Math.min(n-1,x+3);u++)
   for(let v=Math.max(0,y-3);v<=Math.min(n-1,y+3);v++){
    let d=Math.abs(x-u)+Math.abs(y-v),p=b[u+n*v]
    if(!p||d>3)continue
    if(d<=2)near++
    if(p===t)ally+=4-d;else foe+=4-d
   }
  let star=n===9?2:3
  let influence=opening?((dx===star&&dy===star?220:0)+(edge===star||edge===2?80:0)-near*62-(ally+foe)*9):0
  let v=influence+Math.min(3,edge)*11-(!edge?84:edge===1?24:0)+pressure*42
  let placed=around.size?place(s,i):null
  if(around.size&&!placed)continue
  let cap=placed?.take||0,lib=placed?.g.libs.size??adjacent.length
  const self=lib===1&&!cap,eye=adjacent.every(j=>b[j]===t)
  if(!opening){
   v+=friends&&enemies?80:friends?12:enemies?20:0
   v+=Math.min(ally,foe)*9-Math.max(0,ally-foe-5)*9
   if(!foe&&ally>=4)v-=90
   if(!ally&&foe>=6)v-=90
  }
  v+=cap?580+cap*245:0
  v+=save&&lib>1?425+save*165:0
  v+=atari?155+Math.min(260,atari*37):0
  if(friends>=2)v+=80
  if(enemies>=2)v+=60
  if(lib===2)v-=60
  if(self)v-=430+placed.g.cells.length*120
  if(eye&&!save)v-=700
  let why=cap?'提掉 '+cap+' 子，消除对方最后一口气。':save&&lib>1?'接应被打吃的棋块，气数增加到 '+lib+'。':self?'落子后只剩一口气，容易被提。':atari?'打吃对方，迫使对手选择接回或弃子。':opening?'先占角部或边上的要点，用较少的子形成根据。':friends>=2?'连起两块己方棋，减少断点。':enemies>=2?'占据连接点，分隔对手两块棋。':'在双方势力交界处扩展空间，留出外气。'
  rows.push({m:[-1,i],v,why,pv:[[-1,i]]})
 }
 const [black,white]=area(s).counts
 rows.push({m:[-1,-1],v:s.pass&&t*(black-white)>0?99999:s.keys.length>size*.48?10:-200,why:'确认双方边界，连续两次停着将按盘面数子。',pv:[[-1,-1]]})
 return rows.sort((a,b)=>b.v-a.v)
}
function analyze(s,l,actual){
 let rows=rank(s),short=rows.slice(0,[3,7,12][l])
 let r=rows.find(x=>x.m[1]===actual?.[1])
 if(r&&!short.includes(r))short.push(r)
 const end=performance.now()+[100,400,1100][l]
 for(let a of short){
  if(a.m[1]===-1)continue
  const child=play(s,a.m),replies=rank(child)
  let worst=-Infinity,path=[]
  for(let b of replies.slice(0,[1,2,4][l])){
   let w=b.v,p=[b.m]
   if(l>0&&performance.now()<end&&b.m[1]!==-1){
    const next=rank(play(child,b.m))[0]
    w-=.42*Math.min(2000,next.v);p.push(next.m)
   }
   if(w>worst){worst=w;path=p}
  }
  a.v-=.56*Math.max(0,worst);a.pv.push(...path)
 }
 return short.sort((a,b)=>b.v-a.v)
}
const columns='ABCDEFGHJKLMNOPQRST'
const courses=[
 ['01 · 角上的两口气','角上的棋子只有两口气。黑棋依次占住两处，把白子提走。','B1 A1 A2'],
 ['02 · 边上的三口气','边上多一口气。白方在远处脱先时，继续收紧包围。','D1 E1 F1 C8 E2'],
 ['03 · 中央的四口气','上下左右才算气，斜角不算。试着提掉天元的白子。','D5 E5 F5 C3 E4 G7 E6'],
 ['04 · 连接与逃生','黑棋被压在角落，只剩一口气。向上长出，增加外气。','A1 B1 A2 B2 A3'],
 ['05 · 打吃两子','相连两子共用外气，填完最后一口气，一次可提掉整块。','A2 A1 B2 B1 C1'],
 ['06 · 真眼','围住一个单点，对方不能在此自杀。观察左下角怎样形成一个眼。','A2 H8 B1 H7 B2'],
 ['07 · 两眼活棋','用边线围出两个独立的眼位。对手不能只下一手同时填住两个眼。','A2 H8 B2 H7 C2 H6 D2 H5 D1 H4 B1'],
 ['08 · 虎口','三子围着同一空点形成虎口。若白棋投入，黑方可从最后一气提掉。','C4 G7 D3 G6 E4 D4 D5'],
 ['09 · 断与接','两颗黑子间隔一格，白棋贴近断点。先补住，两个方向就能共用外气。','C4 G7 E4 D5 D4'],
 ['10 · 打劫','黑棋提掉角上的白子。白不能立即回提，先在别处找劫材，再回来争夺。','A2 A1 D4 B2 F6 C1 B1 D5 D6 A1'],
 ['小棋盘 · 对角星','9 路棋盘先占角，再用天元照顾全局。','C3 G7 G3 C7 E5'],
 ['小棋盘 · 小目','小目不对称，下一手可以向较开阔的边延伸。','C4 G6 D7 F3 C6'],
 ['13 路 · 星位布局','先分占对角两个星位，再沿边拆开。','D4 K10 K4 D10 G4',13],
 ['19 路 · 二连星','连续占同一边两个星位，为后续向中央发展留空间。','D4 Q16 D16 Q4 K4',19],
 ['19 路 · 三连星','在二连星之间补上边星，强调外势与中央配合。','D4 Q16 D16 Q4 D10',19],
 ['19 路 · 小目守角','在小目旁补一手小飞，构筑角部根据地。','D3 Q16 F4 D16 Q4',19],
 ['19 路 · 点三三','深入对方星位下方取角。沿边长出，体会角地与外势的交换。','D4 C3 C4 D3 E3 E2 E4 F2',19]
].map(([title,text,path,n=9])=>({title,text,n,moves:path.split(' ').map(p=>[-1,columns.indexOf(p[0])+(n-Number(p.slice(1)))*n])}))
export default {valid:(s,[a,i])=>a===-1&&(i===-1||!!place(s,i)),names:['黑方','白方'],make,legal,play,analyze,courses,area,chain,adjudicate,columns,sizes:[19,13,9],stones:true,scale:100,
 status:s=>'提子　黑 '+s.taken[0]+' · 白 '+s.taken[1]+(s.pass?'　上手停着':''),
 rules:'黑先，禁自杀和全局同形。连续两次停着按盘面数子，白贴 7.5 目。点棋子可查看整块棋的气。双方停着后按盘面结算，可点「标记死子」整块调整。若有争议可悔棋续弈。'}
