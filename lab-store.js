const prefix='tempo.lab.v1.'
export const games=['chess','xiang','go','five']
export const guides={
 '王将安全':'先看将军与应将。有没有一步能限制对方的逃跑路线？',
 '子力交换':'比较交换顺序，数清每次吃子后能回吃的棋子。',
 '开局出子':'比较中心控制、子力发展和王的安全，注意对手下一步的威胁。',
 '子力协调':'先寻找迫使对方回应的一手，再考虑改善位置最差的棋子。',
 '提子与打吃':'找到气最少的一块棋，数清它周围的空点，再检查落子后的气。',
 '连接与救援':'检查己方棋块是否会被切断。能否在补气的同时连接同伴？',
 '布局与收束':'比较边角的效率和双方势力交界处的价值，注意是否该停着。',
 '连续进攻':'先找一步成五的点，再看能否制造两个方向的威胁。',
 '防守要点':'先看双方能否立即成五，再找能同时阻止多条进攻线的位置。',
 '棋形发展':'观察已有棋子的延长线，优先保留多个可以进攻的方向。'
}
export const day=(now=new Date())=>Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000
export function topic(k,why,ply){
 if(k==='five')return /封|对方形成|压缩|破坏|防守要点/.test(why)?'防守要点':/获胜|形成|制造|成五|冲四/.test(why)?'连续进攻':'棋形发展'
 if(k==='go')return /提掉|打吃对方/.test(why)?'提子与打吃':/接应|连起|分隔/.test(why)?'连接与救援':'布局与收束'
 if(/将军|易位|将死|杀棋|困毙|应将|无棋可走/.test(why))return '王将安全'
 if(/吃|兑换|交换|兑子/.test(why))return '子力交换'
 return ply<17?'开局出子':'子力协调'
}
export function boardCard(k,game,i,r){
 const moves=game.moves.slice(0,i),actual=moves.at(-1)
 const real=r.real||r.rows.find(x=>String(x.m)===String(actual))
 const lines=r.rows.slice(0,3).map(x=>({path:x.pv.slice(0,8),value:x.v,why:x.why}))
 const played=game.moves.slice(i-1,i+7).filter(m=>m[0]!==-2)
 return {k,n:game.n,title:game.title||'',moves,lines,played,loss:r.loss,
  real:{path:real?.pv?.slice(0,8)||[actual],why:real?.why||'实战走法未列入候选。'},
  source:'本机启发式评分',theme:topic(k,lines[0].why,i)}
}
function valid(c){
 return c&&games.includes(c.k)&&Array.isArray(c.moves)&&c.moves.length>0&&c.moves.length<=1200&&
  Array.isArray(c.lines)&&c.lines.length>0&&c.lines.length<=3&&[...c.lines,c.real].every(r=>Array.isArray(r?.path)&&r.path.length&&r.path.length<=10)&&Object.hasOwn(guides,c.theme)
}
export function readCards(){
 const cards=[],invalid=[]
 for(const key of Object.keys(localStorage)){
  if(!key.startsWith(prefix))continue
  try{
   const c=JSON.parse(localStorage.getItem(key))
   if(valid(c)&&/^[a-f0-9-]{36}$/i.test(c.id)&&prefix+c.id===key)cards.push(c)
   else invalid.push(key)
  }catch{invalid.push(key)}
 }
 return {cards:cards.sort((a,b)=>b.created-a.created),invalid}
}
const identity=c=>JSON.stringify([c.k,c.n,c.moves])
function write(c){
 try{localStorage.setItem(prefix+c.id,JSON.stringify(c))}
 catch{throw Error('无法写入本机存储，请检查剩余空间和浏览器设置。')}
}
export function collect(items){
 const known=new Map(readCards().cards.map(c=>[identity(c),c]))
 const created=[],existing=[]
 for(const c of items){
  if(!valid(c))throw Error('局面信息不足，请等待该步完成分析。')
  const old=known.get(identity(c))
  if(old){existing.push(old);continue}
  const next={...c,id:crypto.randomUUID(),created:Date.now(),rounds:0,hits:0,streak:0,due:0}
  created.push(next);known.set(identity(c),next)
 }
 const written=[]
 try{for(const c of created){write(c);written.push(c)}}
 catch(e){for(const c of written)localStorage.removeItem(prefix+c.id);throw e}
 return {created,existing}
}
export const due=(c,d=day())=>!c.due||c.due<=d
export function resultOf(c,code,t=Date.now()){
 const hit=code==='hit',today=day(new Date(t))
 // Extra practice before the due date never fast-forwards the review schedule.
 const streak=hit?(c.streak||0)+(due(c,today)?1:0):0
 return {...c,first:c.first??hit,hits:(c.hits||0)+Number(hit),rounds:(c.rounds||0)+1,
  streak,last:t,lastCode:code,cleared:!!(hit||c.cleared),
  due:hit?(due(c,today)?today+[1,3,7,14,30][Math.min(4,streak-1)]:c.due):today}
}
function latest(c){
 const raw=localStorage.getItem(prefix+c.id)
 if(!raw)throw Error('该局面已移除，请返回题库。')
 const value=JSON.parse(raw)
 if(identity(value)!==identity(c)||value.rounds!==c.rounds)throw Error('其他页面已更新这题，请重新打开。')
 return value
}
export function record(c,code){
 const next=resultOf(latest(c),code)
 write(next)
 return next
}
export function remove(c){
 latest(c)
 localStorage.removeItem(prefix+c.id)
}
export function collectInto(el,items){
 try{
  const {created,existing}=collect(items)
  const link=document.createElement('a')
  link.href='lab.html?rev=zc10'+(items.length===1?'&id='+(created[0]||existing[0]).id:'&game='+items[0].k)
  link.textContent=items.length===1?'独立重练 ↗':'打开实战训练 ↗'
  link.style.color='var(--accent)'
  el.replaceChildren((created.length?'已收录 '+created.length+' 题':'已在题库')+(created.length&&existing.length?'，跳过重复 '+existing.length+' 题':'')+'　',link)
 }catch(e){el.textContent=e.message}
}
