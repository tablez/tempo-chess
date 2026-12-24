let game
onmessage=async e=>{
 const {k,s,l,actual,token}=e.data
 try{
  game??=(await import('./'+k+'.js?rev=zc10')).default
  let rows=game.analyze(s,l,actual),real=rows.find(r=>String(r.m)===String(actual))
  postMessage({token,rows:rows.slice(0,3),real,loss:real?Math.round(Math.max(0,rows[0].v-real.v)):null})
 }catch(err){postMessage({token,error:String(err)})}
}
