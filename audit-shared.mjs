// Independent exact-size oracle, two choices. Print every split, keeping
// possible common charts only when the SAME split produces them. Query all
// tenth-percent full apportionment charts and every individual hidden label.
// No inverse intervals or error windows here. Shard by inclusive headcount.
import assert from 'node:assert/strict';
import {sharedTally} from './chairs.mjs';
const lo=Number(process.argv[2]??1995),hi=Number(process.argv[3]??2005);
assert(Number.isInteger(lo)&&Number.isInteger(hi)&&lo>=1&&lo<=hi&&hi<=10000);
const rules=['half-up','half-even','largest-remainder','largest-remainder-any'];
const S=1000, fmt=x=>(x/10).toFixed(1);
const inputs=Array.from({length:S+1},(_,x)=>[fmt(x),fmt(S-x)]);
function prints(a,n){
  const f=Math.floor(S*a/n),g=Math.floor(S*(n-a)/n);
  const r=S*a%n,t=S*(n-a)%n;
  const up=(q,r,even)=>q+Number(2*r>n||2*r===n&&(!even||q%2===1));
  const nearest=even=>[[up(f,r,even),up(g,t,even)]];
  const fixed=S===f+g?[f,g]:r>=t?[f+1,g]:[f,g+1];
  return [nearest(false),nearest(true),[fixed],S!==f+g&&r===t?[fixed,[f,g+1]]:[fixed]];
}
let queries=0,splits=0;
for(let n=lo;n<=hi;n++){
  const out=Array.from({length:n+1},(_,a)=>prints(a,n)); splits+=n+1;
  for(let i=0;i<4;i++)for(let j=i;j<4;j++)for(const otherBar of [false,true]){
    const possible=new Uint8Array(S+1);
    const matches=(a,b)=>a[0]===b[0]&&(otherBar||a[1]===b[1]);
    for(const o of out)for(const a of o[i])if((otherBar||a[0]+a[1]===S)&&o[j].some(b=>matches(a,b)))possible[a[0]]=1;
    for(const [x,ink] of inputs.entries()){
      const v=sharedTally(otherBar?[ink[0]]:ink,n,rules[i],rules[j],{otherBar});
      const ok=v===null?!possible[x]:v.length===2&&v[1]===n-v[0]&&
        [i,j].every(z=>out[v[0]][z].some(a=>matches(a,[x,S-x])));
      if(!ok)throw Error(JSON.stringify({n,ink,i,j,otherBar,v,expected:possible[x]}));
      queries++;
    }
  }
  if(n%100===0)console.log({n,queries,splits});
}
console.log({lo,hi,queries,splits});
