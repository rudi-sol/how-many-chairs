// Exhaust the unknown-order inverse without borrowing its inequality test.
// Try all orders where a tie exists; consume each distinct allowed print once.
import assert from 'node:assert/strict';
import {rooms} from './chairs.mjs';
const end=Number(process.argv[2]??100);
assert(Number.isInteger(end)&&end>0&&end<=1000);
const perms=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
const charts=[];
const key=(a,b,c)=>1+a*10201+b*101+c;
for(let a=0;a<=100;a++) for(let b=0;b<=100-a;b++)
  charts.push([[a,b,100-a-b].map(String),key(a,b,100-a-b)]);
let tallies=0, alternatives=0;
for(let n=1;n<=end;n++){
  // At most three charts for one tally: choose one or two winners from three.
  const possible=new Uint32Array(3*(n+1)**2);
  let count=0;
  for(let a=0;a<=n;a++)for(let b=0;b<=n-a;b++){
    const v=[a,b,n-a-b], f=v.map(x=>Math.floor(100*x/n)), r=v.map(x=>(100*x)%n);
    const spare=100-f[0]-f[1]-f[2], offset=3*(a*(n+1)+b);
    const tied=spare>0 && (r[0]===r[1]||r[0]===r[2]||r[1]===r[2]);
    let used=0;
    for(const order of tied?perms:[perms[0]]){
      const out=f.slice();
      const rank=order.slice().sort((i,j)=>r[j]-r[i]||order.indexOf(i)-order.indexOf(j));
      for(let j=0;j<spare;j++) out[rank[j]]++;
      const k=key(...out);
      if(possible[offset]!==k && possible[offset+1]!==k && possible[offset+2]!==k){
        assert(used<3); possible[offset+used++]=k; count++;
      }
    }
    tallies++;alternatives+=used-1;
  }
  for(const [ink,k] of charts) for(const {votes:[a,b,c]} of rooms(ink,{min:n,max:n,rule:'largest-remainder-any'})){
    assert.equal(a+b+c,n);
    const offset=3*(a*(n+1)+b);
    const j=possible[offset]===k?0:possible[offset+1]===k?1:possible[offset+2]===k?2:-1;
    if(j<0) throw Error(JSON.stringify({ink,n,a,b,c}));
    possible[offset+j]=0;count--;
  }
  assert.equal(count,0);
  if(n%100===0 || n===end) console.log({through:n,tallies,alternatives});
}
