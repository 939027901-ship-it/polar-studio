import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const files=new Map([['/','text/html; charset=utf-8'],['/index.html','text/html; charset=utf-8'],['/demo.js','text/javascript'],['/bear.glb','model/gltf-binary']])
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost').pathname
  if(!files.has(url))return res.writeHead(404).end()
  try{
    const data=await readFile(new URL('../lab'+(url==='/'?'/index.html':url),import.meta.url))
    res.writeHead(200,{'Content-Type':files.get(url),'Cache-Control':'no-store'}).end(data)
  }catch{res.writeHead(404).end('Build the scene with npm run build first.')}
})
server.listen(Number(process.env.PORT)||4179,'127.0.0.1',()=>{
  console.log('Polar Studio   http://127.0.0.1:'+server.address().port+'/')
})
