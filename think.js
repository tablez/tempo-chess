let game
onmessage=async e=>{
 const {k,s,l,actual}=e.data
 try{
  game??=(await import('./'+k+'.js?rev=board1')).default
  let rows=game.analyze(s,l,actual),real=rows.find(r=>String(r.m)===String(actual))
  postMessage({rows:rows.slice(0,3),loss:real?Math.round(Math.max(0,rows[0].v-real.v)):null})
 }catch(err){postMessage({error:String(err)})}
}
