// The controls are only downloaded on demand. The sample boards never handle game moves.
export function open({presets,speeds,initial,apply,cancel,save}){
 let draft={...initial},accepted=false,sampleAt=4,active
 const box=document.createElement('dialog')
 box.id='viewPanel'
 box.setAttribute('aria-labelledby','viewTitle')
 const find=id=>box.querySelector('#'+id)
 const choices=(labels,values)=>labels.map((label,i)=>'<option value="'+(values?.[i]??i)+'">'+label+'</option>').join('')
 const swatches=Object.entries(presets).map(([label,palette],i)=>
  '<button data-theme="'+i+'"><span style="background:'+palette[1]+'"><i style="background:'+palette[3]+'"></i><i style="background:'+palette[6]+'"></i><i style="background:'+palette[5]+'"></i></span>'+label+'</button>').join('')
 const inputs=['背景','面板','文字','强调色','棋盘','浅格','深格'].map((name,i)=>
  '<label>'+name+'<input aria-label="'+name+'" type="color" id="paint'+i+'"></label>').join('')
 box.innerHTML='<div class="viewTop"><h2 id="viewTitle">训练外观</h2><button id="inheritView">跟随实战</button></div>'+
 '<div class="viewInside"><div class="viewSample" aria-hidden="true"><div class="chessBoard" id="previewSquares"></div>'+
 '<div id="previewWood"><span class="man first">帥</span><span class="man second">將</span><span class="man stone first"></span><span class="man stone second"></span></div></div>'+
 '<div class="viewCaption"><span id="viewMode"></span><button id="viewMove">试走一步 ↗</button></div>'+
 '<div class="viewThemes">'+swatches+'</div>'+
 '<details><summary>自定义配色</summary><div class="viewColors">'+inputs+'</div></details>'+
 '<div class="viewRows"><label>国际象棋<select id="viewKind">'+choices(['经典','几何','徽章','木刻'])+'</select></label>'+
 '<label>象棋与黑白子<select id="viewPiece">'+choices(['立体','平面','墨印'])+'</select></label>'+
 '<label>移动动画<select id="viewDuration">'+choices(['关闭','快速','流畅','舒缓','慢放'],speeds)+'</select></label></div>'+
 '<div class="viewChecks"><label><input type="checkbox" id="viewCoord">棋盘坐标</label><label><input type="checkbox" id="viewBold">加粗线与落点</label></div>'+
 '<label class="aimOption"><input type="checkbox" id="viewAim"><span>围棋与五子棋 · 放大瞄准<small>主棋盘上按住滑动，松手落子，移出棋盘取消。</small></span></label><p id="viewTip"></p></div><div class="viewBottom"><span role="status" id="viewFeedback"></span><button id="viewCancel">取消</button><button class="primary" id="viewApply">保存</button></div>'
 document.body.append(box)
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 function draw(){
  const v=active=apply(draft)
  const sample=find('previewSquares')
  const piece=(type,color)=>window.chessPieceArt?.({type,color},v.kind)||'<img class="piece" alt="" src="'+color+type.toUpperCase()+'.svg">'
  sample.innerHTML=Array.from({length:8},(_,i)=>'<span>'+(i===sampleAt?piece('n','w'):i===3?piece('q','b'):i===5?piece('p','w'):'')+'</span>').join('')
  const follow=!Object.keys(draft).length
  find('inheritView').setAttribute('aria-pressed',follow)
  find('viewMode').textContent=follow?'当前跟随实战':draft.colors?'训练专用配色':'配色跟随实战'
  find('viewTip').textContent='适用于本机各训练页，不会改变实战设置。'+(media.matches?'系统已减少动态效果。':'')
  find('viewFeedback').textContent=v.fix.length?'已增强'+v.fix.join('、')+'对比度':''
  const palette=draft.colors||v.colors
  for(const button of box.querySelectorAll('[data-theme]')){
   button.setAttribute('aria-pressed',!!draft.colors&&String(palette)===String(Object.values(presets)[button.dataset.theme]))
  }
  palette.forEach((c,i)=>{if(find('paint'+i).value!==c)find('paint'+i).value=c})
  for(const k of ['kind','piece','duration','coord','bold','aim']){
   find('view'+k[0].toUpperCase()+k.slice(1))[typeof v[k]==='boolean'?'checked':'value']=v[k]
  }
 }
 function play(){
  const cells=find('previewSquares').children,from=cells[sampleAt],to=cells[sampleAt===4?2:4]
  const a=from.getBoundingClientRect(),b=to.getBoundingClientRect()
  sampleAt=sampleAt===4?2:4
  to.append(from.firstElementChild)
  if(active.duration&&!media.matches)to.firstElementChild.animate([{transform:'translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px)'},{transform:'none'}],{duration:active.duration,easing:'ease-out'})
 }
 find('inheritView').onclick=()=>{draft={};draw()}
 find('viewMove').onclick=play
 for(const button of box.querySelectorAll('[data-theme]'))button.onclick=()=>{
  draft.colors=Object.values(presets)[button.dataset.theme].slice();draw()
 }
 box.querySelectorAll('input[type=color]').forEach((picker,i)=>picker.oninput=()=>{
  draft.colors=(draft.colors||active.colors).slice();draft.colors[i]=picker.value;draw()
 })
 for(const k of ['kind','piece','duration','coord','bold','aim']){
  find('view'+k[0].toUpperCase()+k.slice(1)).onchange=e=>{
   draft[k]=e.target.type==='checkbox'?e.target.checked:Number(e.target.value)
   draw()
   if(k==='duration')play()
  }
 }
 find('viewCancel').onclick=()=>box.close()
 find('viewApply').onclick=()=>{
  const error=save()
  if(error){find('viewFeedback').textContent=error;return}
  accepted=true;box.close()
 }
 box.onclose=()=>{if(!accepted)cancel();box.remove()}
 draw();box.showModal()
}
