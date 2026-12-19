// Display units are label-specific: "31" and "31.0" are different constraints.
function parse(text) {
  if (typeof text !== 'string' || !/^\d+(?:\.\d+)?$/u.test(text))
    throw new TypeError('Expected a printed percentage such as "31" or "31.0"');
  const [whole, fraction = ''] = text.split('.');
  const scale = 100n * 10n ** BigInt(fraction.length);
  const ink = BigInt(whole + fraction);
  if (ink > scale) throw new RangeError('Percentage exceeds 100');
  return {ink, scale};
}

// Convert an integer interval of products to counts, clipping at 0 and n first.
function counts(lo, hi, divisor, n) {
  return [(lo <= 0n ? 0n : (lo + divisor - 1n) / divisor),
          (hi >= n * divisor ? n : hi / divisor)];
}

function bounds({ink, scale}, n, rule) {
  if (rule.startsWith('largest-remainder'))
    // A bar either keeps its floor or receives one extra unit. Exact shares
    // cannot receive a unit: fewer units remain than there are nonzero remainders.
    return counts((ink-1n)*n+1n, (ink+1n)*n-1n, scale, n);
  const oddEven = rule === 'half-even' && ink % 2n === 1n;
  const includeHigh = rule === 'half-even' && !oddEven;
  return counts((2n*ink-1n)*n + BigInt(oddEven),
                (2n*ink+1n)*n - BigInt(!includeHigh), 2n*scale, n);
}

// Enumerate feasible prefixes only. Each remaining sum fills a contiguous
// interval, because every individual tally fills one. All arithmetic is exact.
function* splits(ranges, total) {
  const k = ranges.length, lo = Array(k+1).fill(0n), hi = lo.slice();
  for (let i=k-1; i>=0; --i) {
    const [a,b] = ranges[i];
    if (a>b) return;
    lo[i] = a + lo[i+1]; hi[i] = b + hi[i+1];
  }
  if (total < lo[0] || total > hi[0]) return;
  const votes = Array(k);
  function* walk(i, left) {
    if (i===k) { yield votes.slice(); return; }
    const [a,b] = ranges[i];
    const first = a > left-hi[i+1] ? a : left-hi[i+1];
    const last = b < left-lo[i+1] ? b : left-lo[i+1];
    for (let x=first; x<=last; ++x) {
      votes[i] = x;
      yield* walk(i+1, left-x);
    }
  }
  yield* walk(0, total);
}

// A winner's signed error (exact units minus printed units, times n) is
// remainder - n; a loser's is remainder. Thus every winner outranks every
// loser iff the largest and smallest errors differ by at most n. With a
// fixed tie order, append the priority digit to each error and use strict <.
// Errors sum to zero before the priority digit, since printed units sum to
// scale. That also covers the all-exact case without a special winner.
function* apportionedSplits(labels, ranges, n, anyOrder) {
  const k=labels.length, stride=anyOrder?1n:BigInt(k);
  const step=labels[0].scale*stride, width=n*stride-(anyOrder?0n:1n);
  const origin=labels.map(({ink},i)=>ink*n*stride-(anyOrder?0n:BigInt(k-1-i)));
  const votes=Array(k);
  function* walk(i,left,low,high) {
    // All remaining errors must lie within width of both prefix extremes.
    // Intersect those constraints before recursing, not after a full split.
    let first, last, tailLo=0n, tailHi=0n;
    for(let j=i;j<k;j++){
      let [a,b]=ranges[j];
      if(i){
        const lower=origin[j]+high-width, upper=origin[j]+low+width;
        if(upper<0n) return;
        if(lower>a*step) a=(lower+step-1n)/step;
        if(upper<b*step) b=upper/step;
      }
      if(a>b) return;
      if(j===i){ first=a; last=b; }
      else {tailLo+=a; tailHi+=b;}
    }
    if(first<left-tailHi) first=left-tailHi;
    if(last>left-tailLo) last=left-tailLo;
    for(let x=first;x<=last;++x){
      votes[i]=x;
      if(i===k-1) {yield votes.slice();continue;}
      const error=x*step-origin[i];
      yield* walk(i+1,left-x,!i||error<low?error:low,!i||error>high?error:high);
    }
  }
  yield* walk(0,n,0n,0n);
}

