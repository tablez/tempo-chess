const dirs=[[1,0],[0,1],[1,1],[1,-1]]
function make(n=15){return {n,t:1,b:Array(n*n).fill(0),steps:0}}
function legal(s){return s.b.flatMap((p,i)=>p?[]:[[-1,i]])}
function streak({n,b},i,t){
 for(let [x,y] of dirs){
  let cells=[i]
  for(let f of [1,-1]){
   for(let a=i%n+f*x,c=Math.floor(i/n)+f*y;a>=0&&a<n&&c>=0&&c<n&&b[a+c*n]===t;a+=x*f,c+=y*f)cells.push(a+c*n)
  }
  if(cells.length>=5)return cells
 }
}
function play(s,[,i]){
 let o={n:s.n,b:s.b.slice(),t:-s.t,steps:s.steps+1}
 o.b[i]=s.t
 let cells=streak(o,i,s.t)
 if(cells){o.win=s.t;o.glow=cells}
 else if(o.steps===o.b.length)o.win=0
 return o
}
// Scores describe threats that include the proposed point, including broken lines.
function shape(b,n,i,t){
 let fours=0,threes=0,v=0
 for(let [dx,dy] of dirs){
  let row=''
  for(let d=-4;d<=4;d++){
   const x=i%n+d*dx,y=(i/n|0)+d*dy
   row+=!d?'X':x<0||y<0||x>=n||y>=n?'#':['#','.','X'][1+t*b[y*n+x]]
  }
  let finish=0,open=0,minor=0
  for(let h=0;h<=4;h++){
   let r=row.slice(h,h+5)
   if(r.includes('#'))continue
   let k=0
   for(let c of r)if(c==='X')k++
   if(k===5)return 900000
   if(k===4)finish|=1<<(h+r.indexOf('.'))
   if(k===3){minor+=36;if((r.startsWith('.')&&r.endsWith('.'))||(r.startsWith('.')&&row[h+5]==='.')||(r.endsWith('.')&&row[h-1]==='.'))open++}
   if(k===2)minor+=7
  }
  if(finish&(finish-1))return 85000
  if(finish)fours++
  else if(open)threes++
  v+=minor
 }
 if(fours>=2||fours&&threes)return 47000
 if(threes>=2)return 19000
 return fours*4400+threes*1100+v
}
function choices(s,radius=1,actual){
 const {n,b,t}=s,m=n>>1,set=new Set()
 for(let i=0;i<b.length;i++)if(b[i]){
  for(let y=Math.max(0,Math.floor(i/n)-radius);y<=Math.min(n-1,Math.floor(i/n)+radius);y++)
   for(let x=Math.max(0,i%n-radius);x<=Math.min(n-1,i%n+radius);x++)if(!b[x+y*n])set.add(x+y*n)
 }
 if(!set.size)set.add(m*n+m)
 if(actual)set.add(actual[1])
 return [...set].map(i=>{
  let a=shape(b,n,i,t),d=shape(b,n,i,-t)
  return {m:[-1,i],a,d,v:Math.max(a,d*.91)+Math.min(a,d)*.22+2*n-Math.abs(i%n-m)-Math.abs((i/n|0)-m)}
 }).sort((a,b)=>b.v-a.v)
}
function analyze(s,l,actual){
 const rows=choices(s,2,actual),deadline=performance.now()+[90,340,950][l]
 // Verify forcing fours before applying the positional evaluation. Each reply
 // must cover the only winning point unless the defender can win immediately.
 function forceAfter(pos,depth){
  if(performance.now()>=deadline||pos.win!==undefined)return null
  const defenses=choices(pos)
  if(defenses.some(r=>r.a>=900000))return null
  const blocks=defenses.filter(r=>r.d>=900000)
  if(!blocks.length)return null
  const reply=blocks[0].m
  if(blocks.length>=2)return [reply,blocks[1].m]
  if(!depth)return null
  const child=play(pos,reply)
  if(child.win!==undefined)return null
  for(const attack of choices(child,2)){
   if(attack.a<4400)continue
   if(attack.a>=900000)return [reply,attack.m]
   const path=forceAfter(play(child,attack.m),depth-1)
   if(path)return [reply,attack.m,...path]
   if(performance.now()>=deadline)break
  }
  return null
 }
 const danger=rows.filter(r=>r.d>=900000).length
 function read(pos,depth,alpha,beta){
  const moves=choices(pos)
  if(!depth||moves[0].a>=900000||performance.now()>deadline)return [moves[0].a>=900000?900000:moves[0].v*.6,[moves[0].m]]
  let best=-Infinity,path=[]
  for(let r of moves.slice(0,depth>2?5:4)){
   let child=play(pos,r.m)
   let [v,pv]=child.win!==undefined?[0,[]]:read(child,depth-1,-beta,-alpha)
   let score=r.v*.26-.92*v
   if(score>best){best=score;path=[r.m,...pv]}
   alpha=Math.max(alpha,score)
   if(alpha>=beta||performance.now()>deadline)break
  }
  return [best,path]
 }
 const shortlist=rows.slice(0,10)
 const real=rows.find(r=>r.m[1]===actual?.[1])
 if(real&&!shortlist.includes(real))shortlist.push(real)
 for(let row of shortlist){
  let {a,d,m}=row
  row.why=a>=900000?'连成五子，直接获胜。':d>=900000?(danger>1?'对方有多个成五点，单次封堵已无法全部防住。':'封住对方唯一一步就能成五的点。'):a>=85000?'形成活四，两端都能成五。':d>=85000?'占住对方形成活四的要点。':a>=19000?'制造两条进攻线，对方很难兼顾。':d>=19000?'破坏对方的双重威胁。':a>=4400?'制造冲四，迫使对手防守。':a>=1100?'形成活三，争取下一手做活四。':d>=1100?'压缩对方延伸的空间。':'靠近中心或已有棋子，保留多个方向。'
  row.pv=[m]
  if(a>=900000){row.v=1000000;continue}
  const child=play(s,m)
  if(child.win===0){row.v=0;continue}
  const [v,pv]=read(child,0,-Infinity,Infinity)
  row.v=row.v*.36-v*.92;row.pv.push(...pv)
 }
 for(const row of shortlist){
  if(row.a>=900000||row.a<4400||danger&&row.d<900000)continue
  const path=forceAfter(play(s,row.m),[0,1,3][l])
  if(path){
   row.pv=[row.m,...path];row.forced=true;row.v=980000-path.length*10
   row.why=path.length===2?'留下两个成五点，对方只能封住一个。':'连续冲四，迫使对方依次封堵，最后留下两个成五点。'
  }
 }
 for(let depth=1;depth<=[0,2,4][l]&&performance.now()<deadline;depth++){
  let batch=[]
  for(let r of shortlist){
   if(r.forced||r.a>=900000||s.steps+1===s.b.length)continue
   let [v,pv]=read(play(s,r.m),depth,-Infinity,Infinity)
   if(performance.now()>deadline)break
   batch.push([r,(Math.max(r.a,r.d*.91)+Math.min(r.a,r.d)*.22)*.26-.92*v,[r.m,...pv]])
  }
  if(performance.now()<=deadline)for(let [r,v,pv] of batch){r.v=v;r.pv=pv}
 }
 return shortlist.sort((a,b)=>b.v-a.v)
}
const courses=[
 ['01 · 一条线','练习横向成五。双方交替摆子，看清最后一步的胜负。','H8 H9 I8 I9 J8 J9 K8 K9 L8'],
 ['02 · 斜线也算','沿右上方延伸，注意棋盘上的两组斜线。','F6 F7 G7 G8 H8 H9 I9 I10 J10'],
 ['03 · 活三','三颗连续的棋子两边都还有空间。防守方应先限制一端。','H8 H9 I8 G9 J8 G8'],
 ['04 · 断点成五','两边分别有两颗棋子时，寻找中间空下的一格。','F8 F9 G8 G9 I8 I9 J8 J9 H8'],
 ['05 · 挡冲四','白棋一端已被黑棋堵住，黑棋下一手必须封另一端。','E8 F8 H9 G8 J9 H8 K9 I8 J8'],
 ['06 · 双活三','先分别在两条线上放两子，再抢交叉点，让对手顾此失彼。','G8 C3 I8 C4 H7 E3 H9 E5 H8'],
 ['07 · 活四必胜','三子两端都空时，再延伸一步，白方封一端后从另一端取胜。','G8 G9 H8 H9 I8 I9 J8 F8 K8'],
 ['08 · 反击优先','双方都有四子。先检查自己可否一步获胜，再考虑封堵。','F7 F8 G7 G8 H7 H8 I7 I8 J7'],
 ['直止开局 · 紧凑型','从天元出发，白直邻，黑以斜向连子保留变化。','H8 H9 I9 G7 I8 I7'],
 ['斜止开局 · 争中心','白棋先占斜邻点，防守时兼顾中心两侧。','H8 I9 G8 I8 I7 G9'],
 ['直止开局 · 跳一','用跳一扩大控制范围，留心断点被抢占。','H8 H9 J8 I8 I9 G7'],
 ['斜止开局 · 交叉','通过交叉子力寻找横竖斜的多方向威胁。','H8 I9 I8 G8 J8 K8 H9']
].map(([title,text,path])=>({title,text,moves:path.split(' ').map(p=>[-1,p.charCodeAt(0)-65+(15-Number(p.slice(1)))*15])}))
export default {valid:(s,[a,i])=>a===-1&&s.b[i]===0,names:['黑方','白方'],make,legal,play,analyze,courses,sizes:[15,13,19],stones:true,scale:1000,
 rules:'自由五子棋，黑先。横、竖、斜任一方向连成五子或更多即胜，不设禁手。棋盘满且没有连五时和棋。'}
