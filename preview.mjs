import {rooms} from './chairs.mjs';

// Read one witness past the displayed rows. Exactly limit is still complete.
export function preview(labels, options, limit=50) {
  if (!Number.isSafeInteger(limit) || limit<=0) throw new RangeError('Expected a positive preview limit');
  const rows=[];
  for(const row of rooms(labels,options)){
    if(rows.length===limit) return {rows,more:true};
    rows.push(row);
  }
  return {rows,more:false};
}
export function caption({rows,more}) {
  if(!rows.length) return 'No tally fits under these assumptions.';
  if(more) return 'First '+rows.length+' tallies; at least one more fits.';
  return rows.length===1 ? '1 possible tally.' : rows.length+' possible tallies.';
}

// Merge two complete, size-ordered witness streams, not two truncated previews.
export function compareRooms(labels, options, other, limit=50) {
  if (!Number.isSafeInteger(limit) || limit<=0) throw new RangeError('Expected a positive preview limit');
  const stream=rule=>rooms(labels,{...options,rule,firstPerSize:true});
  const left=stream(options.rule), right=stream(other), rows=[];
  let a=left.next().value, b=right.next().value;
  while (a || b) {
    if (rows.length===limit) return {rows,more:true};
    const size=Math.min(a?.size ?? Infinity,b?.size ?? Infinity);
    rows.push({size,left:a?.size===size?a.votes:null,right:b?.size===size?b.votes:null});
    if (a?.size===size) a=left.next().value;
    if (b?.size===size) b=right.next().value;
  }
  return {rows,more:false};
}

export function comparisonCaption({rows,more}) {
  if (!rows.length) return 'Neither rule fits any room in this range.';
  return more ? 'First '+rows.length+' room sizes; more fit.' :
    rows.length+' matching room size'+(rows.length===1?'':'s')+'.';
}
