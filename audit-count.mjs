// Independent oracle: print every three-choice tally directly. Check absent
// pairs too; for full charts nearest totals can only be 99, 100 or 101.
import {nearestCount} from './chairs.mjs';
const end=Number(process.argv[2]??30), start=Number(process.argv[3]??1);
if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||start>end||end>10000)
  throw new Error('Use: node audit-count.mjs LAST [FIRST], up to 10000');
let queries=0,tallies=0;
for(let n=start;n<=end;n++) for(const rule of ['half-up','half-even']){
  const label=Array.from({length:n+1},(_,i)=>{
    const x=100*i,q=Math.floor(x/n),r=2*(x%n);
    return q+Number(r>n||(r===n&&(rule==='half-up'||q%2===1)));
  });
  const hidden=new Uint32Array(101**2), full=new Uint32Array(3*101**2);
  for(let a=0;a<=n;a++) for(let b=0;b<=n-a;b++) {
    const x=label[a],y=label[b],z=label[n-a-b], pair=x*101+y;
    ++hidden[pair]; ++full[3*pair+x+y+z-99]; ++tallies;
  }
  for(let x=0;x<=100;x++) for(let y=0;y<=100;y++){
    const pair=x*101+y, L=[String(x),String(y)];
    for(let i=-1;i<=2;i++){
      const z=99+i-x-y, otherBar=i<0;
      if(!otherBar && (z<0||z>100)) continue;
      const v=nearestCount(otherBar?L:[...L,String(z)],n,{rule,otherBar});
      const want=otherBar?hidden[pair]:full[3*pair+i];
      if(v!==BigInt(want)) throw Error(JSON.stringify({n,rule,x,y,z,otherBar,want,got:String(v)}));
      ++queries;
    }
  }
  if(n%100===0 && rule==='half-even') console.log({n,queries,tallies});
}
console.log({end,queries,tallies});
