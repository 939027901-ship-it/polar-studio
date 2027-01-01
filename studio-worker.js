// Installed only by the public build. Never intercept other GitHub sites,
// downloads, video ranges, external URLs, form submissions or API calls.
const scope=self.registration.scope
const edition='161',prefix='polar:'+new URL(scope).pathname+':'
const htmlName=prefix+'edition-'+edition,assetName=prefix+'assets-159'
const home=new URL('./',scope).href,stamp=new URL('./.saved-at',scope).href
const allowed=/^(?:assets\/(?:[\w.-]+\/)*[\w.-]+\.(?:webp|avif|png|jpe?g|svg|woff2|js|css|json)|assets\/vibe\/app\.html|lab\/bear\.glb)$/
const inSite=url=>url.startsWith(scope)&&allowed.test(url.slice(scope.length).split('?')[0])&&/^(?:[^?]+|[^?]+\?v=\d+(?:&app=(?:film|plan|prism|ops))?)$/.test(url)
const appUrl=url=>url.startsWith(scope)&&/^(?:index\.html)?(?:\?v=\d+)?$/.test(url.slice(scope.length))
const version=url=>Number(new URL(url).searchParams.get('v'))||0
const good=r=>r&&r.status===200&&!r.redirected&&r.type!=='opaque'&&!/\bno-store\b/i.test(r.headers.get('cache-control')||'')
const validAsset=(url,r)=>good(r)&&(url.includes('app.html?')||!/^text\/html/i.test(r.headers.get('content-type')||''))
const quiet=p=>p.catch(()=>{})
// Leave a running worker in place until the previous tabs finish. The
// document hands off its complete shell independently, so a tab streaming
// large assets cannot hold the next navigation in an activation queue.
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim()
  await quiet(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==htmlName&&k!==assetName).map(k=>caches.delete(k)))))
})()))
let trimming
function trim(c){
  if(!trimming)trimming=(async()=>{
    // Thumbnails and view images are bounded separately from large 3D
    // plates, fonts and the four desk documents, all of which are finite.
    const list=(await c.keys()).filter(r=>!/\.(?:js|woff2|css|glb|html|json)(?:$|\?)|\/assets\/polar\//.test(r.url))
    if(list.length>132)await Promise.all(list.slice(0,list.length-112).map(r=>c.delete(r)))
  })().finally(()=>{trimming=null})
  return trimming
}
async function saveShell(c,r){
  if(!good(r)||!/^text\/html/i.test(r.headers.get('content-type')||''))return
  const body=await r.clone().text()
  if(!body.includes('data-release="'+edition+'"')){
    if(/<html[^>]+data-release="\d+"/.test(body))await c.delete(home)
    return
  }
  if(!body.includes('<!--polar-ready-'+edition+'-->'))return
  await c.put(home,r)
  await c.put(stamp,new Response(String(Date.now())))
}
async function navigate(req,event){
  const c=await caches.open(htmlName)
  const hit=await c.match(home)
  if(hit){
    const at=Number(await (await c.match(stamp))?.text())||0
    if(Date.now()-at>300000){
      // Revalidate in the background, never block the return visit.
      event.waitUntil(quiet(fetch(req,{cache:'no-cache'}).then(r=>saveShell(c,r))))
    }
    return hit
  }
  const r=await fetch(req)
  event.waitUntil(quiet(saveShell(c,r.clone())))
  return r
}
const assetKey=url=>url.replace(/(\/assets\/vibe\/app\.html\?v=\d+)&app=(film|prism|plan|ops)$/,'$1')
async function asset(req,event){
  const c=await caches.open(assetName)
  const key=assetKey(req.url)
  const hit=await c.match(key)
  if(hit)return hit
  const r=await fetch(req)
  if(validAsset(req.url,r)){
    event.waitUntil(quiet(c.put(key,r.clone()).then(()=>trim(c))))
  }
  return r
}
// Normal reloads may meet an unresponsive gateway. Give a requested
// refresh a short head start while keeping the last complete edition.
function refresh(req,event){
  const saved=caches.open(htmlName).then(c=>c.match(home)).catch(()=>null)
  const network=fetch(req)
  event.waitUntil(quiet(network.then(r=>{
    if(!good(r))return
    const copy=r.clone()
    return caches.open(htmlName).then(c=>saveShell(c,copy))
  })))
  const deadline=new Promise(resolve=>setTimeout(resolve,1250))
  return Promise.race([network.catch(()=>null),deadline]).then(async r=>{
    if(good(r)&&/^text\/html/i.test(r.headers.get('content-type')||''))return r
    return await saved||r||network
  })
}
self.addEventListener('fetch',event=>{
  const req=event.request,url=req.url.split('#')[0]
  if(req.method!=='GET'||!url.startsWith(scope)||req.headers.has('Range')||req.headers.has('Authorization')||req.cache==='no-store')return
  if(req.mode==='navigate'&&appUrl(url)&&version(url)<=Number(edition)){
    if(req.cache==='reload'||req.cache==='no-cache'){
      event.respondWith(refresh(req,event))
    }else event.respondWith(navigate(req,event).catch(()=>fetch(req)))
  }else if(inSite(url)){
    event.respondWith(asset(req,event).catch(()=>fetch(req)))
  }
})
// The first document and early images predate worker activation. Promote
// the browser's HTTP responses without re-downloading a queue of pictures.
self.addEventListener('message',event=>{
  const {kind,url,used=[]}=event.data||{}
  if(kind!=='save-161'||!event.source?.url.startsWith(scope)||!appUrl(url)||version(url)>Number(edition))return
  event.waitUntil(quiet((async()=>{
    const c=await caches.open(htmlName)
    if(!await c.match(home)){
      const r=await fetch(url,{mode:'same-origin',cache:'force-cache'})
      await saveShell(c,r)
    }
    const a=await caches.open(assetName)
    for(const u of used.slice(0,32)){
      if(typeof u!=='string'||!inSite(u)||await a.match(assetKey(u)))continue
      try{
        const res=await fetch(u,{mode:'same-origin',cache:'only-if-cached'})
        if(validAsset(u,res))await a.put(assetKey(u),res)
      }catch{}
    }
    await trim(a)
  })()))
})