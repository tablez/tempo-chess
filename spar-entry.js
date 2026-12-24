// Only a compact move sequence is transferred. No notes or player profile.
export function launch({k,n,line,at,title,source,side}){
 const id=crypto.randomUUID()
 const route={id,k,n,at,title:String(title||'当前开局').slice(0,64),line,source,side}
 const key='tempo.spar.input.'+k
 sessionStorage.setItem(key,JSON.stringify(route))
 location.assign('spar.html?rev=zc35&game='+k+'&id='+id)
}
