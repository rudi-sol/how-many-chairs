import test from 'node:test';
import assert from 'node:assert/strict';
import {rooms} from './chairs.mjs';

const find = (labels,max,rule,min=1) => [...rooms(labels,{min,max,rule})].map(r=>r.votes);

test('room sizes, order and precision from the notebook', () => {
  assert.deepEqual(find(['31','31','38'],30), [[4,4,5],[5,5,6],[8,8,10],[9,9,11]]);
  assert.deepEqual(find(['31.0','31.0','38.0'],30), []);
  assert.deepEqual(find(['14','14','72'],69,'half-up',69), []);
  assert.deepEqual(find(['6.5','43.5','50.0'],62), [[3,20,23],[4,27,31]]);
  assert.deepEqual(find(['24','35','41'],30), [[4,6,7]]);
  assert.deepEqual(find(['24','35','41'],30,'largest-remainder'), [[4,6,7],[7,10,12]]);
});

test('half boundaries, unequal units and ink that does not total 100', () => {
  assert.deepEqual(find(['12','88'],8,'half-even'), [[1,7]]);
  assert.deepEqual(find(['13','88'],8,'half-even'), []);
  assert.deepEqual(find(['13','88'],8), [[1,7]]);
  assert.deepEqual(find(['33','33','33'],3), [[1,1,1]]);
  assert.deepEqual(find(['12.5','88'],8), [[1,7]]);
  assert.deepEqual(find(['0','100'],200,'half-even',200), [[0,200],[1,199]]);
  assert.deepEqual(find(['0','100'],200,'half-up',200), [[0,200]]);
  assert.deepEqual(find(['0.0000000000000000000','100'],1), [[0,1]]);
});

test('label-order tiebreak: one spare unit goes to first of the three', () => {
  assert.deepEqual(find(['34','33','33'],3,'largest-remainder'), [[1,1,1]]);
  assert.deepEqual(find(['33','34','33'],3,'largest-remainder'), []);
  assert.deepEqual(find(['33','33','33'],3,'largest-remainder'), []);
  assert.throws(()=>find(['31','31.0','38'],30,'largest-remainder'), /shared display unit/);
});

test('input errors are not an empty result', () => {
  for (const bad of [[],[31],['NaN'],[''],[' 1'],['1e2'],['1%'],['-1'],['100.01']])
    assert.throws(()=>find(bad,30));
  assert.throws(()=>find(['100'],0));
  assert.throws(()=>find(['100'],3,'other'));
});

// Independent forward printer uses small, exactly representable integer
// remainders. For apportionment, sort and award rather than test priorities.
function print(votes,digits,rule) {
  const size = votes.reduce((a,b)=>a+b), scales = digits.map(d=>100*10**d);
  const p = votes.map((v,i)=>v*scales[i]);
  const units = p.map(x=>Math.floor(x/size)), remainders = p.map(x=>x%size);
  if (rule==='largest-remainder') {
    const order = votes.map((_,i)=>i).sort((a,b)=>remainders[b]-remainders[a] || a-b);
    const spare = scales[0] - units.reduce((a,b)=>a+b);
    for (const i of order.slice(0,spare)) ++units[i];
  } else {
    remainders.forEach((r,i)=>{
      if (2*r>size || (2*r===size && (rule==='half-up' || units[i]%2===1))) ++units[i];
    });
  }
  return units.map((x,i)=>(x/10**digits[i]).toFixed(digits[i]));
}

for (const rule of ['half-up','half-even','largest-remainder'])
  test('exhaustive forward comparison: '+rule, () => {
    for (const digits of [[0,0,0],[1,1,1],...(rule==='largest-remainder'?[]:[[2,1,0]])]) {
      const expected = new Map();
      for (let n=1;n<=30;++n)
        for (let a=0;a<=n;++a)
          for (let b=0;b<=n-a;++b) {
            const v=[a,b,n-a-b], key=print(v,digits,rule).join(',');
            if (!expected.has(key)) expected.set(key,[]);
            expected.get(key).push(v);
          }
      for (const [k,v] of expected) assert.deepEqual(find(k.split(','),30,rule), v,k);
    }
  });

test('a stream can be abandoned without enumerating the room', () => {
  const n=1_000_000_000;
  const g=rooms(['25','25','25','25'],{min:n,max:n});
  assert.deepEqual(g.next().value,{size:n,votes:[245000000,245000002,254999999,254999999]});
  g.return();
});

import {preview,caption} from './preview.mjs';
test('exactly full preview is complete; omitted rows are called tallies, not rooms', () => {
  const labels=['0','100'];
  const exact=preview(labels,{min:200,max:200,rule:'half-even'},2);
  assert.deepEqual(exact,{rows:[{size:200,votes:[0,200]},{size:200,votes:[1,199]}],more:false});
  assert.equal(caption(exact),'2 possible tallies.');
  assert.equal(caption(preview(labels,{min:200,max:200,rule:'half-even'},1)),
    'First 1 tallies; at least one more fits.');
});

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {spawnSync} from 'node:child_process';
const local=name=>new URL(name,import.meta.url);

test('bundled worker returns results and validation errors without imports', () => {
  const html=readFileSync(local('chairs.html'),'utf8');
  const code=html.match(/<script type="text\/plain" id="worker-code">([\s\S]*?)<\/script>/)[1];
  let reply;
  const worker={postMessage:r=>{ reply=JSON.parse(JSON.stringify(r)); }};
  runInNewContext(code,worker);
  const options={max:30,rule:'largest-remainder'};
  worker.onmessage({data:{labels:['24','35','41'],options}});
  assert.deepEqual(reply,{rows:[{size:17,votes:[4,6,7]},{size:29,votes:[7,10,12]}],caption:'2 possible tallies.'});
  worker.onmessage({data:{labels:['24.0','35','41'],options}});
  assert.match(reply.error,/shared display unit/);
});

