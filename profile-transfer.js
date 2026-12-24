import {keys,inspect,validate,parse,apply,bundle} from './profile-pack.js?rev=zc17'
import {name} from './hall-data.js?rev=zc11'
const q=id=>document.getElementById(id)
const title=k=>k==='lines'?'开局研究室':k==='path'?'四棋学堂':name(k)+'评测'
let session=0
export async function show(file,done){
 const dialog=q('transfer'),options=q('options'),run=q('confirm'),state=q('state')
 if(dialog.open)return
 const serial=++session
 const controller=new AbortController()
 dialog.addEventListener('close',()=>controller.abort(),{once:true})
 const current=()=>dialog.open&&serial===session
 const all=q('selectAll')
 q('caption').textContent=file?'导入预览':'备份训练记录'
 q('help').textContent=file?'按棋谱重新验算评测结果。同一局和当前进度冲突时保留本机记录。学习次数只保留较新的进度，不重复累加。':'包含评测棋谱与待续局、学堂和开局进度。普通棋谱、实战题库、益智游戏与设置不在包内。文件仅在本机处理。'
 state.textContent='正在读取…'
 q('cancel').onclick=()=>dialog.close()
 options.replaceChildren()
 run.textContent=file?'合并所选':'下载 JSON'
 all.disabled=run.disabled=true
 dialog.showModal()
 const list=[],selected=()=>list.filter(x=>x.box.checked&&!x.box.disabled)
 function update(){
  const n=selected().length
  all.disabled=!list.length
  all.textContent=n&&n===list.length?'取消全选':'全部选择'
  run.disabled=!n
  state.textContent=n?'已选择 '+n+' 项'+(file?' · 确认后才会写入':''):(list.length?'请勾选需要的项目。':file?'没有可合并的新记录。':'目前没有可备份的训练记录。')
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
  for(const k of keys){
   if(sections&&!Object.hasOwn(sections,k))continue
   const label=document.createElement('label')
   label.innerHTML='<input type="checkbox" disabled data-section="'+k+'"><span><b>'+title(k)+'</b><small>检查中…</small></span>'
   const box=label.querySelector('input'),detail=label.querySelector('small')
   options.append(label)
   try{
    const plan=inspect(k,sections)
    if(!plan.count){detail.textContent='暂无记录';continue}
    state.textContent='正在检查'+title(k)+'…'
    await validate(plan,controller.signal)
    if(!current())return
    detail.textContent=plan.note+(file?' · 新增 '+plan.added+' · 更新 '+plan.updated+' · 重复 '+plan.skipped+' · 冲突 '+plan.conflicts:'')
    if(plan.conflicts)label.className='warning'
    if(file&&!plan.added&&!plan.updated)continue
    box.checked=true;box.onchange=update
    list.push({box,plan})
   }catch(e){
    if(!current())return
    label.className='warning'
    detail.textContent='已跳过 · '+e.message
   }
  }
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
     a.href=URL.createObjectURL(new Blob([bundle(picked)],{type:'application/json'}))
     a.download='ZChess-训练档案-'+new Date().toISOString().slice(0,10)+'.json'
     a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
     dialog.close();done('已生成 '+picked.length+' 项训练备份，请妥善保存 JSON 文件。')
    }
   }catch(e){state.textContent=e.message;run.disabled=true}
  }
 }catch(e){if(current())state.textContent=e.message}
}
