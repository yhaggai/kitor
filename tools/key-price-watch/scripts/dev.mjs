import { createServer } from 'node:http';
import worker from '../worker/index.js';
const port=Number(process.env.PORT||4319);
createServer(async(req,res)=>{try{const parts=[];for await(const chunk of req){parts.push(chunk);if(parts.reduce((s,b)=>s+b.length,0)>8192)throw Error('Body too large');}const body=Buffer.concat(parts);const response=await worker.fetch(new Request('http://localhost:'+port+req.url,{method:req.method,headers:req.headers,...(body.length?{body}:{} )}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch(e){res.writeHead(500,{'Content-Type':'text/plain'});res.end(e.message);}}).listen(port,'127.0.0.1',()=>console.log('Local: http://localhost:'+port));
