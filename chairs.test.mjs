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
    'Showing 1 of 2 possible tallies.');
});

import {readFileSync,copyFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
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
  const hidden=run(['--other','=69','half-up','14','14']);
  assert.equal(hidden.status,0); assert.match(hidden.stdout,/Other bar \(last count\)/);
  assert.match(hidden.stdout,/69 people: 10, 10, 49/);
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

test('CLI range and exact syntax preserve bare-maximum searches', () => {
  const run=(range,...labels)=>spawnSync(process.execPath,['cli.mjs',range,'half-up',...labels],{cwd:local('.'),encoding:'utf8'});
  for(const size of ['=69','69-69']){
    const r=run(size,'14','14','72');
    assert.equal(r.status,0); assert.match(r.stdout,/Exactly 69 voters/); assert.match(r.stdout,/No tally fits/);
  }
  assert.match(run('69','14','14','72').stdout,/people:/);
  assert.match(run('2-3','100').stdout,/2 people: 2\n3 people: 3/);
  for(const size of ['0-2','4-3','=0','-2','1-2-3','1.2','=9007199254740992'])
    assert.equal(run(size,'100').status,2,size);
});

test('hidden bar follows the display rule, not always 100 minus the visible ink',()=>{
  const solve=(printed,n,rule)=>[...rooms(printed,{min:n,max:n,rule,otherBar:true})].map(r=>r.votes);
  assert.deepEqual(solve(['14','14'],69,'half-up'),[[10,10,49]]);
  assert.deepEqual(solve(['14','14'],69,'largest-remainder-any'),[]);
  assert.deepEqual(solve(['12.5','88'],8,'half-even'),[[1,7,0]]);
  assert.deepEqual(solve(['34','33'],3,'largest-remainder'),[[1,1,1]]);
  assert.deepEqual(solve(['33','33'],3,'largest-remainder'),[]);
  assert.deepEqual(solve(['33','33'],3,'largest-remainder-any'),[[1,1,1]]);
  assert.deepEqual(solve(['50','51'],200,'largest-remainder'),[]);
  assert.deepEqual(solve(['50','51'],200,'half-up'),[[99,101,0]]);
  assert.deepEqual(solve(['100.0'],1,'largest-remainder-any'),[[1,0]]);
});

test('tied twenty-bar witness at 119 uses all 119 voters',()=>{
  const row=rooms(Array(20).fill('5'),{min:119,max:119,rule:'largest-remainder-any'}).next().value;
  assert.deepEqual(row.votes,[5,...Array(19).fill(6)]);
});

test('comparison reports certified rows before the end of the range',()=>{
  const seen=[];
  const opts={min:17,max:29,rule:'half-up'};
  const result=compareRooms(['24','35','41'],opts,'largest-remainder',50,(n,rows)=>{
    seen.push([n,rows.length]);
  });
  assert.deepEqual(seen[0],[17,1]); assert.deepEqual(seen.at(-1),[29,2]);
  assert.equal(result.more,false);
  assert.deepEqual(compareRooms(['3'],{max:Number.MAX_SAFE_INTEGER,rule:'largest-remainder'},'largest-remainder-any'),{rows:[],more:false});
});

test('losing a label costs headcount information under nearest rounding',()=>{
  const sizes=(labels,rule,otherBar)=>[...new Set([...rooms(labels,{max:100,rule,otherBar})].map(r=>r.size))];
  const full=['14','14','72'], hidden=['14','14'];
  assert.equal(sizes(full,'half-up',false).length,20);
  assert.equal(sizes(hidden,'half-up',true).length,52);
  for(const rule of ['largest-remainder','largest-remainder-any'])
    assert.deepEqual(sizes(hidden,rule,true),sizes(full,rule,false));
});

test('rotating equal-remainder winners distinguishes fixed and unknown tie order',()=>{
  for(let k=2;k<=32;k++){
    const floor=Math.floor(100/k), spare=100%k;
    for(let shift=0;shift<k;shift++){
      const ink=Array.from({length:k},(_,i)=>String(floor+Number((i+shift)%k<spare)));
      const at=rule=>rooms(ink,{min:k,max:k,rule}).next().value;
      assert.deepEqual(at('largest-remainder-any').votes,Array(k).fill(1));
      assert.equal(Boolean(at('largest-remainder')),!spare || !shift);
    }
  }
});

test('apportionment retains a one-unit priority difference beyond floating-point precision',()=>{
  const n=9007199254740990; // divisible by three
  const down='33.'+'3'.repeat(19), up='33.'+'3'.repeat(18)+'4';
  const at=(ink,rule,otherBar=false)=>
    [...rooms(ink,{min:n,max:n,rule,otherBar})].map(r=>r.votes);
  const witness=[Array(3).fill(n/3)];
  assert.deepEqual(at([up,down,down],'largest-remainder'),witness);
  assert.deepEqual(at([down,down,up],'largest-remainder'),[]);
  assert.deepEqual(at([down,down],'largest-remainder-any',true),witness);
});

test('nearest-rounding conflict certificates name only proven contradictions',()=>{
  const why=(ink,n,otherBar=false,rule='half-up')=>preview(ink,{min:n,max:n,rule,otherBar}).reason;
  assert.equal(why(['14','14','72'],69),'The printed choices need at least 70 votes, but only 69 were cast.');
  assert.equal(why(['14','14'],69),'The printed choices can account for at most 20 of the 69 votes.');
  assert.equal(why(['14','14'],69,true),undefined);
  assert.equal(why(['50','50'],1),'No whole vote count out of 1 rounds to choice 1 (50%).');
  assert.equal(why(['12','88'],8,false,'half-even'),undefined);
  assert.equal(why(['33','33'],3,false,'largest-remainder'),undefined);
  assert.equal(preview(['51','51'],{min:1,max:4}).reason,undefined);
});

test('hiding the fourth decimal label agrees with forward printing in every tie order',()=>{
  const idx=[0,1,2,3], orders=[];
  for(const a of idx)for(const b of idx)for(const c of idx){
    if(new Set([a,b,c]).size===3) orders.push([a,b,c,idx.find(i=>i!==a&&i!==b&&i!==c)]);
  }
  for(const n of [8,17,24]){
    const charts=new Map();
    for(let a=0;a<=n;a++)for(let b=0;b<=n-a;b++)for(let c=0;c<=n-a-b;c++){
      const v=[a,b,c,n-a-b-c], visible=new Set();
      for(const order of orders){
        const out=print(order.map(i=>v[i]),[1,1,1,1],'largest-remainder');
        visible.add([0,1,2].map(i=>out[order.indexOf(i)]).join(','));
      }
      for(const key of visible){
        if(!charts.has(key)) charts.set(key,[]);
        charts.get(key).push(v);
      }
    }
    for(const [key,want] of charts){
      const got=[...rooms(key.split(','),{min:n,max:n,rule:'largest-remainder-any',otherBar:true})];
      assert.deepEqual(got.map(r=>r.votes),want,key);
    }
  }
});

import {nearestCount} from './chairs.mjs';
test('exact nearest counts include optional Other, tie boundaries and large integers',()=>{
  assert.equal(nearestCount(['14','14','72'],1000),73n);
  assert.equal(nearestCount(['14','14'],1000,{otherBar:true}),100n);
  assert.equal(nearestCount(Array(32).fill('1'),10000,{otherBar:true}),100n**32n);
  for(const rule of ['half-up','half-even']) for(const otherBar of [true,false]){
    for(const n of [1,8,16,30,69,199,200,201,333,400,999]){
      for(const labels of [['0','100'],['0','0','100'],['31','31','38'],['14','14'],['12.5','88'],['99.50'],['33','33','33'],['50','51'],['1','1','1']]){
        let k=0n;
        for(const _ of rooms(labels,{min:n,max:n,rule,otherBar})) ++k;
        assert.equal(nearestCount(labels,n,{rule,otherBar}),k);
      }
    }
  }
  assert.throws(()=>nearestCount(['100'],10001),/10000/);
  assert.throws(()=>nearestCount(['100'],20,{rule:'largest-remainder'}),/nearest/);
  assert.throws(()=>nearestCount(['2','bad'],1),/percentage/);
});

test('sixty binary vote intervals, thirty lower endpoints: an exact binomial coefficient',()=>{
  // At n=200, half-up prints p from either 2p-1 or 2p votes. The upper
  // endpoints total 230, so choose precisely 30 of the 60 bars to lower.
  const labels=[...Array(5).fill('1'),...Array(55).fill('2')];
  let choose=1n;
  for(let i=1n;i<=30n;i++) choose=choose*(61n-i)/i;
  assert.equal(choose,118264581564861424n);
  assert.equal(nearestCount(labels,200),choose);
  assert.equal(caption(preview(labels,{min:200,max:200})),
    'Showing 50 of 118264581564861424 possible tallies.');
});

test('counts do not turn an apportionment preview or a range into an exact frequency',()=>{
  const labels=['14','14','72'];
  for(const options of [{min:1000,max:1000,rule:'largest-remainder-any'},
    {min:999,max:1000},{min:10001,max:10001}]){
    const p=preview(labels,options);
    assert.equal(p.more,true); assert.equal(p.total,undefined);
    assert.equal(caption(p),'First 50 tallies; at least one more fits.');
  }
});


test('the checked-in offline file matches a clean build from its four inputs',()=>{
  const dir=mkdtempSync(join(tmpdir(),'chairs-test-'));
  try{
    for(const name of ['chairs.mjs','preview.mjs','build-page.mjs','page.template.html'])
      copyFileSync(local(name),join(dir,name));
    const build=spawnSync(process.execPath,['build-page.mjs'],{cwd:dir,encoding:'utf8'});
    assert.equal(build.status,0,build.stderr);
    assert.deepEqual(readFileSync(join(dir,'chairs.html')),readFileSync(local('chairs.html')));
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('different comparison examples can mean overlapping OR disjoint sets of tallies',()=>{
  for(const [labels,n,other,left,right,common] of [
    [['13'],104,'half-even',[13,91],[14,90],[[14,90]]],
    [['11','10'],87,'largest-remainder',[10,9,68],[9,9,69],[]],
  ]){
    const opts={min:n,max:n,rule:'half-up',otherBar:true};
    const [row]=compareRooms(labels,opts,other).rows;
    assert.deepEqual(row,{size:n,left,right});
    const a=Array.from(rooms(labels,opts),r=>r.votes);
    const b=new Set(Array.from(rooms(labels,{...opts,rule:other}),r=>r.votes.join(',')));
    assert.deepEqual(a.filter(v=>b.has(v.join(','))),common);
  }
});

import {sharedTally} from './chairs.mjs';
test('exact comparison distinguishes different examples from disjoint sets',()=>{
  const ap='largest-remainder',up='half-up',opts={otherBar:true};
  assert.deepEqual(sharedTally(['13'],104,up,'half-even',opts),[14,90]);
  assert.deepEqual(sharedTally(['2','49'],101,up,ap,opts),[2,49,50]);
  for(const [ink,n] of [[['11','10'],87],[['40','40'],119]]){
    assert.equal(sharedTally(ink,n,up,ap,opts),null);
    assert.equal(sharedTally(ink,n,ap,up,opts),null);
    for(const rule of [up,ap])assert.ok(rooms(ink,{min:n,max:n,rule,...opts}).next().value);
  }
  assert.throws(()=>sharedTally(['50','50.0'],200,ap,up),/shared display unit/);
});
test('tenth-percent crossover and mixed label precision match the complete intersection',()=>{
  const rules=['half-up','half-even','largest-remainder','largest-remainder-any'];
  for(const n of [1998,1999,2000,2001,2002,9901])for(const otherBar of [false,true]){
    for(const full of [['2.1','48.9','49.0'],['0.0','0.0','100.0'],['2','48.9','49.0']]){
      const ink=otherBar?full.slice(0,-1):full;
      const modes=full[0]==='2'?rules.slice(0,2):rules;
      const sets=modes.map(rule=>new Set(Array.from(rooms(ink,{min:n,max:n,rule,otherBar}),x=>x.votes.join(','))));
      for(const [i,a] of modes.entries())for(const [j,b] of modes.entries()){
        const v=sharedTally(ink,n,a,b,{otherBar});
        assert.equal(v!==null,[...sets[i]].some(key=>sets[j].has(key)));
        if(v)assert.ok(sets[i].has(String(v)) && sets[j].has(String(v)));
      }
    }
  }
});

import {allocationReceipt} from './chairs.mjs';
test('the cutoff receipt identifies winners, not a unique priority order',()=>{
  const p=['37','36','27'],v=[11,11,8],rule='largest-remainder-any';
  assert.match(allocationReceipt(p,v,rule),/Floors \(%\): 36, 36, 26\. 2 spare units of 1 percentage point; awarded to 1, 3.*20\/30 of a unit/);
  const out=[];
  for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
    const floor=v.map(x=>Math.floor(100*x/30)),rem=v.map(x=>100*x%30);
    const sorted=order.slice().sort((i,j)=>rem[j]-rem[i]);
    for(const i of sorted.slice(0,100-floor.reduce((a,b)=>a+b)))floor[i]++;
    if(String(floor)===String(p))out.push(order);
  }
  assert.deepEqual(out,[[0,2,1],[2,0,1]]);
  assert.match(allocationReceipt(['33.3','33.3'],[1,1,1],rule,{otherBar:true}),
    /Floors \(%\): 33\.3, 33\.3, 33\.3\. 1 spare unit of 0\.1 percentage point; awarded to Other/);
  assert.match(allocationReceipt(['0.0','100.0'],[0,3],rule),/No units left/);
});
