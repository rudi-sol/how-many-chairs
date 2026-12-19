// Bundle the same modules used by the CLI in a local worker; no npm build.
import {readFileSync,writeFileSync} from 'node:fs';
const local=name=>new URL(name,import.meta.url), read=name=>readFileSync(local(name),'utf8');
const code=['chairs.mjs','preview.mjs'].map(file=>read(file)
  .replace(/^import .*?;\n/gm,'').replace(/^export /gm,'')).join('\n')+`
onmessage=({data})=>{
  try {
    if(data.other) {
      let lastUpdate=Date.now(), showedFirst=false;
      const result=compareRooms(data.labels,data.options,data.other,50,(through,rows)=>{
        if((rows.length && !showedFirst) || Date.now()-lastUpdate>=250) {
          postMessage({through,rows}); showedFirst=rows.length>0; lastUpdate=Date.now();
        }
      });
      let detail='';
      const row=result.rows[0];
      if(data.options.min===data.options.max && row?.left && row?.right){
        const votes=row.left.every((v,i)=>v===row.right[i])?row.left:
          sharedTally(data.labels,row.size,data.options.rule,data.other,data.options);
        detail=votes?'One tally fits both rules: '+votes.join(', ')+'. ':
          'Same headcount, different tallies: no single tally fits both rules. ';
      }
      postMessage({rows:result.rows,caption:detail+comparisonCaption(result)});return;
    }
    const result=preview(data.labels,data.options);
    const msg={rows:result.rows,caption:caption(result)};
    if(data.options.min===data.options.max && result.rows.length && data.options.rule?.startsWith('largest-remainder'))
      msg.receipt=allocationReceipt(data.labels,result.rows[0].votes,data.options.rule,data.options);
    postMessage(msg);
  } catch(e) {postMessage({error:e.message});}
};`;
if (/<\/script/i.test(code)) throw Error('Unexpected end tag in worker');
writeFileSync(local('chairs.html'),read('page.template.html').replace('/* WORKER */',()=>code));
