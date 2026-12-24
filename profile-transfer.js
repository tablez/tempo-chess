import {keys,inspect,validate,parse,apply,bundle} from './profile-pack.js?rev=zc31'
import {name} from './hall-data.js?rev=zc18'
const q=id=>document.getElementById(id)
const title=k=>k==='sprint'?'限手挑战 · 四棋':k==='tactic'?'连招实训 · 四棋':k.includes('-')?name(k.split('-')[1]):k==='lines'?'开局研究室':k==='path'?'四棋学堂':name(k)+'评测'
const group=k=>k==='sprint'||k==='tactic'?'实战闯关':k.startsWith('compose-')?'自摆局面':k.startsWith('starter-')?'新手教程':k.startsWith('match-')?'普通对局':k.startsWith('lab-')?'实战题库':'评测与学习进度'
let session=0
export async function show(file,done){
 const dialog=q('transfer'),options=q('options'),run=q('confirm'),state=q('state')
 if(dialog.open)return
 const serial=++session
 const controller=new AbortController()
 dialog.addEventListener('close',()=>controller.abort(),{once:true})
 const current=()=>dialog.open&&serial===session
 const all=q('selectAll')
 q('caption').textContent=file?'导入预览':'备份成长档案'
 q('help').textContent=file?'文件只在本机检查。保留本机当前局、笔记与草稿。不同草稿存为收藏。闯关次数取较大值，保留独立最佳。小考保留本机顺序。':'选择想带走的记录，下载本地 JSON。默认隐藏局面名称、自定义标题和对局笔记。'
 q('personal').checked=false
 q('privacy').hidden=true
 state.textContent='正在读取…'
 q('cancel').onclick=()=>dialog.close()
 options.replaceChildren()
 run.textContent=file?'合并所选':'下载 JSON'
 all.disabled=run.disabled=true
 dialog.showModal()
 const list=[],selected=()=>list.filter(x=>x.box.checked&&!x.box.disabled)
 const headings=new Map()
 let errors=0
 function update(){
  const pick=selected(),n=pick.length
  all.disabled=!list.length
  all.textContent=n&&n===list.length?'取消全选':'全部选择'
  run.disabled=!n
  const changes=pick.reduce((n,{plan:p})=>n+p.added+p.updated,0)
  const totals=[]
  for(const [section,header] of headings){
   const members=list.filter(x=>group(x.plan.k)===section)
   const checked=members.filter(x=>x.box.checked)
   const toggle=header.querySelector('button')
   toggle.disabled=!members.length
   toggle.textContent=members.length===0?'无可选项':checked.length===members.length?'取消本组':'选择本组'
   if(checked.length&&['普通对局','实战题库'].includes(section))totals.push(checked.reduce((n,x)=>n+x.plan.count,0)+(section==='普通对局'?' 局':' 题'))
  }
  const summary=file?['将合并 '+changes+' 条记录']:totals
  q('privacy').hidden=!!file||!pick.some(x=>x.plan.inputs||x.plan.k.startsWith('compose-'))
  state.textContent=(n?['已选择 '+n+' 项',...summary].join(' · '):(list.length?'请勾选需要的项目。':file?'没有可合并的新记录。':'目前没有可备份的训练记录。'))+(errors?' · 已跳过 '+errors+' 项':'')
 }
 all.onclick=()=>{
  const checked=selected().length!==list.length
  for(const item of list)item.box.checked=checked
  update()
 }
 try{
  if(file?.size>16*1024*1024)throw Error('文件超过 16 MB，请分批导入。')
  const sections=file?parse(await file.text()):null
  if(!current())return
  q('transferBody').scrollTop=0
  const order=[...new Set(keys.map(group))].flatMap(g=>keys.filter(k=>group(k)===g))
  for(const k of order){
   if(sections&&!Object.hasOwn(sections,k))continue
   const label=document.createElement('label')
   label.innerHTML='<input type="checkbox" disabled data-section="'+k+'"><span><b>'+title(k)+'</b><small>检查中…</small></span>'
   const box=label.querySelector('input'),detail=label.querySelector('small')
   function display(){
    const section=group(k)
    if(!headings.has(section)){
     const header=document.createElement('h3')
     const toggle=document.createElement('button')
     toggle.type='button';toggle.disabled=true;toggle.textContent='检查中'
     toggle.dataset.group=k.split('-')[0]
     toggle.onclick=()=>{
      const members=list.filter(x=>group(x.plan.k)===section)
      const checked=members.some(x=>!x.box.checked)
      members.forEach(x=>x.box.checked=checked)
      update()
     }
     header.append(section,toggle);headings.set(section,header);options.append(header)
    }
    options.append(label)
   }
   try{
    const plan=inspect(k,sections)
    if(!plan.count)continue
    display()
    state.textContent='正在检查'+group(k)+' · '+title(k)+'…'
    await validate(plan,controller.signal)
    if(!current())return
    detail.textContent=plan.note
    if(file){
     const stats=document.createElement('span')
     stats.className='counts'
     for(const [field,text] of [['added','新增'],['updated','更新'],['skipped','重复'],['conflicts','冲突']]){
      if(!plan[field])continue
      const part=document.createElement('span')
      part.textContent=text+' '+plan[field]
      stats.append(part)
     }
     detail.after(stats)
    }
    if(plan.conflicts)label.className='warning'
    if(file&&!plan.added&&!plan.updated)continue
    box.checked=true;box.onchange=update
    list.push({box,plan})
   }catch(e){
    if(!current())return
    if(!label.isConnected)display()
    errors++
    label.className='warning'
    detail.textContent='已跳过 · '+e.message
   }
  }
  if(!headings.size)options.innerHTML='<p class="nothing">'+(file?'文件中没有记录':'完成练习、保存局面或开始一盘对局后，就能在这里备份。')+'</p>'
  q('transferBody').scrollTop=0
  for(const {box} of list)box.disabled=false
  update()
  run.onclick=()=>{
   const picked=selected().map(x=>x.plan)
   try{
    if(file){
     const n=apply(picked)
     dialog.close();done('已合并 '+n+' 条记录。重复项及冲突项均保留本机版本。')
    }else{
     const a=document.createElement('a')
     a.href=URL.createObjectURL(new Blob([bundle(picked,q('personal').checked)],{type:'application/json'}))
     a.download='ZChess-成长档案-'+new Date().toISOString().slice(0,10)+'.json'
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
     dialog.close();done('已生成 '+picked.length+' 项档案备份，请妥善保存 JSON 文件。')
    }
   }catch(e){state.textContent=e.message;run.disabled=true}
  }
 }catch(e){if(current())state.textContent=e.message}
}
