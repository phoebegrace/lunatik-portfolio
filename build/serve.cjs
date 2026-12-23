// tiny static server with byte-range support, shared by the test scripts
const http=require('http'),fs=require('fs'),path=require('path');
module.exports=(root)=>new Promise(res=>{const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/')||f.endsWith(path.sep))f=path.join(f,'index.html');fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}
 const range=q.headers.range,type={'.mp4':'video/mp4','.js':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.png':'image/png','.json':'application/json','.svg':'image/svg+xml','.webm':'video/webm'}[path.extname(f)]||'';
 if(range){const m=/bytes=(\d+)-(\d*)/.exec(range),s=+m[1],en=m[2]?+m[2]:b.length-1;r.writeHead(206,{'Content-Type':type,'Content-Range':`bytes ${s}-${en}/${b.length}`,'Accept-Ranges':'bytes','Content-Length':en-s+1});r.end(b.subarray(s,en+1))}
 else{r.writeHead(200,{'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':b.length});r.end(b)}})}).listen(0,()=>res({url:'http://127.0.0.1:'+srv.address().port+'/',close:()=>srv.close()}))});