// A short certificate for an empty, exact-size nearest-rounding search.
// Nonempty integer intervals can make every sum between their two totals.
export function nearestConflict(printed,{min=1,max,rule='half-up',otherBar=false}) {
  if(min!==max || (rule!=='half-up' && rule!=='half-even')) return;
  checkRange(min,max);
  const n=BigInt(max);
  let lower=0n, upper=0n;
  for(const [i,text] of printed.entries()) {
    const [a,b]=bounds(parse(text),n,rule);
    if(a>b) return 'No whole vote count out of '+n+' rounds to choice '+(i+1)+' ('+text+'%).';
    lower+=a; upper+=b;
  }
  if(lower>n) return 'The printed choices need at least '+lower+' votes, but only '+n+(n===1n?' was':' were')+' cast.';
  if(!otherBar && upper<n) return 'The printed choices can account for at most '+upper+' of the '+n+(n===1n?' vote.':' votes.');
}

// Count at one page-sized headcount. Subtract each visible lower bound;
// then count bounded offsets summing to t (or at most t with hidden Other).
export function nearestCount(printed,size,{rule='half-up',otherBar=false}={}) {
  checkRange(size,size);
  if(size>10000) throw new RangeError('Counting supports at most 10000 voters');
  if(rule!=='half-up' && rule!=='half-even') throw new RangeError('Counting needs a nearest rule');
  if(!Array.isArray(printed)||!printed.length) throw new TypeError('Missing labels');
  const ranges=Array.from(printed,l=>bounds(parse(l),BigInt(size),rule));
  let t=size, span=0, product=1n;
  const widths=[];
  for(const [a,b] of ranges){
    if(a>b) return 0n;
    t-=Number(a);
    const w=Number(b-a);
    if(w){widths.push(w); span+=w; product*=BigInt(w+1);}
  }
  if(t<0) return 0n;
  if(otherBar && t>=span) return product;
  if(t>span) return 0n;
  // Reflect x -> width-x. For a cumulative count the excluded upper
  // tail (>t) reflects to the inclusive lower tail at span-t-1.
  const complement=otherBar && span-t-1<t;
  t=otherBar ? (complement?span-t-1:t) : Math.min(t,span-t);
  let row=Array(t+1).fill(0n); row[0]=1n;
  for(const w of widths){
    const next=Array(t+1);
    let sum=0n;
    for(let i=0;i<=t;i++){
      sum+=row[i]; if(i>w) sum-=row[i-w-1]; next[i]=sum;
    }
    row=next;
  }
  if(!otherBar) return row[t];
  const count=row.reduce((a,b)=>a+b,0n);
  return complement?product-count:count;
}

function chart(printed,rule,otherBar) {
  if (!['half-up','half-even','largest-remainder','largest-remainder-any'].includes(rule))
    throw new RangeError('Unknown display rule');
  if (!Array.isArray(printed) || !printed.length) throw new TypeError('Missing labels');
  const labels = Array.from(printed, parse);
  const apportioned = rule.startsWith('largest-remainder');
  if (apportioned) {
    if (!labels.every(l => l.scale === labels[0].scale))
      throw new RangeError('Largest remainder needs one shared display unit');
    const scale = labels[0].scale, unused = scale - labels.reduce((s,l) => s+l.ink, 0n);
    // The full chart was apportioned before the last label was hidden.
    if (otherBar && unused >= 0n) labels.push({ink:unused, scale});
    else if (unused !== 0n) return null;
  }
  return labels;
}

function prepare(printed, {rule = 'half-up', otherBar = false} = {}) {
  const labels=chart(printed,rule,otherBar);
  if(!labels) return null;
  const apportioned=rule.startsWith('largest-remainder');
  return function*(size) {
    const n = BigInt(size);
    const ranges = labels.map(l => bounds(l,n,rule));
    if (otherBar && !apportioned) ranges.push([0n,n]);
    const candidates = apportioned
      ? apportionedSplits(labels,ranges,n,rule==='largest-remainder-any')
      : splits(ranges,n);
    for (const votes of candidates) yield {size,votes:votes.map(Number)};
  };
}

function checkRange(min,max) {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min<1 || min>max)
    throw new RangeError('Expected an inclusive positive room-size range');
}

export function* rooms(printed, options={}) {
  const {min=1,max,firstPerSize=false}=options;
  checkRange(min,max);
  const atSize=prepare(printed,options);
  if (!atSize) return;
  for (let size=min;size<=max;++size) {
    for (const row of atSize(size)) {
      yield row;
      if (firstPerSize) break;
    }
  }
}

export function* compareSizes(printed,options,other) {
  const {min=1,max}=options;
  checkRange(min,max);
  const left=prepare(printed,options), right=prepare(printed,{...options,rule:other});
  if (!left && !right) return;
  for(let size=min;size<=max;++size) {
    const a=left?.(size).next().value?.votes??null;
    const b=options.rule===other?a:right?.(size).next().value?.votes??null;
    yield {size,left:a,right:b};
  }
}

