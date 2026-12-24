import {positionRules,same} from './lab-position.js?rev=zc28'
import {simulation,rawStep} from './duel-model.js?rev=zc23'
import {position} from './daily-tasks.js?rev=zc12'
import {topic} from './lab-store.js?rev=zc11'

export const games=['chess','xiang','go','five']
export function boardModel(seed,Engine){
 const {k,n,line}=seed,intl=k==='chess'
 if(!games.includes(k)||!Array.isArray(line)||line.length>48||!Number.isInteger(seed.at)||seed.at<0||seed.at>line.length||
    ![0,1].includes(seed.side)||!['tree','lines'].includes(seed.source)||typeof seed.title!=='string'||seed.title.length>64)throw Error('无效的起点')
 const rules=positionRules(k,n,Engine),g=rules.g
 const origin=intl?{fen:new Engine().fen(),state:position(new Engine())}:{state:g.make(n)}
 const task={...rules,k,origin}
 const sim=simulation(task,{moves:[]},Engine),book=[sim.root]
 function next(f,m){
  if(intl&&typeof m==='string'&&/^[a-h][1-8][a-h][1-8][qbrn]?$/.test(m))return sim.play(f,m)
  if(!Array.isArray(m)||m.length<2||m.length>3||!Number.isInteger(m[0])||!Number.isInteger(m[1]))return null
  const legal=rules.legal(f).find(x=>x.move[0]===m[0]&&x.move[1]===m[1]&&(x.move[2]||'')===(m[2]||''))
  return legal&&sim.play(f,legal.raw)
 }
 for(const m of line){
  const f=next(book.at(-1),m)
  if(!f)throw Error('参考棋谱无法还原')
  book.push(f)
 }
 function replay(at,moves){
  if(!Array.isArray(moves)||moves.length>16||!book[at]||book[at].end)throw Error()
  const run=book.slice(0,at+1)
  for(const m of moves){
   const f=next(run.at(-1),m)
   if(!f||!same(rawStep(f),m))throw Error('进度无法还原')
   run.push(f)
  }
  return run
 }
 function deviation(run){
  const n=Math.min(run.length,book.length)
  for(let j=1;j<n;j++)if(!same(rawStep(run[j]),rawStep(book[j])))return j
  return 0
 }
 function trail(start,path){
  const frames=[start]
  for(const m of path.slice(0,8)){
   const f=sim.play(frames.at(-1),m)
   if(!f)break
   frames.push(f)
  }
  return frames
 }
 return {...sim,...rules,k,n,book,trail,replay,deviation}
}
export function choose(rows,style,ref,previous){
 let options=rows
 if(style==='best'||rows.length===1)return rows[0]
 if(style==='vary'&&ref)options=rows.filter(r=>!same(r.path[0],ref))
 if(previous&&options.length>1)options=options.filter(r=>!same(r.path[0],previous))
 return options[Math.floor(Math.random()*options.length)]
}
export function chessReason(frame){
 if(frame.end)return frame.reason
 if(frame.check)return '将军，先看对方能否应将并反击。'
 if(frame.label.startsWith('O-O'))return '易位，让王远离中心并连接双车。'
 if(frame.label.includes('x'))return '发生吃子，比较交换后的子力与主动权。'
 return frame.depth<=16?'比较双方出子速度、中心控制与王的安全。':'留意没有保护的棋子和对方的直接威胁。'
}
export function report(model,run,i,analysis,post,title){
 const {k,n}=model,actual=run[i],before=run[i-1],intl=k==='chess'
 const clean=r=>{
  const line=model.trail(before,r.path)
  if(line.length<2)return null
  return {path:line.slice(1).map(rawStep),value:r.value,why:intl?chessReason(line[1]):r.why}
 }
 const lines=analysis.rows.map(clean).filter(Boolean)
 if(!lines.length)throw Error('未找到合法建议')
 const raw=rawStep(actual),match=lines.findIndex(x=>same(x.path[0],raw))
 let real=analysis.real&&clean(analysis.real)
 if(intl){
  const reply=post?.rows[0]
  const value=match>=0?lines[match].value:actual.end?actual.win?100000:0:-reply?.value
  real={value,why:chessReason(actual),path:model.trail(before,[raw,...(reply?.path||[])]).slice(1).map(rawStep)}
 }
 if(!real||!same(real.path[0],raw))real=lines[match]||{path:[raw],why:'实战未列入候选。'}
 const loss=Number.isFinite(real.value)?Math.max(0,Math.round(lines[0].value-real.value)):null
 const good=match===0||match>0&&loss!==null&&loss<=(intl&&Math.abs(lines[0].value)<99000?30:0)
 const mark=!good&&loss!==null&&loss>=(intl?40:model.g.scale)
 const moves=run.slice(1,i+1).map(rawStep)
 const card={k,n,title,moves,lines,real:{path:real.path,why:real.why},played:run.slice(i,i+8).map(rawStep),
  source:analysis.source,loss,theme:topic(k,lines[0].why,i)}
 return {card,mark,good,i,match}
}
