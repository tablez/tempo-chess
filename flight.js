const points=[],colors=['#e6bc5f','#d85d48','#529a7a','#4386bf']
for(let quadrant=0;quadrant<4;quadrant++){
 for(let i=0;i<13;i++){
  let x=i===0?7:i<=6?6:12-i,y=i===0?14:i<=6?15-i:8
  for(let j=0;j<quadrant;j++)[x,y]=[14-y,x]
  points.push([x+1,y+1])
 }
}
for(let t of [1,-1])for(let j=6;j>=1;j--)points.push([8,8+t*j])
for(let t of [1,-1])for(let j=0;j<4;j++)points.push([8+t*(3+(j%2)*2),8+t*(3+(j>>1)*2)])
function layout(){
 let svg='<rect width="16" height="16" fill="#f6f1df" stroke="none"/><path d="M'+points.slice(0,52).map(p=>p.join(' ')).join('L')+'Z" fill="none" stroke="#fff" stroke-width=".98"/>'
 for(let [x,y,c] of [[12,12,1],[4,4,3],[4,12,2],[12,4,0]]){
  svg+='<rect x="'+(x-2)+'" y="'+(y-2)+'" width="4" height="4" rx=".7" fill="'+colors[c]+'" fill-opacity=".22" stroke="none"/>'
 }
 points.forEach(([x,y],i)=>{
  let color=colors[i<52?i%4:i<58||i>=64&&i<68?1:3]
  svg+='<circle cx="'+x+'" cy="'+y+'" r=".46" fill="'+color+'" fill-opacity="'+(i>=64?.35:.86)+'" stroke="white"/>'
  if(i<64)svg+='<text x="'+x+'" y="'+y+'" style="fill:white;font-size:.4px">'+([1,27].includes(i)?'起':i===57||i===63?'终':(i<52?'·':(i-52)%6+1))+'</text>'
 })
 svg+='<text x="8" y="8" style="font-size:.78px;fill:#395444">★</text>'
 return {w:16,h:16,points,svg}
}
function pos(j,d){
 if(d<0)return 64+j
 if(d>=52)return (j<4?52:58)+d-52
 return (d+(j<4?1:27))%52
}
export function build(p,t,quickLaunch){
 let b=Array(72).fill(0)
 p.forEach((d,j)=>{if(d<57)b[pos(j,d)]+=j<4?1:-1})
 let o={b,p,n:16,t,quickLaunch}
 if(p.slice(0,4).every(x=>x===57))o.win=1
 if(p.slice(4).every(x=>x===57))o.win=-1
 return o
}
function make(n,quickLaunch=false){return build(Array(8).fill(-1),1,quickLaunch)}
function next(d,die){
 if(d===-1)return 0
 let x=d+die
 if(x>57)return 114-x
 if(x>0&&x<=44&&x%4===0)x+=4
 return x
}
function legal(s,die=s.roll){
 if(!die)return []
 let moves=[],offset=s.t===1?0:4
 for(let j=offset;j<offset+4;j++){
  const d=s.p[j],a=pos(j,d)
  if(d===57||d<0&&!(s.quickLaunch?die%2===0:die===6)||moves.some(m=>m[0]===a))continue
  moves.push([a,pos(j,next(d,die)),die])
 }
 return moves.length?moves:[[-1,-1,die]]
}
function play(s,[a,d,die]){
 let p=s.p.slice(),route=[]
 if(a>=0){
  let i=p.findIndex((x,j)=>x<57&&pos(j,x)===a)
  const start=p[i]
  p[i]=next(start,die)
  route.push(a)
  if(start>=0)for(let step=1;step<=die;step++){
   const x=start+step
   route.push(pos(i,x>57?114-x:x))
  }
  if(route.at(-1)!==d)route.push(d)
  if(d<52)p.forEach((x,j)=>{if((j<4)!==(i<4)&&pos(j,x)===d)p[j]=-1})
 }
 return {...build(p,die===6?s.t:-s.t,s.quickLaunch),route}
}
function analyze(s){
 return legal(s).map(m=>{
  let child=play(s,m),capture=s.b[m[1]]*s.t<0
  let v=child.p.reduce((sum,x,j)=>sum+(x===57?85:x)*(j<4?1:-1)*s.t,0)
  return {m,v,pv:[m],why:m[0]<0?'没有飞机可以移动。':capture?'撞回对方飞机，拉开进度差。':m[0]>=64?'让更多飞机进入跑道。':'优先利用同色跳跃，争取准确到达终点。'}
 }).sort((a,b)=>b.v-a.v)
}
const landed=s=>[s.p.slice(0,4),s.p.slice(4)].map(a=>a.filter(x=>x===57).length)
function choices(s,allowed){
 return allowed.filter(m=>m[0]>=0).map(([a,d,die])=>{
  const j=s.p.findIndex((x,i)=>x!==57&&pos(i,x)===a),start=s.p[j]
  const label=d===57||d===63?'到达终点':s.b[d]*s.t<0?'撞回对手':start<0?'起飞':start+die>57?'折返':next(start,die)>start+die?'跳 4 格':'前进 '+die+' 格'
  return {a,d,label,id:j%4+1}
 })
}
export default {landed,choices,names:['红方','蓝方'],make,legal,play,analyze,layout,dice:true,scale:6,
 sym:(p,s,i)=>Math.abs(p)>1?'×'+Math.abs(p):'✈<small>'+(s.p.findIndex((x,j)=>x!==57&&pos(j,x)===i)%4+1)+'</small>',
 coord:(_,i)=>i>=64?'机库 '+((i-64)%4+1):'航点 '+(i+1),
 label:(s,[a,d,r])=>r+'点 · '+(a<0?'跳过':a>=64?'起飞':d===57||d===63?'到达':(a+1)+'→'+(d+1)),
 status:s=>'已到达　红 '+landed(s)[0]+' · 蓝 '+landed(s)[1],
 rules:'双人简版。轻松模式掷 2、4、6 可起飞，经典模式掷 6 起飞。掷 6 可再掷一次，没有可移动的飞机会自动过回合。点亮起的飞机或左侧对应按钮，按点数顺行，外圈前 44 步落在同色点跳 4 格。落在对方飞机上把它们送回机库，己方叠放时每次只走一架。绕一圈进入本方彩色跑道，超过终点需反弹，四架全部到达获胜。'}
