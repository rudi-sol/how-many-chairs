// Independent large-chart oracle. Print every possible individual count,
// encode all visible choices as polynomials with integer base B, multiply,
// and read off coefficients. Each coefficient is below B, so the digits
// cannot carry. The last (unprinted) count is determined by the visible sum.
import assert from 'node:assert/strict';
import {nearestCount} from './chairs.mjs';
function printed(c,n,d,even){
  const u=c*100*10**d, f=Math.floor(u/n),r=2*(u%n);
  const x=f+Number(r>n || (r===n && (!even || f%2===1)));
  return (x/10**d).toFixed(d);
}
const end=Number(process.argv[2]??500), start=Number(process.argv[3]??1);
assert(Number.isInteger(end)&&Number.isInteger(start)&&end<=10000&&end>=start&&start>0);
let cases=0,large=0;
for(let n=start;n<=end;n++) for(const even of [false,true]){
  const rule=even?'half-even':'half-up';
  const maps=[0,1,2].map(d=>{
    const m=new Map();
    for(let i=0;i<=n;i++){
      const s=printed(i,n,d,even);
      if(!m.has(s)) m.set(s,[]);
      m.get(s).push(i);
    }
    return m;
  });
  const fixtures=[['14','14','72'],['14','14','71'],Array(32).fill('3'),
    [...Array(31).fill('3'),'7'],Array(32).fill('0'),
    ['0','49.99','50.0','0.01'], ['100.00','0.0','0']];
  // Mixed units on the very same tally, and endpoints and near misses.
  for(const k of [3,7,32]){
    const votes=Array.from({length:k},(_,i)=>Math.floor((i+1)*n/k)-Math.floor(i*n/k));
    fixtures.push(votes.map((c,i)=>printed(c,n,i%3,even)),
      votes.map((c,i)=>printed(Math.max(0,c-(i%3)),n,0,even)));
  }
  for(const labels of fixtures){
    const choices=labels.map(s=>maps[(s.split('.')[1]??'').length].get(s)??[]);
    let full=0n,hidden=0n;
    if(choices.every(xs=>xs.length)){
      const bits=BigInt(choices.reduce((s,xs)=>s+Math.ceil(Math.log2(xs.length)),1));
      const mask=(1n<<bits)-1n;
      let product=1n,left=n;
      const cache=new Map();
      for(const xs of choices){
        left-=xs[0];
        let factor=cache.get(xs);
        if(factor===undefined){
          factor=0n;
          for(const x of xs) factor+=1n<<(BigInt(x-xs[0])*bits);
          cache.set(xs,factor);
        }
        product*=factor;
      }
      if(left>=0){
        full=(product>>(BigInt(left)*bits))&mask;
        // P(B) mod B^(left+1) contains only the requested subtotal
        // coefficients. Since B=1 modulo B-1, their sum is its residue.
        // Our extra bit makes *even their total* strictly smaller than B-1
        // unless every interval is a singleton, handled separately.
        const lower=product% (1n<<(BigInt(left+1)*bits));
        hidden=bits===1n?1n:lower%mask;
      }
    }
    for(const [otherBar,want] of [[false,full],[true,hidden]]){
      const got=nearestCount(labels,n,{rule,otherBar});
      assert.equal(got,want,JSON.stringify({n,rule,otherBar,labels}));
      cases++; if(got>BigInt(Number.MAX_SAFE_INTEGER)) large++;
    }
  }
  if(n%250===0&&even) console.log({n,cases,large});
}
console.log({end,cases,large});
