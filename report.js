'use strict'
function quizItems(){
 return rev.labels.map((v,i)=>v?.loss>=40&&v.cls!=='best'?i:-1).filter(i=>i>=0).sort((a,b)=>rev.labels[b].loss-rev.labels[a].loss)
}
function summaries(){
 return ['w','b'].map(color=>{
  const labels=rev.labels.filter((v,k)=>v&&moves[k].color===color&&v.loss!=null)
  const comparable=labels.filter(v=>v.loss<5000)
  return {color,evaluated:labels.length,first:labels.filter(v=>v.cls==='best').length,
   mistakes:labels.filter(v=>v.cls==='bad').length,
   meanLoss:comparable.length?+(comparable.reduce((s,v)=>s+v.loss,0)/comparable.length/100).toFixed(2):null}
 })
}
$('notes').onclick=()=>{
 const analysis=moves.map((m,k)=>{
  let pre=rev.scores[k],post=rev.scores[k+1],v=rev.labels[k]
  return {ply:k+1,san:m.san,fen:rev.positions[k],label:v.text,lossCp:v.loss<5000?v.loss:null,source:pre.source,
   before:evaluation(pre.cp,m.color),after:evaluation(post.cp,opponent(m.color)),...explainVerdict(k,rev),
   candidates:pre.choices.map(c=>({score:evaluation(c.cp,m.color),line:variation(rev.positions[k],c.pv).map(x=>x.san)}))}
 })
 download('tempo-review.json',JSON.stringify({...snapshotGame(),summary:summaries(),analysis},null,2),'application/json')
}
$('report').onclick=()=>{
 stop();modal('对局报告')
 const el=$('content')
 let title=document.createElement('b')
 let match=openings.filter(([,,line])=>moves.map(m=>m.san).join(' ').startsWith(line)).sort((a,b)=>b[2].length-a[2].length)[0]
 title.textContent=(match?.[0]||'自由对局')+' · '+(game.game_over()?reason():'未终局')+' · '+moves.length+' 步'
 el.append(title)
 let rows=summaries()
 el.insertAdjacentHTML('beforeend','<table><thead><tr><th>方</th><th>已评</th><th>首选</th><th>失误</th><th>平均损失</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+sideName(r.color)+'</td><td>'+r.evaluated+'</td><td>'+r.first+'</td><td>'+r.mistakes+'</td><td>'+(r.meanLoss===null?'—':r.meanLoss+' 兵')+'</td></tr>').join('')+'</tbody></table>')
 el.insertAdjacentHTML('beforeend','<p class="note">仅统计前后都有引擎评分的步骤。约损失 1 兵起标为失误。平均损失剔除杀棋分值突变。分数为估算，搜索深度会影响结果。</p>')
 let bad=quizItems()
 if(!bad.length){el.insertAdjacentHTML('beforeend','<b>已评步骤中没有明显偏差</b>');return}
 el.insertAdjacentHTML('beforeend','<b>优先重练</b>')
 for(let i of bad.slice(0,6)){
  el.append(button(sanAt(i)+' · '+rev.labels[i].text+lossText(rev.labels[i])+' ↗',()=>{$('modal').close();seek(i+1)}))
 }
 let drill=button('开始错题训练',()=>{$('modal').close();quiz(bad)})
 drill.className='primary';el.append(drill)
}
function quiz(items,index=0,solved=0){
 const k=items[index]
 seek(k+1)
 branch={base:k,game:construct(k),line:[],path:[],custom:true,quiz:{items,index,solved}}
 draw();emptyCoach();displayScore(null,branch.game.turn(),true)
 $('statusText').textContent='错题 '+(index+1)+' / '+items.length+' · '+sideName(branch.game.turn())+'走棋'
 $('feedback').textContent='回到失误前。试找引擎首选，或分差在 0.30 兵内的候选。'
 action('查看原局和答案',()=>seek(k+1))
}
function checkQuiz(m){
 const {base:k,quiz:q}=branch
 let r=rev.scores[k],best=r.choices[0],pick=r.choices.find(c=>c.pv[0]===uci(m))
 let pass=pick===best||pick&&best.cp-pick.cp<=30&&Math.abs(best.cp)<99000
 draw(m)
 branch.quiz=null
 $('statusText').textContent=pass?'找到了好棋！':'再比较一下'
 $('feedback').textContent='你走了 '+m.san+'。'+(pick?'这条路线的估值为 '+evaluation(pick.cp,m.color)+'。':'这步未列入当前候选。')
 let path=variation(rev.positions[k],best.pv)
 $('advice').textContent='首选 '+path[0].san+'。'+idea(rev.positions[k],path[0],path,k)
 $('variants').append(button('再试一次',()=>quiz(q.items,q.index,q.solved)),button('推演首选',()=>beginLine(k,path)))
 let solved=q.solved+(pass?1:0)
 if(q.index+1<q.items.length)action('下一题 →',()=>quiz(q.items,q.index+1,solved))
 else action('答对 '+solved+' / '+q.items.length+' · 返回原局',()=>seek(k+1))
 branch.locked=true
}
$('quiz').onclick=()=>quiz(quizItems())
