const animals=' 鼠猫狗狼豹虎狮象'
const den=i=>i===3?-1:i===59?1:0
const trap=i=>[2,4,10].includes(i)?-1:[58,60,52].includes(i)?1:0
const wet=i=>i>=21&&i<42&&[1,2,4,5].includes(i%7)
const sym=p=>animals[Math.abs(p)]
function layout(){
 let points=[],svg=''
 for(let i=0;i<63;i++){
  let x=i%7+.5,y=(i/7|0)+.5
  points.push([x,y])
  const color=wet(i)?'#95cce3':trap(i)?'#eab891':den(i)?'#f4d580':(x+y)%2?'#d2dfa9':'#e1e9c3'
  svg+='<rect x="'+(x-.5)+'" y="'+(y-.5)+'" width="1" height="1" stroke="#ffffff88" fill="'+color+'"/>'
  if(wet(i)||den(i)||trap(i))svg+='<text x="'+x+'" y="'+y+'" style="fill:#4e6155">'+(den(i)?'兽穴':trap(i)?'陷阱':'〰')+'</text>'
 }
 return {w:7,h:9,points,svg}
}
function make(){
 const b=Array(63).fill(0)
 for(let [i,p] of [[0,7],[6,6],[8,3],[12,2],[14,1],[16,5],[18,4],[20,8]]){b[i]=-p;b[62-i]=p}
 return {n:7,b,t:1,quiet:0,trail:[b.join('')+'r']}
}
function legal({t,b}){
 const moves=[]
 b.forEach((p,i)=>{
  let rank=p*t
  if(rank<=0)return
  for(let d of [-1,1,-7,7]){
   if(d===1&&i%7===6||d===-1&&i%7===0)continue
   let j=i+d
   if(wet(j)&&(rank===6||rank===7)){
    while(wet(j)&&!b[j])j+=d
    if(wet(j))continue
   }
   if(j<0||j>=63||den(j)===t||b[j]*t>0||wet(j)&&rank!==1)continue
   if(b[j]){
    if(wet(i)!==wet(j))continue
    let enemy=-t*b[j]
    if(trap(j)!==t&&(rank===8&&enemy===1||rank<enemy&&!(rank===1&&enemy===8)))continue
   }
   moves.push([i,j])
  }
 })
 return moves
}
function play(s,[a,d],remember=true){
 let b=s.b.slice(),o={b,n:7,t:-s.t,quiet:b[d]?0:s.quiet+1}
 b[d]=b[a];b[a]=0
 if(remember)o.trail=(s.b[d]?[]:s.trail||[]).concat(b.join('')+(o.t===1?'r':'b'))
 if(den(d)||!legal(o).length)o.win=s.t
 else if(o.quiet>=100)o.win=0
 return o
}
function score(s,t){
 if(s.win!==undefined)return s.win*t*50000
 let total=0
 s.b.forEach((p,i)=>{
  if(!p)return
  let side=Math.sign(p),r=Math.abs(p),dist=Math.abs(i%7-3)+(side===1?i/7|0:8-(i/7|0))
  total+=side*t*([0,420,210,245,290,340,560,660,680][r]+(12-dist)*14+(dist===1?550:0))
 })
 return total
}
function analyze(s,l){
 function search(pos,depth,alpha,beta){
  if(!depth||pos.win!==undefined)return [score(pos,pos.t),[]]
  let top=-Infinity,line=[]
  for(let m of legal(pos)){
   let [v,pv]=search(play(pos,m,false),depth-1,-beta,-alpha)
   if(-v>top){top=-v;line=[m,...pv]}
   alpha=Math.max(alpha,top);if(alpha>=beta)break
  }
  return [top,line]
 }
 return legal(s).map(m=>{
  const [a,d]=m,child=play(s,m),[v,pv]=search(child,l,-Infinity,Infinity)
  const repeats=child.trail.filter(x=>x===child.trail.at(-1)).length-1
  return {m,v:-v-Math.min(350,repeats*90),pv:[m,...pv],why:den(d)?'进入对方兽穴，直接获胜。':s.b[d]?'吃掉对方的'+sym(s.b[d])+'，留意身后的保护。':Math.abs(a-d)>7?'跳过河流，快速换到另一侧。':'调整防线，兼顾自己的兽穴和对方的入口。'}
 }).sort((a,b)=>b.v-a.v)
}
const coord=i=>'ABCDEFG'[i%7]+(9-(i/7|0))
function selection(s,i,moves){
 const captures=moves.filter(m=>s.b[m[1]]).map(m=>sym(s.b[m[1]]))
 const rank=Math.abs(s.b[i])
 const note=captures.length?'可吃'+captures.join('、'):rank===1?'可下水、吃象':rank===8?'小心对方的鼠':rank===7||rank===6?'河中无鼠可跳':'同级或更弱可吃'
 return sym(rank)+' · '+moves.length+' 个落点 · '+note
}
const status=s=>'在场　红 '+s.b.filter(x=>x>0).length+' · 黑 '+s.b.filter(x=>x<0).length
export default {status,selection,ranks:animals.trim().split('').reverse(),names:['红方','黑方'],sym,layout,make,legal,play,analyze,scale:100,coord:(_,i)=>coord(i),label:(s,[a,d])=>sym(s.b[a])+coord(a)+'→'+coord(d),
 rules:'进入敌方兽穴或使对方无子可走即胜。象、狮、虎、豹、狼、狗、猫、鼠按强弱排列，同级可吃，鼠可吃象而象不可吃鼠。仅鼠可下水，水陆之间不能互吃。狮虎能跳河，河中有鼠拦路就不能跳。敌子进入己方陷阱后任何己子均可吃。100 步无吃子和棋。'}
