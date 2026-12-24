// The report uses actual moves and rule-engine snapshots. No evaluation is requested here.
const steps=['横向','纵向','左上到右下','左下到右上']
const directions=[[1,0],[0,1],[1,1],[1,-1]]
function run(s,i,side){
 const n=s.n
 let best=0,dir=0
 directions.forEach(([x,y],j)=>{
  let size=1
  for(const f of [1,-1]){
   let a=i%n+f*x,b=Math.floor(i/n)+f*y
   while(a>=0&&b>=0&&a<n&&b<n&&s.b[b*n+a]===side){size++;a+=f*x;b+=f*y}
  }
  if(size>best){best=size;dir=j}
 })
 return [best,steps[dir]]
}
const camp=(b,i)=>i?b.slice(-10).filter(v=>v===-1).length:b.slice(0,10).filter(v=>v===1).length
const duel=['将军','吃子','走子']
const metrics={
 chess:duel,xiang:duel,five:['最长连子','落子','挡住胜点'],go:['数子','提子','落子'],
 flight:['到达','击回','掷出 6 点'],star:['进营','最长连跳','走子'],jungle:['存活','吃子','跳河']
}
export function summarize(d){
 const {k,g,moves,states,names}=d,final=states?.at(-1),intl=k==='chess'
 const win=intl?d.win:final.win
 const last=moves.length
 const resigned=!intl&&moves.at(-1)[0]===-2
 const pending=k==='go'&&d.pending
 const stats=[[0,0,0],[0,0,0]],events=[]
 let reason=intl?d.reason:final.end
 let focus=0
 for(let j=0;j<last;j++){
  const m=moves[j],s=states?.[j],post=states?.[j+1],p=intl?m.color==='w'?0:1:s.t===1?0:1
  const side=stats[p],other=1-p
  if(!intl&&m[0]===-2)continue
  const at=j+1,label=intl?m.san:d.label(s,m)
  let event='',weight=0
  const take=(msg,value)=>{if(value>weight){event=msg;weight=value}}
  if(intl||k==='xiang'){
   side[2]++
   const caught=intl?m.captured:s.b[m[1]],check=intl?/[+#]$/.test(m.san):post.checks?.at(-1)
   if(caught){side[1]++;take('吃子',3)}
   if(check){side[0]++;take('将军',5)}
   if(intl&&m.promotion)take('升变',7)
   if(intl&&m.flags?.match(/[kq]/))take('王车易位',4)
   if(k==='xiang'&&at===last&&post.end==='自然限着或无攻子')reason=post.quiet>=120?'连续 120 步未吃子，和棋':'双方无攻子，和棋'
  }else if(k==='five'){
   side[1]++
   const [len,dir]=run(post,m[1],s.t)
   side[0]=Math.max(side[0],len)
   if(run(s,m[1],-s.t)[0]>=5){side[2]++;take('挡住胜点',7)}
   if(len>=4)take('连成 '+len+' 子',len)
   if(at===last)reason=win?dir+'连成 '+len+' 子':'棋盘已满，双方均未成五'
  }else if(k==='go'){
   if(m[1]>=0)side[2]++
   const taken=post.taken[p]-s.taken[p]
   if(taken)take('提掉 '+taken+' 子',6+taken)
   if(at===last-2&&!resigned)take('最后落子',2)
  }else if(k==='flight'){
   const offset=other*4
   const caught=s.p.slice(offset,offset+4).filter((x,i)=>x>=0&&post.p[i+offset]===-1).length
   side[1]+=caught
   if(m[2]===6)side[2]++
   if(caught)take('击回 '+caught+' 架',6+caught)
   if(g.landed(post)[p]>g.landed(s)[p])take('抵达终点',5)
   else if(m[0]>=64)take('起飞',2)
   reason='四架飞机全部到达终点'
  }else if(k==='star'){
   const jump=post.route?.length>2?post.route.length-1:0
   side[2]++
   if(jump>side[1]){side[1]=jump;take('连续跳 '+jump+' 段',jump+4)}
   if(camp(post.b,p)>camp(s.b,p))take('进入目标营地',3)
   reason=win?'十枚棋子全部进入对面营地':'达到 600 步上限，和棋'
  }else{
   if(s.b[m[1]]){side[1]++;take('吃掉'+g.sym(s.b[m[1]]),6)}
   if(Math.abs(m[0]-m[1])>7){side[2]++;take('跳过河流',4)}
   reason=!win?'连续 100 步未吃子，和棋':[3,59].includes(m[1])?'进入对方兽穴':'对方已无合法走法'
  }
  if(at===last&&!resigned)take(k==='go'?'双方停着':win===(p?-1:1)?'制胜一手':'终局',100)
  if(at===1&&!event)take('第一手',1)
  if(event)events.push({at,side:p,label,event,weight})
  if(!d.vs||p===d.side)focus=at
 }
 if(intl&&win){
  const m=moves.at(-1)
  reason=({p:'兵',b:'象',q:'后',k:'王',r:'车',n:'马'})[m.piece]+'从 '+m.from+' 到 '+m.to+'，将死'+(win===1?'黑':'白')+'王'
 }
 if(resigned)reason=final.end
 if(k==='go'){
  if(!resigned){
   const counts=g.area(final).counts
   for(let i=0;i<2;i++)stats[i][0]=counts[i]
   reason=(pending?'初算':'数子')+' · '+(win===1?'黑':'白')+'方领先 '+Math.abs(counts[0]-counts[1])+' 目，白贴 7.5 目'+(final.dead?.length?'，扣除死子 '+final.dead.length+' 颗':'')
  }
  for(let i=0;i<2;i++){stats[i][1]=final.taken[i];if(resigned)stats[i][0]='—'}
 }else if(k==='star')stats.forEach((r,i)=>r[0]=camp(final.b,i)+'/10')
 else if(k==='flight')stats.forEach((r,i)=>r[0]=g.landed(final)[i]+'/4')
 else if(k==='jungle')stats.forEach((r,i)=>r[0]=final.b.filter(x=>i?x<0:x>0).length)
 const winner=win===1?0:1
 const verdict=pending?'待确认':!win?'和棋':d.vs?(d.side===winner?'你赢了':'你输了'):names[winner]+'获胜'
 const style=pending?'waiting':!win?'tie':d.vs&&winner!==d.side?'loss':'victory'
 const highlights=events.sort((a,b)=>b.weight-a.weight||b.at-a.at).slice(0,3).sort((a,b)=>a.at-b.at)
 if(resigned&&highlights.length<3)highlights.push({at:last,side:1-winner,label:'认输',event:'终局'})
 return {stats,labels:metrics[k],verdict,style,reason,win,highlights,focus}
}
const art={
 victory:'<path d="M26 17H7Q7 43 33 44 M54 17H73Q73 43 47 44 M40 47V64M27 66H53" fill="none" stroke="#e0a441" stroke-width="6" stroke-linecap="round"/><path fill="#ffcf6e" d="M18 10H62Q62 52 40 52Q18 52 18 10"/><path fill="#fffad7" d="M40 16l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z"/><path d="M18 10H62" stroke="#ffebac" stroke-width="6" stroke-linecap="round"/>',
 loss:'<circle cx="34" cy="32" r="22" fill="none" stroke="#fbceae" stroke-width="7"/><path d="M50 49L68 67M20 40L32 27L40 36L50 25" fill="none" stroke="#fbceae" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
 tie:'<circle cx="40" cy="39" r="31" fill="#cbe7ff"/><path d="M24 31H56M24 47H56" stroke="#27556a" stroke-width="7" stroke-linecap="round"/>',
 waiting:'<rect x="9" y="8" width="62" height="62" rx="10" fill="#e3bc7a"/><path stroke="#8b6a3d" d="M9 28H71M9 50H71M29 8V70M51 8V70"/><circle cx="29" cy="28" r="12" fill="#193030"/><circle cx="51" cy="50" r="12" fill="white"/>'
}
function button(id,title,cb){
 const b=document.createElement('button')
 b.id=id;b.type='button';b.textContent=title;b.onclick=cb
 return b
}
const sheet=new Promise(resolve=>{
 const tag=document.createElement('link')
 tag.rel='stylesheet';tag.href='battle.css?rev=zc19'
 tag.onload=tag.onerror=resolve;document.head.append(tag)
})
export async function show(d,active,fresh){
 await sheet
 if(!active())return
 const r=summarize(d),waiting=r.style==='waiting'
 const q=id=>document.getElementById(id)
 const title=Tempo.catalog[d.k][0]+' · '+(waiting?'数子预览':'终局战报')
 d.pause?.()
 d.modal(title,'')
 const modal=q('modal')
 const node=document.createElement('section')
 node.id='battle';node.className=r.style
 node.innerHTML='<div class="outcome"><div><small></small><h2></h2><p></p></div><svg viewBox="0 0 80 76" aria-hidden="true">'+art[r.style]+'</svg></div>'+
 '<table aria-label="双方数据"><thead><tr><th>对局方</th></tr></thead><tbody></tbody></table><div class="moments"></div><div class="battleActions"></div><div class="battleFoot"></div>'
 const el=selector=>node.querySelector(selector)
 const close=()=>modal.close()
 const act=(id,text,fn)=>button(id,text,()=>{close();fn()})
 const count=d.moves.length-(d.moves.at(-1)?.[0]===-2?1:0)
 el('small').textContent=(d.vs?'人机对局 · 你执'+d.names[d.side]:'同屏双人')+' · '+count+' 手'
 el('h2').textContent=waiting?'请确认死子':r.verdict
 el('p').textContent=r.reason
 for(const text of r.labels){
  const th=document.createElement('th');th.textContent=text;el('thead tr').append(th)
 }
 for(let i=0;i<2;i++){
  const tr=el('tbody').insertRow()
  const player=tr.insertCell()
  player.textContent=d.names[i]+(d.vs?(i===d.side?' · 我':' · AI'):'')
  if(!waiting&&r.win===(i?-1:1))player.className='wonSide'
  for(const v of r.stats[i])tr.insertCell().textContent=v
 }
 const list=el('.moments')
 if(waiting){
  list.textContent=d.adjust?'先检查双方死子。若没有死子，可直接确认当前数子结果。':'数子尚未确认。载入本局可核对死子，当前进度会先存入战绩。'
 }else{
  const top=document.createElement('b')
  top.textContent='棋局片段 · 点击定位到该手'
  list.append(top)
  for(const x of r.highlights){
   const b=act('clip'+x.at,'',()=>d.jump(x.at))
   for(const part of [x.at>count?'结束':'第 '+x.at+' 手',d.names[x.side]+' · '+x.label,x.event+' ›']){
    const text=document.createElement('span');text.textContent=part;b.append(text)
   }
   list.append(b)
  }
 }
 const controls=el('.battleActions'),foot=el('.battleFoot')
 if(waiting&&d.resume){
  controls.append(act('resumeCount','载入并核对',d.resume),act('battleReplay','回看收尾',()=>d.replay(Math.max(0,d.moves.length-6))))
 }else if(waiting&&d.adjust){
  controls.append(act('adjustScore','标记死子',d.adjust),act('sealScore','确认数子',d.seal))
 }else{
  controls.append(act('battleReplay','回看收尾',()=>d.replay(Math.max(0,d.moves.length-6))),
   act('battleReview',d.vs&&r.focus?'复盘我的末手':'逐步复盘',()=>d.review(d.vs&&r.focus?r.focus:1)))
 }
 foot.append(act('battleBoard',d.past?'返回棋谱':'查看终盘',()=>{}))
 if(!waiting&&['chess','xiang','five','go'].includes(d.k)){
  const start=button('turnStart','重练关键手',async()=>{
   start.disabled=true;start.textContent='载入中…'
   try{
    const practice=await import('./turns.js?rev=zc19')
    if(node.isConnected&&modal.open)practice.mount(d,node,modal)
   }catch{start.textContent='重试加载';return}
   finally{start.disabled=false}
   start.textContent='重练关键手'
  })
  controls.append(start)
 }
 if(!waiting&&d.again)foot.append(act('battleAgain','同设置再来一局 ↗',d.again))
 if(!waiting&&d.adjust)foot.append(act('adjustScore','调整死子',d.adjust))
 if(fresh&&r.style==='victory'){
  const colors=['#7fe0ba','#ffc958','#ff9384','#f9f2cd']
  for(let i=0;i<30;i++){
   const fleck=document.createElement('i')
   fleck.style.cssText='left:'+(47+i*37%44)+'%;background:'+colors[i%4]+';animation-delay:'+(i*101%540)+'ms'
   el('.outcome').append(fleck)
  }
 }
 q('content').replaceChildren(node)
 modal.setAttribute('aria-label',title)
 modal.addEventListener('close',()=>modal.removeAttribute('aria-label'),{once:true})
 q('battleBoard').focus({preventScroll:true});modal.scrollTop=0
}
