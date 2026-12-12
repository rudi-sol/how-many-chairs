// Optional long exhaustive audit; no network or third-party packages.
// node audit.mjs [max denominator] [start denominator]
import {rooms} from './chairs.mjs';
import assert from 'node:assert/strict';
const end = Number(process.argv[2] ?? 100), start = Number(process.argv[3] ?? 1);
assert(Number.isInteger(end) && end<=2000 && start>=1 && start<=end && Number.isInteger(start));
const key = (a,b,c)=> 1+(a*101+b)*101+c;  // 0 is the consumed sentinel
let tuples=0, charts=0;
const rules=['half-up','half-even','largest-remainder'];
const queries=rules.map(rule=>{
  const list=[];
  for(let a=0;a<=100;a++) for(let b=0;b<=100;b++) {
    // Three independently rounded shares miss the true sum by <= 1.5.
    for(const s of (rule==='largest-remainder'?[100]:[99,100,101])) {
      const c=s-a-b;
      if(c>=0 && c<=100) list.push([[a,b,c].map(String),key(a,b,c)]);
    }
  }
  return list;
});
for(let n=start; n<=end; ++n){
  for(const [j,rule] of rules.entries()){
    const expected=new Uint32Array((n+1)*(n+1));
    for(let a=0;a<=n;a++) for(let b=0;b<=n-a;b++){
      const v=[a,b,n-a-b], z=v.map(x=>Math.floor(100*x/n)), r=v.map(x=>100*x%n);
      if(j===2){
        const winners=[0,1,2].sort((a,b)=>r[b]-r[a]||a-b).slice(0,100-z[0]-z[1]-z[2]);
        for(const i of winners) z[i]++;
      } else {
        for(let i=0;i<3;i++) if(r[i]*2>n || (r[i]*2===n && (!j || z[i]%2))) z[i]++;
      }
      expected[a*(n+1)+b]=key(...z);
    }
    let matched=0;
    for(const [printed,k] of queries[j]){
      for(const row of rooms(printed,{min:n,max:n,rule})){
        const [a,b,c]=row.votes, index=a*(n+1)+b;
        if(row.size!==n || a+b+c!==n || expected[index]!==k)
          throw Error(JSON.stringify({n,rule,printed,row}));
        expected[index]=0; matched++;
      }
    }
    assert.equal(matched,(n+1)*(n+2)/2,rule+' at '+n);
    tuples+=matched;charts+=queries[j].length;
  }
  if(n%50===0 || n===end) console.log({through:n,tuples,charts});
}