// A single tally at one headcount, not a count of the intersection.
export function sharedTally(printed,size,rule,other,{otherBar=false}={}) {
  checkRange(size,size);
  const rules=[rule,other], charts=rules.map(r=>chart(printed,r,otherBar));
  if(charts.includes(null)) return null;
  const n=BigInt(size), k=printed.length+Number(otherBar);
  const ap=rules.findIndex(r=>r.startsWith('largest-remainder'));
  const intersect=(a,b)=>[a[0]>b[0]?a[0]:b[0],a[1]<b[1]?a[1]:b[1]];
  const ranges=Array.from({length:k},(_,i)=>charts.reduce((acc,c,j)=>
    c[i]?intersect(acc,bounds(c[i],n,rules[j])):acc,[0n,n]));
  if(ranges.some(([a,b])=>a>b)) return null;
  if(ap<0) return splits(ranges,n).next().value?.map(Number)??null;

  const labels=charts[ap], S=labels[0].scale;
  if(n>=2n*S){
    // Apportion people in the printed proportions. Each signed error
    // has magnitude < S and their spread is <= S, strictly within
    // both the nearest half-unit and either forward priority cutoff.
    const v=labels.map(l=>l.ink*n/S);
    const rem=labels.map(l=>l.ink*n%S);
    const order=v.map((_,i)=>i).sort((a,b)=>rem[b]>rem[a]?1:rem[b]<rem[a]?-1:a-b);
    const spare=Number(n-v.reduce((a,b)=>a+b,0n));
    for(const i of order.slice(0,spare)) ++v[i];
    return v.map(Number);
  }

  // With two apportionment rules, fixed order implies unknown order.
  const any=!rules.includes('largest-remainder'), stride=any?1n:BigInt(k);
  const step=S*stride, width=n*stride-BigInt(!any);
  const origin=labels.map((l,i)=>l.ink*n*stride-(any?0n:BigInt(k-1-i)));
  // A feasible vector's smallest adjusted error is attained at a bar.
  // Below 2S each range has at most four counts, so try <=4k edges.
  const edges=new Set();
  ranges.forEach(([a,b],i)=>{for(let x=a;x<=b;x++) edges.add(x*step-origin[i]);});
  for(const edge of edges){
    const window=[];
    let low=0n,high=0n;
    for(let i=0;i<k;i++){
      const lo=edge+origin[i], hi=lo+width;
      if(hi<0n) break; // BigInt division truncates toward zero.
      const [a,b]=intersect(ranges[i],counts(lo,hi,step,n));
      if(a>b) break;
      window.push([a,b]); low+=a; high+=b;
    }
    if(window.length!==k||n<low||n>high) continue;
    let left=n-low;
    return window.map(([a,b])=>{
      const take=left<b-a?left:b-a; left-=take; return Number(a+take);
    });
  }
  return null;
}

// For a tally already certified by rooms(), explain the *given* printed
// allocation. An unknown priority order need not be uniquely recoverable.
export function allocationReceipt(printed,votes,rule,{otherBar=false}={}){
  if(!rule.startsWith('largest-remainder')) return '';
  const labels=chart(printed,rule,otherBar);
  const n=votes.reduce((s,x)=>s+BigInt(x),0n), S=labels[0].scale;
  const products=votes.map(x=>BigInt(x)*S);
  const floors=products.map(x=>x/n),rem=products.map(x=>x%n);
  const won=floors.map((x,i)=>labels[i].ink>x);
  const places=S.toString().length-3;
  const fmt=x=>places?(x/(S/100n))+'.'+String(x%(S/100n)).padStart(places,'0'):String(x);
  const name=i=>otherBar&&i===votes.length-1?'Other':String(i+1);
  const list=flags=>flags.flatMap((f,i)=>f?[name(i)]:[]).join(', ');
  const spare=S-floors.reduce((a,b)=>a+b,0n);
  let text='Votes: '+votes.join(', ')+'. Floors (%): '+floors.map(fmt).join(', ')+'. ';
  if(!spare)return text+'No units left to assign.';
  text+=spare+' spare '+(spare===1n?'unit':'units')+' of '+fmt(1n)+' percentage point'+'; awarded to '+list(won)+'.';
  const cutoff=rem.reduce((min,r,i)=>won[i]&&r<min?r:min,n);
  if(rem.some((r,i)=>!won[i]&&r===cutoff)){
    const tied=rem.map(r=>r===cutoff);
    text+=' Tied at the cutoff: '+list(tied)+' (each remainder is '+cutoff+'/'+n+' of a unit). Of these, '+list(tied.map((t,i)=>t&&won[i]))+' must receive a unit to print this chart.';
  }
  return text;
}
