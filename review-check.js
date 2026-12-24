'use strict'
// Cached variations are optional. Replay each one from its real starting position.
const score=x=>Number.isFinite(x)&&Math.abs(x)<=1e10
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function chessRow(fen,r){
 if(!r||![0,1,2,3].includes(r.grade)||!score(r.cp)||typeof r.source!=='string'||r.source.length>90||
  !/^(Stockfish|轻量)/.test(r.source)||!Array.isArray(r.choices)||!r.choices.length||r.choices.length>6||r.choices[0]?.cp!==r.cp)return
 const choices=[]
 for(const option of r.choices){
  if(!option||!score(option.cp)||!Array.isArray(option.pv)||!option.pv.length||option.pv.length>32)return
  const g=new Chess(fen)
  for(const u of option.pv){
   if(typeof u!=='string'||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)||!g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]}))return
  }
  choices.push({cp:option.cp,pv:option.pv,...(Number.isInteger(option.depth)?{depth:option.depth}:{})})
 }
 return {choices,grade:r.grade,cp:r.cp,source:r.source}
}
function boardRow(g,state,r,actual){
 if(actual[0]===-2)return {rows:[],loss:0}
 if(!r||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>3)return
 const rows=[]
 for(const a of r.real?[...r.rows,r.real]:r.rows){
  if(!a||!score(a.v)||typeof a.why!=='string'||a.why.length>600||!Array.isArray(a.pv)||!a.pv.length||a.pv.length>16||!same(a.m,a.pv[0]))return
  let s=state
  for(const m of a.pv){
   if(!Array.isArray(m)||m.length!==2||!m.every(x=>Number.isInteger(x)&&x>=-1&&x<s.b.length)||s.win!==undefined)return
   if(g.valid?!g.valid(s,m):!g.legal(s).some(v=>same(v,m)))return
   s=g.play(s,m)
  }
  rows.push({m:a.m,pv:a.pv,why:a.why,v:a.v,...(Number.isInteger(a.depth)?{depth:a.depth}:{})})
 }
 const real=r.real?rows.pop():rows.find(a=>same(a.m,actual))
 if(real&&!same(real.m,actual))return
 return {rows,real,loss:real?Math.round(Math.max(0,rows[0].v-real.v)):null,light:!!r.light}
}
onmessage=async({data:{k,n,moves,rows,training}})=>{
 try{
  const out={}
  if(k==='chess'){
   importScripts('chess.js?rev=history1')
   const c=new Chess()
   for(let i=0;i<=moves.length;i++){
    if(rows[i]&&!c.game_over()){
     try{const valid=chessRow(c.fen(),rows[i]);if(valid)out[i]=valid}catch{}
    }
    if(i<moves.length&&!c.move(moves[i]))throw Error()
   }
  }else{
   if(!['go','five','xiang'].includes(k))throw Error()
   const g=(await import('./'+k+'.js?rev=zc11')).default
   let state=g.make(n)
   for(let i=1;i<=moves.length;i++){
    const m=moves[i-1]
    if(rows[i]){
     try{const valid=boardRow(g,state,rows[i],m);if(valid)out[i]=valid}catch{}
    }
    if(m[0]===-2)break
    state=g.play(state,m)
   }
  }
  if(training){
   const {extract}=await import('./focus-model.js?rev=zc34')
   const g=k==='chess'?Chess:(await import('./'+k+'.js?rev=zc11')).default
   postMessage(extract(k,n,moves,out,g))
  }else postMessage(out)
 }catch{postMessage(null)}
}
