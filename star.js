const points=[],rows=[],map=new Map()
for(let y=0;y<=16;y++){
 const count=y<4?y+1:y>12?17-y:9+Math.abs(8-y)
 for(let x=13-count;x<=11+count;x+=2){
  map.set(x+','+y,points.length);rows.push([x,y]);points.push([1+x/2,1+y*.866])
 }
}
const graph=rows.map(([x,y])=>[[2,0],[-2,0],[1,1],[-1,-1],[1,-1],[-1,1]].map(([dx,dy])=>[map.get([x+dx,y+dy]+''),map.get([x+dx*2,y+dy*2]+'')]))
function layout(){
 let svg=''
 points.forEach(([x,y],i)=>{
  for(let [p] of graph[i])if(p>i)svg+='<path d="M'+x+' '+y+'L'+points[p].join(' ')+'"/>'
 })
 points.forEach(([x,y],i)=>{svg+='<circle cx="'+x+'" cy="'+y+'" r=".37" fill="'+(i<10?'#afcfe3':i>=111?'#efb297':'#f9e8cb')+'"/>'})
 return {w:14,h:15.856,points,svg}
}
function make(){return {n:17,t:1,b:points.map((_,i)=>i<10?-1:i>=111?1:0),round:0}}
function route(b,a,d){
 if(graph[a].some(([p])=>p===d))return [a,d]
 const paths=new Map([[a,[a]]])
 for(const [point,path] of paths)for(const [mid,next] of graph[point]){
  if(mid===a||!b[mid]||b[next]!==0||paths.has(next))continue
  if(next===d)return path.concat(d)
  paths.set(next,path.concat(next))
 }
 return [a,d]
}
function legal({b,t}){
 let moves=[]
 b.forEach((p,a)=>{
  if(p!==t)return
  let paths=new Set([a])
  for(let [d] of graph[a])if(b[d]===0)moves.push([a,d])
  for(let i of paths)for(let [mid,d] of graph[i]){
   if(mid!==a&&b[mid]&&b[d]===0&&!paths.has(d)){
    paths.add(d);moves.push([a,d])
   }
  }
 })
 return moves
}
function play(s,[a,d]){
 const b=s.b.slice(),t=s.t,round=s.round+1
 b[d]=t;b[a]=0
 const out={n:17,b,t:-t,round,route:route(s.b,a,d)}
 if((t===1?b.slice(0,10):b.slice(-10)).every(p=>p===t))out.win=t
 else if(round>=600)out.win=0
 return out
}
function distance(i,t){
 let [x,y]=rows[i],r=t===1?y:16-y
 return r*13+Math.abs(x-12)*1.3+(r>11?12:0)+(r>3?18:0)
}
function score(s,[a,d]){return distance(a,s.t)-distance(d,s.t)+distance(a,s.t)*.11}
function analyze(s,l){
 return legal(s).map(m=>{
  let v=score(s,m),pv=[m],child=play(s,m)
  if(child.win===s.t)v=10000
  else if(l){
   let reply=legal(child).sort((a,b)=>score(child,b)-score(child,a))[0]
   if(reply){
    v-=score(child,reply)*.55;pv.push(reply)
    if(l===2){
     const grand=play(child,reply)
     v+=Math.max(0,...legal(grand).map(x=>score(grand,x)))*.34
    }
   }
  }
  return {m,v,pv,why:'优先跨越较远距离，让落后的棋子跟上，保留前方的跳板。'}
 }).sort((a,b)=>b.v-a.v)
}
const coord=(s,i)=>String.fromCharCode(65+rows[i][1])+(i-rows.findIndex(r=>r[1]===rows[i][1])+1)
function selection(s,i,moves){
 const hops=moves.map(m=>route(s.b,i,m[1]).length-1)
 return moves.length+' 个落点 · 最长 '+Math.max(...hops)+' 段'
}
const status=s=>'进营　红 '+s.b.slice(0,10).filter(x=>x===1).length+'/10 · 蓝 '+s.b.slice(-10).filter(x=>x===-1).length+'/10'
export default {status,selection,preview:route,names:['红方','蓝方'],make,legal,play,layout,analyze,coord,label:(s,[a,d])=>coord(s,a)+'→'+coord(s,d),scale:22,
 rules:'双人六角跳棋。每次相邻走一格，或隔一颗任意颜色的棋子跳到空位，可以转向连跳。选中棋子后直接点最终落点，鼠标悬停可预览连跳路线。率先把十颗棋子全部送入对面三角营地获胜。600 步和棋。'}
