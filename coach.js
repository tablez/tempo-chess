'use strict'
// Derive threats from legal moves on the actual board. Avoid assigning motives to quiet moves.
const points={k:0,p:1,n:3,b:3,r:5,q:9}
function attacks(g,s){
 let p=g.get(s),out=[]
 if(!p)return out
 const lines=[[1,0],[0,1],[-1,0],[0,-1]],diags=[[1,1],[1,-1],[-1,-1],[-1,1]]
 let dirs={p:[[1,p.color==='w'?1:-1],[-1,p.color==='w'?1:-1]],k:lines.concat(diags),b:diags,r:lines,q:lines.concat(diags),n:[[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]]}[p.type]
 for(let [dx,dy] of dirs){
  let x=s.charCodeAt(0)-97,y=+s[1]
  for(let step=0;step<('brq'.includes(p.type)?7:1);step++){
   x+=dx;y+=dy
   if(x<0||x>=8||y<1||y>8)break
   let t='abcdefgh'[x]+y
   out.push(t)
   if(g.get(t))break
  }
 }
 return out
}
function checkRay(g,by){
 let king,from
 for(let s of g.SQUARES){
  const p=g.get(s)
  if(p?.type==='k'&&p.color!==by)king=s
 }
 for(let s of g.SQUARES)if(g.get(s)?.color===by&&attacks(g,s).includes(king)){from=s;break}
 if(!from)return ''
 let type=g.get(from).type
 if(!'qrb'.includes(type))return pieceNames[type]+'在 '+from+' 将军'
 let dx=Math.sign(king.charCodeAt(0)-from.charCodeAt(0)),dy=Math.sign(king[1]-from[1]),ray=[from]
 for(let i=1;i<8&&ray.at(-1)!==king;i++)ray.push(String.fromCharCode(from.charCodeAt(0)+dx*i)+(+from[1]+i*dy))
 return pieceNames[type]+'沿 '+ray.join('–')+' 将军'
}
function idea(fen,m,path,n){
 const g=new Chess(fen)
 if(!m||!g.move(m))return ''
 if(g.in_checkmate())return checkRay(g,m.color)+'。对方既不能逃王，也无法挡将或吃掉将军的棋子。'
 if(g.in_stalemate())return '对方没有合法走法，王也没被将军。逼和。'
 if(m.promotion||m.flags.includes('e')||m.flags.includes('q')||m.flags.includes('k'))return explain(m,path,n)
 const attacked=attacks(g,m.to)
 const targets=attacked.filter(s=>g.get(s)?.color===g.turn()&&g.get(s)?.type!=='p')
 const centre=attacked.filter(s=>/^[de][45]$/.test(s))
 const describe=s=>s+' 的'+pieceNames[g.get(s).type]
 const intro=pieceNames[m.piece]+'从 '+m.from+' 到 '+m.to+'，'
 if(targets.length>1&&m.piece!=='k')return intro+'同时攻击'+targets.map(describe).join('和')+'。'
 if(g.in_check())return checkRay(g,m.color)+'，对方有 '+g.moves().length+' 种合法应将。'
 if(m.captured)return explain(m,path,n)
 if(targets.length&&m.piece!=='k')return intro+'攻击'+describe(targets[0])+'，留意它的保护子。'
 if(centre.length)return intro+'控制 '+centre.join('、')+'。'+(n<18&&'nb'.includes(m.piece)?'出动轻子，参与中心争夺。':'')
 if(n<18&&m.piece==='p'){
  let before=new Chess(fen)
  let released=g.SQUARES.filter(s=>g.get(s)?.color===m.color&&'bq'.includes(g.get(s).type)&&attacks(g,s).length>attacks(before,s).length)
  if(released.length)return intro+'为'+released.map(describe).join('和')+'打开通路。'
 }
 return explain(m,path,n)
}
function refutation(fen,path,side){
 if(!path.length)return ''
 let r=path[0],g=new Chess(fen)
 g.move(r)
 if(g.in_checkmate())return '对手只需 '+r.san+'，'+checkRay(g,r.color)+'，直接将死。'
 let msg='对方可走 '+path.slice(0,Math.min(4,path.length)).map(m=>m.san).join(' → ')+'。'
 if(r.captured)msg+='第一着就吃掉 '+(r.flags.includes('e')?r.to[0]+r.from[1]:r.to)+' 的'+pieceNames[r.captured]+'。'
 let swing=0,count=0
 for(let m of path.slice(0,4)){
  if(m.captured){swing+=(m.color===side?1:-1)*points[m.captured];count++}
  if(m.promotion)swing+=(m.color===side?1:-1)*(points[m.promotion]-1)
 }
 if(count>1&&swing<0)msg+='这段交换中，'+sideName(side)+'净损约 '+(-swing)+' 兵的子力。'
 return msg
}
function explainVerdict(k,session){
 const m=moves[k],pre=session.scores[k],post=session.scores[k+1],fen=session.positions[k]
 const seq=variation(fen,pre.choices[0].pv),reply=post.choices[0]?variation(session.positions[k+1],post.choices[0].pv):[]
 let same=seq[0].san===m.san,v=session.labels[k]
 let after=sideName(m.color)+'实战 '+m.san+lossText(v)+'。'
 if(reply[0]?.san.endsWith('#')&&!same)after+=refutation(session.positions[k+1],reply,m.color)
 else{
  after+=idea(fen,m,[m,...reply],k)
  if(!same&&reply.length)after+=' '+refutation(session.positions[k+1],reply,m.color)
 }
 const better=same?'推荐与实战一致。':'推荐 '+seq[0].san+'。'+idea(fen,seq[0],seq,k)
 return {after,better}
}
