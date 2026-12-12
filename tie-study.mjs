// Whole percentages, three named choices, zero votes allowed. Compare the
// stated first-label tie policy with all six possible fixed priority orders.
// Count chart designs, not probabilities. Run: node tie-study.mjs
import assert from 'node:assert/strict';
import {rooms} from './chairs.mjs';
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const charts=new Map();
for(let n=1;n<=30;++n)for(let a=0;a<=n;++a)for(let b=0;b<=n-a;++b){
  const v=[a,b,n-a-b];
  const base=v.map(x=>Math.floor(100*x/n));
  const spare=100-base.reduce((a,b)=>a+b);
  const r=v.map(x=>100*x%n);
  for(const [j,order] of orders.entries()){
    const out=base.slice();
    const ranked=order.slice().sort((i,k)=>r[k]-r[i] || order.indexOf(i)-order.indexOf(k));
    for(const i of ranked.slice(0,spare)) ++out[i];
    const key=out.join('/');
    if(!charts.has(key)) charts.set(key,orders.map(()=>new Set()));
    charts.get(key)[j].add(n);
  }
}
let invisible=0,expanded=0,nontrivial;
for(const [key,sets] of charts){
  const any=new Set(sets.flatMap(s=>[...s])), first=sets[0];
  const drawn=new Set(Array.from(rooms(key.split('/'),{max:30,rule:'largest-remainder'}),r=>r.size));
  assert.deepEqual(drawn,first);
  assert.deepEqual(new Set(Array.from(rooms(key.split('/'),{max:30,rule:'largest-remainder-any'}),r=>r.size)),any);
  if(!first.size) invisible++;
  else if(first.size<any.size){
    expanded++;
    if(!nontrivial && new Set(key.split('/')).size===3 &&
       key.split('/').every(x=>Number(x)>0) && first.size>=2)
      nontrivial={chart:key,earlier:[...first],any:[...any].sort((a,b)=>a-b)};
  }
}
console.log({designs:charts.size,invisible,expanded,nontrivial});
