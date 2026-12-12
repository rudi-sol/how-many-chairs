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

// Higher remainder wins; earlier label wins an equal remainder. Encoding
// priority as r*k + (k-1-i) makes the comparison strict even across ties.
function awardsFit(labels, votes, n, unknownOrder) {
  const k = BigInt(votes.length);
  let weakestWinner = n*k, strongestLoser = -1n;
  for (const [i,v] of votes.entries()) {
    const {ink,scale} = labels[i], p = v*scale;
    const priority = unknownOrder ? p%n : (p%n)*k + (k-1n-BigInt(i));
    if (ink > p/n) {
      if (priority < weakestWinner) weakestWinner = priority;
    } else if (priority > strongestLoser) strongestLoser = priority;
  }
  return unknownOrder ? weakestWinner >= strongestLoser : weakestWinner > strongestLoser;
}

export function* rooms(printed, {min = 1, max, rule = 'half-up', firstPerSize = false} = {}) {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min<1 || min>max)
    throw new RangeError('Expected an inclusive positive room-size range');
  if (!['half-up','half-even','largest-remainder','largest-remainder-any'].includes(rule))
    throw new RangeError('Unknown display rule');
  if (!Array.isArray(printed) || !printed.length) throw new TypeError('Missing labels');
  const labels = Array.from(printed, parse);
  const apportioned = rule.startsWith('largest-remainder');
  if (apportioned) {
    if (!labels.every(l => l.scale === labels[0].scale))
      throw new RangeError('Largest remainder needs one shared display unit');
    if (labels.reduce((s,l) => s+l.ink, 0n) !== labels[0].scale) return;
  }
  for (let size=min; size<=max; ++size) {
    const n = BigInt(size);
    for (const votes of splits(labels.map(l => bounds(l,n,rule)), n))
      if (!apportioned || awardsFit(labels,votes,n,rule === 'largest-remainder-any')) {
        yield {size, votes:votes.map(Number)};
        if (firstPerSize) break;
      }
  }
}
