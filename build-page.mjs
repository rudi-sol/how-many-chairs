// Bundle the same modules used by the CLI in a local worker; no npm build.
import {readFileSync,writeFileSync} from 'node:fs';
const local=name=>new URL(name,import.meta.url), read=name=>readFileSync(local(name),'utf8');
const code=['chairs.mjs','preview.mjs'].map(file=>read(file)
  .replace(/^import .*?;\n/gm,'').replace(/^export /gm,'')).join('\n')+`
onmessage=({data})=>{
  try {
    if(data.other) {
      const result=compareRooms(data.labels,data.options,data.other);
      postMessage({rows:result.rows,caption:comparisonCaption(result)});return;
    }
    const result=preview(data.labels,data.options);
    postMessage({rows:result.rows,caption:caption(result)});
  } catch(e) {postMessage({error:e.message});}
};`;
if (/<\/script/i.test(code)) throw Error('Unexpected end tag in worker');
writeFileSync(local('chairs.html'),read('page.template.html').replace('/* WORKER */',()=>code));
