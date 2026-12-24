import {position} from './daily-tasks.js?rev=zc12'
import {game,fromFrame} from './compose-model.js?rev=zc28'
import {sizes,valid} from './rating.js?rev=zc17'
import {paint,square} from './grid.js?rev=zc12'

const q=id=>document.getElementById(id)
const date=d=>d&&Number.isFinite(new Date(d).valueOf())?new Date(d).toLocaleString('zh-CN',{hour12:false}):''
const xy=i=>'abcdefgh'[i%8]+(8-(i>>3))
const ix=x=>x.charCodeAt(0)-97+(8-Number(x[1]))*8
const check=ok=>{if(!ok)throw Error('棋谱中有不合法的走法，未载入。')}
function library(k){
 const chess=k==='chess',g=game(k)
 const active=Tempo.get(chess?'current':k+'.active',null)
 const book=Tempo.get(chess?'games':k+'.book',[])
 const rated=Tempo.get('skill.v1.'+k,null)?.history
 const seen=new Set(),rows=[]
 function add(r,source,graded=false){
  if(!r||!Array.isArray(r.moves)||!r.moves.length||r.moves.length>(chess?600:graded?900:1200))return
  if(graded){
   if(!valid(r)||!['end','limit','resign'].includes(r.reason)||![0,.5,1].includes(r.result))return
  }else if(!['play','free'].includes(r.mode)||!chess&&(r.game!==k||!(g.sizes||[9]).includes(r.n)))return
  const n=graded||chess?sizes[k]:r.n
  const id=(graded?'test':'play')+(typeof r.id==='string'?r.id:JSON.stringify([r.moves,n]))
  if(seen.has(id))return
  seen.add(id)
  const title=typeof r.title==='string'?r.title.slice(0,38):''
  const stamp=typeof r.date==='string'||typeof r.date==='number'?r.date:0
  const last=r.moves.at(-1),plies=r.moves.length-Number(!graded&&!chess&&last?.[0]===-2&&last?.[1]===-2)
  rows.push({r,n,graded,label:source+' · '+(g.stones?n+' 路 · ':'')+plies+' 手　'+(title||date(stamp))})
 }
 add(active,'最近对局')
 if(Array.isArray(book))for(const r of book)add(r,r?.mode==='free'?'双人':'人机')
 if(Array.isArray(rated))for(const r of rated.slice().reverse())add(r,'已评测',true)
 return rows
}
async function restore(k,{r,n,graded},live){
 const g=game(k),c=k==='chess'?new Chess():null
 let s=c?position(c):g.make(n)
 const frames=[]
 function add(label,m){
  const p=fromFrame(k,{state:s,fen:c?.fen()})
  frames.push({p,label,m})
 }
 add('初始局面',null)
 for(const [i,v] of r.moves.entries()){
  if(i%32===0){
   await new Promise(resolve=>setTimeout(resolve,0))
   if(!live())return
  }
  if(c){
   check(!c.game_over()&&(graded?v[0]>=0&&v[0]<64&&v[1]>=0&&v[1]<64:typeof v==='string'&&v.length<=12))
   const a=c.move(graded?{from:xy(v[0]),to:xy(v[1]),promotion:v[2]}:v)
   check(a&&(!graded||a.promotion===v[2]))
   s=position(c)
   add(a.san,[ix(a.from),ix(a.to)])
  }else{
   check(Array.isArray(v)&&v.length===2&&v.every(Number.isInteger)&&s.win===undefined)
   if(v[0]===-2&&v[1]===-2&&!graded&&i>0&&i===r.moves.length-1)break
   check(g.valid?g.valid(s,v):g.legal(s).some(([a,d])=>v[0]===a&&v[1]===d))
   const label=g.label?g.label(s,v):square(v[1],n,g.columns)
   s=g.play(s,v);add(label,v)
  }
 }
 return frames
}
export function chooseRecord(k,{dialog,button,apply}){
 const rows=library(k),g=game(k)
 if(!rows.length){
  dialog('从战绩摆棋','<p>还没有可用的'+Tempo.catalog[k][0]+'棋谱。先完成一局评测或在普通对局里走几步。你也可以直接选教学模板。</p>')
  return
 }
 dialog('从战绩摆棋','<label>选择本机棋谱<select id="sourceGame"></select></label>'+
 '<div id="miniWrap" inert><div id="mini"></div></div><div id="ply" class="spread"></div>'+
 '<input type="range" id="moment" min="0" aria-label="选取棋谱局面">'+
 '<div id="jumps" class="buttons">'+button('earlier','上一步')+button('later','下一步')+button('useFrame','载入棋盘','primary')+
 '</div><small>复制棋子与轮次，不改变原记录。历史重复、提子与停着重新起算。评测仅列已交卷棋谱。</small>')
 const combo=q('sourceGame'),range=q('moment'),board=q('mini')
 rows.forEach(({label},i)=>combo.add(new Option(label,String(i))))
 let ticket=0,frames=[],index=0
 function preview(i){
  const forward=i===index+1&&!board.hidden
  index=i;range.value=i
  const {p,label,m}=frames[i]
  if(!forward)board.dataset.pos=p.b.join(',')+'/'+p.t
  paint(board,k,g,p,{last:m,targets:[],selected:null},()=>{},()=>{})
  q('ply').textContent='第 '+i+' / '+(frames.length-1)+' 手 · '+label+' · '+g.names[p.t>0?0:1]+'走'
  q('earlier').disabled=!i;q('later').disabled=i===frames.length-1
 }
 async function load(){
  const id=++ticket,live=()=>q('sheet').open&&q('sourceGame')===combo&&id===ticket
  board.replaceChildren();board.hidden=true
  q('ply').textContent='正在还原棋谱…'
  range.disabled=q('earlier').disabled=q('later').disabled=q('useFrame').disabled=true
  try{
   const list=await restore(k,rows[+combo.value],live)
   if(!live())return
   frames=list;index=-2
   board.hidden=false;range.max=list.length-1
   range.disabled=q('useFrame').disabled=false
   preview(Math.max(0,list.length-2))
  }catch{if(live())q('ply').textContent='这份棋谱无法还原，原始记录已保留。'}
 }
 combo.onchange=load
 range.oninput=()=>preview(+range.value)
 q('earlier').onclick=()=>preview(index-1)
 q('later').onclick=()=>preview(index+1)
 q('useFrame').onclick=()=>apply({name:'战绩 · 第 '+index+' 手',p:frames[index].p,flip:false})
 load()
}