test('CLI labels its search and distinguishes invalid input from no fit', () => {
  const run=args=>spawnSync(process.execPath,['cli.mjs',...args],{cwd:local('.'),encoding:'utf8'});
  const valid=run(['30','largest-remainder','24','35','41']);
  assert.equal(valid.status,0); assert.match(valid.stdout,/earlier label wins ties/);
  assert.match(valid.stdout,/29 people: 7, 10, 12/);
  const empty=run(['1','half-up','50','50']);
  assert.equal(empty.status,0); assert.match(empty.stdout,/No tally fits/);
  const bad=run(['30','halves','100']);
  assert.equal(bad.status,2); assert.match(bad.stderr,/Unknown display rule/);
});

test('distinct ink lost by binary parsing at the safe-integer limit', () => {
  const size=Number.MAX_SAFE_INTEGER;
  // At this precision each bin is narrower than one vote. Obtain expected
  // ink from the forward rational quotient, never by floating-point printing.
  const digits=19, scale=100n*10n**BigInt(digits), n=BigInt(size);
  const a=(n-1n)/2n, b=n-a;
  const label=v=>{
    const p=v*scale, units=p/n + BigInt(2n*(p%n)>=n);
    const s=String(units).padStart(digits+1,'0');
    return s.slice(0,-digits)+'.'+s.slice(-digits);
  };
  const labels=[label(a),label(b)];
  const neighbor=labels[0].slice(0,-1)+(labels[0].endsWith('0')?'1':'0');
  assert.equal(Number(labels[0]),Number(neighbor));
  assert.deepEqual(find([neighbor,labels[1]],size,'half-up',size), []);
  assert.notEqual(labels[0],labels[1]);
  assert.deepEqual(find(labels,size,'half-up',size), [[Number(a),Number(b)]]);
  assert.deepEqual(find([labels[0],labels[0]],size,'half-up',size), []);
});

test('unknown priorities admit all tied boundary allocations, not lower remainders', () => {
  assert.deepEqual(find(['37','36','27'],30,'largest-remainder-any'),[[4,4,3],[8,8,6],[11,11,8]]);
  assert.deepEqual(find(['37','36','27'],30,'largest-remainder'),[[4,4,3],[8,8,6]]);
  assert.deepEqual(find(['24','34','42'],29,'largest-remainder-any',29),[]);
});

test('four labels: zero bars, multiple spare units and multiple boundary ties', () => {
  for(const rule of ['half-up','half-even','largest-remainder']){
    const expected=new Map();
    for(let n=1;n<=16;++n)for(let a=0;a<=n;++a)for(let b=0;b<=n-a;++b)
      for(let c=0;c<=n-a-b;++c){
        const votes=[a,b,c,n-a-b-c];
        const chart=print(votes,[0,0,0,0],rule).join(',');
        if(!expected.has(chart)) expected.set(chart,[]);
        expected.get(chart).push(votes);
      }
    for(const [key,vs] of expected) assert.deepEqual(find(key.split(','),16,rule),vs);
  }
});

import {compareRooms,comparisonCaption} from './preview.mjs';

test('room comparison shows where the chart depends on the rule', () => {
  const compare=(s,rule,other)=>compareRooms(s.split(','),{max:30,rule},other).rows;
  assert.deepEqual(compare('24,35,41','half-up','largest-remainder'),[
    {size:17,left:[4,6,7],right:[4,6,7]}, {size:29,left:null,right:[7,10,12]}]);
  assert.deepEqual(compare('37,36,27','largest-remainder','largest-remainder-any'),[
    {size:11,left:[4,4,3],right:[4,4,3]}, {size:22,left:[8,8,6],right:[8,8,6]},
    {size:30,left:null,right:[11,11,8]}]);
});

test('preview quotas count distinct sizes, never tallies', () => {
  const labels=['50','50'], opts={min:1000,max:1005,rule:'half-up'};
  assert.equal(preview(labels,opts,2).rows[1].size,1000);
  const two=compareRooms(labels,opts,'half-even',2);
  assert.deepEqual(two.rows.map(r=>r.size),[1000,1001]);
  assert.ok(two.rows.every(r=>r.left && r.right));
  assert.equal(comparisonCaption(two),'First 2 room sizes; more fit.');
  assert.equal(comparisonCaption(compareRooms(labels,{...opts,max:1001},'half-even',2)),'2 matching room sizes.');
});

test('room union matches first witnesses from exhaustive tallies in either column', () => {
  const rules=['half-up','half-even','largest-remainder','largest-remainder-any'];
  for(const labels of [['0','100'],['13','88'],['37','36','27'],['33','33','34']]){
    const maps=rules.map(rule=>{
      const m=new Map();
      for(const {size,votes} of rooms(labels,{max:220,rule})) if(!m.has(size)) m.set(size,votes);
      return m;
    });
    for(const [i,rule] of rules.entries())for(const [j,other] of rules.entries()){
      const expected=Array.from(new Set([...maps[i].keys(),...maps[j].keys()])).sort((a,b)=>a-b)
        .map(size=>({size,left:maps[i].get(size)??null,right:maps[j].get(size)??null}));
      const result=compareRooms(labels,{max:220,rule},other,50);
      assert.deepEqual(result,{rows:expected.slice(0,50),more:expected.length>50});
    }
  }
});
