import {challenges} from './challenges.js?rev=zc11'
import {square} from './grid.js?rev=zc11'
import xiang from './xiang.js?rev=zc11'
import go from './go.js?rev=zc11'
import five from './five.js?rev=zc11'

export const subjects=['chess','xiang','go','five']
export const games={xiang,go,five}
const pieces=' pnbrqk',names=' 兵马象车后王'
const xy=i=>'abcdefgh'[i%8]+(8-(i>>3))
const index=t=>t.charCodeAt(0)-97+(8-Number(t[1]))*8
const convert=u=>[index(u),index(u.slice(2))]
const same=(m,a)=>m[0]===a[0]&&m[1]===a[1]
function chessLayout(){
 const points=[],symbols=[]
 for(let i=0;i<64;i++){
  const x=i%8,y=i>>3
  points.push([x+.5,y+.5])
  symbols.push('<rect x="'+x+'" y="'+y+'" width="1" height="1" stroke="none" fill="'+((x+y)%2?'#85a795':'#f5ecd6')+'"/>')
  if(y===7)symbols.push('<text x="'+(x+.9)+'" y="7.9" class="edge">'+xy(i)[0]+'</text>')
  if(!x)symbols.push('<text x=".1" y="'+(y+.11)+'" class="edge">'+(8-y)+'</text>')
 }
 return {points,w:8,h:8,svg:symbols.join('')}
}
export function position(game){
 const b=game.board().flat().map(x=>x?pieces.indexOf(x.type)*(x.color==='w'?1:-1):0)
 return {b,n:8,t:game.turn()==='w'?1:-1}
}
export const chess={
 names:['白方','黑方'],layout:chessLayout,coord:(_,i)=>xy(i),
 sym(p){return '<img alt="" draggable="false" src="'+(p>0?'w':'b')+pieces[Math.abs(p)].toUpperCase()+'.svg"><span class="sr">'+names[Math.abs(p)]+'</span>'}
}
function buildChess(id,bank,Engine,openingNames){
 const [fen,r]=bank[id],game=new Engine(fen),state=position(game)
 const legal=game.moves({verbose:true}),moves=legal.map(m=>convert(m.from+m.to))
 const lines=r.choices.map(row=>{
  const demo=new Engine(fen),frames=[{state}]
  for(const u of row.pv.slice(0,6)){
   const m=demo.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||'q'})
   if(!m)break
   frames.push({state:position(demo),move:convert(u),label:m.san})
  }
  return frames
 })
 const best=lines[0][1],answer=best.move,m=legal[moves.findIndex(a=>same(a,answer))]
 const roles=Object.fromEntries([...pieces].map((p,i)=>[p,names[i]]))
 const idea=m.flags.includes('k')||m.flags.includes('q')?'通过易位把王带离中心':m.captured?'用'+roles[m.piece]+'吃掉对方的'+roles[m.captured]:m.san.includes('+')?'将军，迫使对手先应将':'把'+roles[m.piece]+'调到 '+m.to
 const delta=r.choices[0].cp-r.choices[1].cp
 return {g:chess,id,state,moves,answer,lines,title:openingNames[r.opening][0],
  prompt:'轮到'+chess.names[state.t===1?0:1]+'。找出这个开局中 Stockfish 的首选着法。',
  tips:['先检查将军、吃子和对方的直接威胁，再看哪一子可以先手出动。','从 '+m.from+' 的'+roles[m.piece]+'开始，看看它能去哪些格。'],
  correct:a=>same(a,answer),
  feedback(a){
   const row=lines.find(l=>same(l[1].move,a))
   return row?'这也是候选着法。对手可以应 '+(row[2]?.label||'招')+'，再看看其他选择。':'这步合法，试着找出比它更强的候选。'
  },
  compare:j=>{
   const diff=r.choices[0].cp-r.choices[j].cp
   return (j?diff<5000?'比首选低约 '+(diff/100).toFixed(2)+' 兵':'涉及将杀评估':'引擎首选')+'　·　'+(lines[j][2]?'对方可应 '+lines[j][2].label:'已到变化末尾')
  },
  explain:()=>best.label+'，'+idea+'。'+(delta<5000?'相较次选 '+lines[1][1].label+'，引擎评分高约 '+(delta/100).toFixed(2)+' 兵。':'这一步会改变杀棋评估。')+'切换候选可以逐步比较。',
  source:'Stockfish 预先分析 · 深度 '+r.choices[0].depth}
}
function buildBoard(k,id){
 const g=games[k],c=challenges(k)[id],answer=c.moves.at(-1)
 const state=c.moves.slice(0,-1).reduce((s,m)=>g.play(s,m),g.make(c.n))
 const moves=g.legal(state).filter(a=>a[1]>=0)
 const at=i=>square(i,state.n,g.columns)
 const after=a=>g.play(state,a)
 const label=a=>k==='xiang'?g.label(state,a):at(a[1])
 const solution=a=>[{state},{state:after(a),move:a,label:label(a)}]
 const item={id,g,state,answer,moves,source:'局面练习 · '+(id+1)+' / 16',title:c.title.split(' · ')[0],prompt:c.text,
  correct:a=>same(a,answer),solution}
 if(k==='xiang'){
  const piece=g.sym(state.b[answer[0]])
  item.tips=['先列出所有将军手段，再看对方是否可以垫子、吃子或移将。','试着调动盘面上标记的'+piece+'。']
  item.correct=a=>after(a).end==='将死'
  item.feedback=a=>{
   const next=after(a)
   if(!g.check(next.b,next.t))return '这手没有将军。先找能直接攻击对方将帅的位置。'
   const escape=g.legal(next)[0]
   return escape?'还有解围手段，对方可以走 '+g.label(next,escape)+'。':'换个角度进攻。'
  }
  item.explain=a=>label(a)+'。这手将军后，对方移将、垫子、吃掉攻击子都无法解除将军。'
 }else if(k==='go'){
  const taken=a=>after(a).taken[0]-state.taken[0]
  const count=taken(answer)
  item.tips=['从被围的白子出发，把上下左右相连的白子看成一整块。','目标白棋共有 '+count+' 子。它的最后一口气在第 '+(state.n-(answer[1]/state.n|0))+' 行。']
  item.correct=a=>taken(a)===count
  item.feedback=a=>'这步提掉 '+taken(a)+' 子。再数一数目标白棋四周紧邻的空点。'
  item.explain=a=>'黑棋下在 '+label(a)+'，填住白棋最后一口气，整块 '+count+' 颗白子一起离盘。斜向相邻的空点不算气。'
 }else{
  const block=id>=8,axis=['横向','纵向','左上至右下','右上至左下'][id%4]
  item.tips=['找出一条线上已经排好的四颗'+(block?'白子。别急着进攻。':'黑子，注意中间的缺口。'),'沿'+axis+'观察，寻找两段之间的空点。']
  item.feedback=()=>block?'白方还是可以在下一手连成五子。找到两段白棋之间的断点。':'还没形成五连。找一找被空位隔开的两段黑子。'
  item.explain=a=>label(a)+' 位于'+axis+'的断点。'+(block?'封住这里，白棋就无法在下一手直接取胜。':'连接两侧黑子，正好形成五连。')
 }
 return item
}
export function createBank(data,Engine,openingNames){
 const bank=Object.entries(data).filter(([,r])=>r)
 const size=k=>k==='chess'?bank.length:16
 function exercise(k,day,id){
  const offset=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)
  if(!Number.isInteger(id)||id<0||id>=size(k))id=(offset*(k==='chess'?17:5)+subjects.indexOf(k)*3)%size(k)
  return k==='chess'?buildChess(id,bank,Engine,openingNames):buildBoard(k,id)
 }
 return {exercise,size}
}
