'use strict'
let mastery=new Set(read('mastery',[]))
function trackOpening(){
 if(!complete())return
 const key=[opening,color,route].join('/')
 mastery.add(key);write('mastery',[...mastery])
}
function trainingBackup(){
 return {format:'TempoLearning',version:1,created:new Date().toISOString(),
  lessons:[...completed],exams:[...passed],positions:[...tackled],openings:[...mastery]}
}
function mergeLearning(input){
 if(input?.format!=='TempoLearning'||input.version!==1)throw Error('请选择学习进度 JSON')
 let parts=[
  ['completed',completed,input.lessons,n=>Number.isInteger(n)&&n>=0&&n<lessons.length],
  ['passed',passed,input.exams,n=>Number.isInteger(n)&&n>=lessons.length&&n<curriculum.length],
  ['tackled',tackled,input.positions,fen=>typeof fen==='string'&&drills.some(d=>d.fen===fen)],
  ['mastery',mastery,input.openings,key=>typeof key==='string'&&/^(?:[0-9]|1[0-9])\/[wb]\/(?:-1|[012])$/.test(key)]
 ]
 if(parts.some(([,,arr])=>!Array.isArray(arr)||arr.length>5000))throw Error('进度记录格式错误')
 let ignored=0,added=0
 const merged=parts.map(([id,known,arr,valid])=>{
  const fresh=new Set(known)
  for(let item of arr){if(valid(item))fresh.add(item);else ignored++}
  added+=fresh.size-known.size
  return [id,known,fresh]
 })
 for(let [id,known,fresh] of merged){
  if(!write(id,[...fresh]))throw Error('存储空间不足，部分进度未能保存')
  for(let value of fresh)known.add(value)
 }
 return '已合并 '+added+' 项新进度'+(ignored?'，跳过 '+ignored+' 项不匹配记录。':'。')
}
function trainingStats(){
 modal('学习进度')
 const root=$('content'),stats=[['新手教程',completed.size,lessons.length],['章节测验',passed.size,tests.length],['关键一步',tackled.size,drills.length],['开局主线 · 双方',Array.from(mastery).filter(k=>k.endsWith('/-1')).length,openings.length*2]]
 let group=document.createElement('div');group.className='stats'
 for(let [title,n,total] of stats){
  const item=document.createElement('div'),label=document.createElement('small'),score=document.createElement('b'),progress=document.createElement('progress')
  label.textContent=title;score.textContent=n+' / '+total;progress.max=total||1;progress.value=n
  item.append(label,score,progress);group.append(item)
 }
 root.append(group)
 let buttons=document.createElement('div');buttons.className='split'
 const file=document.createElement('input');file.type='file';file.accept='.json';file.hidden=true
 buttons.append(button('导出进度 JSON',()=>download('tempo-learning.json',JSON.stringify(trainingBackup(),null,2),'application/json')),button('合并进度 JSON',()=>file.click()),file)
 root.append(buttons)
 let msg=document.createElement('p');msg.className='note';msg.id='learningStatus';msg.textContent='仅备份已完成的训练项目。对局和笔记请在棋库中另行导出。'
 root.append(msg)
 file.onchange=async()=>{
  const input=file.files[0];if(!input)return
  try{
   if(input.size>1000000)throw Error('请使用小于 1 MB 的学习进度文件')
   const str=mergeLearning(JSON.parse(await input.text()))
   if(course){if(course.drill)$('lessonCount').textContent='独立完成 '+tackled.size+' / '+drills.length;else updateSteps()}
   else sync()
   trainingStats();$('learningStatus').textContent=str
  }catch(e){msg.textContent=e instanceof SyntaxError?'无效的 JSON，进度没有改变。':e.message}
  file.value=''
 }
 let toDo=lessons.findIndex((l,i)=>!completed.has(i))
 if(toDo>=0)root.append(button('继续学习　'+lessons[toDo].title+' →',()=>openCourse(toDo)))
 else{
  let test=tests.findIndex((t,i)=>!passed.has(i+lessons.length))
  if(test>=0)root.append(button('继续测验　'+tests[test].title+' →',()=>openCourse(test+lessons.length)))
  else if(drills.length)root.append(button('开始关键一步　→',()=>enterDrill()))
 }
 const detail=document.createElement('details'),header=document.createElement('summary')
 header.textContent='开局训练记录 · 选择一侧开始练习'
 detail.append(header)
 openings.forEach(([title],i)=>{
  const row=document.createElement('div');row.className='split'
  const name=document.createElement('span');name.textContent=title
  row.append(name)
  for(let s of ['w','b']){
   const done=mastery.has(i+'/'+s+'/-1')
   const b=button((done?'✓ ':'')+sideName(s),()=>{$('modal').close();newGame('study',{color:s,opening:i})})
   if(done)b.className='greenText'
   row.append(b)
  }
  detail.append(row)
 })
 root.append(detail)
}
$('growth').onclick=trainingStats
