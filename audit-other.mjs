// For one omitted final bar, compare complete inverse results with projection
// of forward prints. Query even absent visible pairs to catch spurious fits.
import assert from 'node:assert/strict';
import {rooms} from './chairs.mjs';
const end=Number(process.argv[2]??30), start=Number(process.argv[3]??1);
assert(Number.isInteger(end)&&end<=2000&&Number.isInteger(start)&&start>=1&&start<=end);
const rules=['half-up','half-even','largest-remainder','largest-remainder-any'];
const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
let comparisons=0, witnesses=0;
for(let n=start;n<=end;++n) {
  for(const rule of rules) {
    const expected=new Map();
    for(let a=0;a<=n;++a) for(let b=0;b<=n-a;++b) {
      const v=[a,b,n-a-b], f=v.map(x=>Math.floor(100*x/n)), r=v.map(x=>100*x%n);
      const pairs=new Set();
      if(rule.startsWith('largest')) {
        const spare=100-f.reduce((s,x)=>s+x,0);
        for(const order of rule.endsWith('any')?orders:[orders[0]]) {
          const winners=order.slice().sort((i,j)=>r[j]-r[i]).slice(0,spare);
          pairs.add((f[0]+Number(winners.includes(0)))*101+f[1]+Number(winners.includes(1)));
        }
      } else {
        const rounded=f.map((x,i)=>x+Number(2*r[i]>n || (2*r[i]===n && (rule==='half-up'||x%2===1))));
        pairs.add(101*rounded[0]+rounded[1]);
      }
      for(const pair of pairs) {
        if(!expected.has(pair)) expected.set(pair,[]);
        expected.get(pair).push(a*(n+1)+b);
      }
    }
    for(let x=0;x<=100;x++) for(let y=0;y<=100;y++) {
      const pair=x*101+y, want=expected.get(pair)??[];
      let i=0;
      for(const {votes,size} of rooms([String(x),String(y)],{min:n,max:n,rule,otherBar:true})) {
        const [a,b,c]=votes;
        if(size!==n || votes.length!==3 || a+b+c!==n || want[i++]!==a*(n+1)+b)
          throw Error(JSON.stringify({n,rule,x,y,votes}));
      }
      assert.equal(i,want.length,JSON.stringify({n,rule,x,y}));
      comparisons++; witnesses+=i;
    }
  }
  if(n%25===0||n===end) console.log({through:n,comparisons,witnesses});
}
