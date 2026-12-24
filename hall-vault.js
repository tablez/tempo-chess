import {types,boards,boardRow,puzzleRow,fmt,esc,name} from './hall-data.js?rev=zc18'
import {entries} from './progress-store.js?rev=zc11'
import {picture} from './hall-art.js?rev=zc11'
import {assessments} from './records.js?rev=zc18'
const q=id=>document.getElementById(id)
function collect(){
 const all=[],seen=new Set()
 let invalid=0
 function include(k,s,active){
  const row=boardRow(k,s,active)
  if(!row){if(!active)invalid++;return}
  const id=k+'-'+(row.id||JSON.stringify([s.mode,s.moves]))
  if(seen.has(id))return
  seen.add(id)
  all.push(row)
 }
 for(const k of boards){
  include(k,Tempo.get(k==='chess'?'current':k+'.active',null),true)
  const list=Tempo.get(k==='chess'?'games':k+'.book',[])
  if(Array.isArray(list))for(const s of list)include(k,s,false)
  else invalid++
 }
 for(const k of boards.slice(0,4)){
  const data=assessments(k)
  if(!data)invalid++
  else all.push(...data)
 }
 for(const slot of entries()){
  if(!slot.s){invalid++;continue}
  const row=puzzleRow(slot.k,slot.s,slot.active)
  if(row)all.push({...row,slot})
 }
 all.sort((a,b)=>b.t-a.t)
 return {all,invalid}
}
export function openVault(dialog,start,activate){
 const {all,invalid}=collect()
 let category=start,limit=24
 const tabs=[['all','全部'],['active','可继续'],['replay','未回放'],['review','未复盘'],['done','已结束'],['skill','评测']]
 const btn=(id,text,cl='')=>'<button class="'+cl+'" data-v-action="'+id+'">'+text+'</button>'
 dialog.innerHTML='<div class="vHead"><h2>对局中心</h2><button id="closeVault" aria-label="关闭">✕</button></div>'+
 '<div class="vFilters"><select id="vGame" aria-label="按游戏筛选"><option value="">全部游戏</option>'+types.map(k=>'<option value="'+k+'">'+name(k)+'</option>').join('')+'</select>'+
 '<input id="vQuery" type="search" placeholder="搜索游戏、局名或日期" aria-label="搜索对局"></div>'+
 '<div id="vTabs">'+tabs.map(([k,t])=>'<button data-v-tab="'+k+'">'+t+'</button>').join('')+'</div>'+
 '<div id="vTotal"></div><div id="vItems"></div><div class="vFoot"><span>回放与复盘分开记录。灰色表示已查看。</span><a href="profile.html?rev=zc20a">成长档案与备份 ↗</a><a href="progress.html?view=scores&rev=zc11">益智成绩 ↗</a></div>'
 const list=q('vItems')
 const playable=r=>!r.done&&(r.active||r.puzzle||r.id&&boards.slice(0,4).includes(r.k)&&!r.skill)
 function draw(){
  const needle=q('vQuery').value.trim().toLowerCase(),k=q('vGame').value
  const filtered=all.filter(r=>(!k||k===r.k)&&(!needle||[name(r.k),r.title,fmt(r.t),r.detail].join(' ').toLowerCase().includes(needle))&&
   (category==='all'||category==='skill'&&r.skill||category==='active'&&playable(r)||category==='done'&&r.done||
    (r.moves>0&&!r.puzzle&&(category==='review'&&(!r.skill||r.done)&&!r.reviewed||category==='replay'&&!r.skill&&!r.replayed))))
  for(const el of dialog.querySelectorAll('[data-v-tab]'))el.setAttribute('aria-pressed',el.dataset.vTab===category)
  q('vTotal').textContent=filtered.length+' 局　·　按最近时间排列'+(invalid?'　·　跳过 '+invalid+' 份异常记录':'')
  const rows=filtered.slice(0,limit)
  list.innerHTML=rows.map((r,i)=>{
   let actions=''
   if(playable(r))actions+=btn('resume',r.active||r.puzzle?'继续':'续下','primary')
   if(r.skill&&r.done)actions+=btn('analysis',r.reviewed?'✓ 赛后分析':'赛后分析',r.reviewed?'visit seen':'visit')
   if(!r.skill&&!r.puzzle&&r.moves>0){
    if(r.active||r.id){
     actions+=btn('replay',r.replayed?'✓ 回放':'回放','visit'+(r.replayed?' seen':''))
     actions+=btn('review',r.reviewed?'✓ 复盘':'复盘','visit'+(r.reviewed?' seen':''))
    }else actions+=btn('library','查看战绩')
   }
   return '<article data-v-index="'+i+'"><span class="vIcon">'+picture(r.k)+'</span><div class="vTitle"><b>'+name(r.k)+(r.title&&r.title!==r.mode?' · '+esc(r.title):'')+'</b><small>'+esc(r.detail)+'　·　'+(r.puzzle?(r.active?'当前局':'已保留'):r.result)+'　·　'+fmt(r.t)+'</small></div><div class="vButtons">'+actions+'</div></article>'
  }).join('')||'<div class="vEmpty"><b>'+(all.length?'没有匹配的记录':'还没有对局')+'</b><p>'+(all.length?'可以换个筛选条件。':'先去大厅玩一局。下次回来就能从这里继续。')+'</p></div>'
  if(filtered.length>limit)list.insertAdjacentHTML('beforeend','<button id="vMore">再显示 '+Math.min(24,filtered.length-limit)+' 局</button>')
  if(q('vMore'))q('vMore').onclick=()=>{limit+=24;draw()}
  list.onclick=e=>{
   const button=e.target.closest('[data-v-action]')
   if(!button)return
   const item=rows[Number(button.closest('article').dataset.vIndex)]
   dialog.close()
   activate(item,button.dataset.vAction)
  }
 }
 dialog.querySelector('#vTabs').onclick=e=>{
  if(!e.target.dataset.vTab)return
  category=e.target.dataset.vTab;limit=24;draw()
 }
 q('vQuery').oninput=q('vGame').onchange=()=>{limit=24;draw()}
 q('closeVault').onclick=()=>dialog.close()
 draw()
 dialog.showModal()
 dialog.scrollTop=0
}
