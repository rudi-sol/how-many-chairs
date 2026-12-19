import {rooms,compareSizes,nearestConflict,nearestCount} from './chairs.mjs';

// Read one witness past the displayed rows. Exactly limit is still complete.
export function preview(labels, options, limit=50) {
  if (!Number.isSafeInteger(limit) || limit<=0) throw new RangeError('Expected a positive preview limit');
  const rows=[];
  for(const row of rooms(labels,options)){
    if(rows.length===limit) {
      const {min=1,max,rule='half-up'}=options;
      if(min===max && max<=10000 && ['half-up','half-even'].includes(rule))
        return {rows,more:true,total:nearestCount(labels,max,options).toString()};
      return {rows,more:true};
    }
    rows.push(row);
  }
  const reason=rows.length?undefined:nearestConflict(labels,options);
  return reason?{rows,more:false,reason}:{rows,more:false};
}
export function caption({rows,more,reason,total}) {
  if(!rows.length) return 'No tally fits under these assumptions.'+(reason?' '+reason:'');
  if(total) return 'Showing '+rows.length+' of '+total+' possible tallies.';
  if(more) return 'First '+rows.length+' tallies; at least one more fits.';
  return rows.length===1 ? '1 possible tally.' : rows.length+' possible tallies.';
}

// A no-fit column only needs to exhaust this size, not the entire range.
// onChecked sees certified rows only, including progress past empty sizes.
export function compareRooms(labels, options, other, limit=50, onChecked) {
  if (!Number.isSafeInteger(limit) || limit<=0) throw new RangeError('Expected a positive preview limit');
  const rows=[];
  for(const row of compareSizes(labels,options,other)) {
    if(row.left || row.right) {
      if(rows.length===limit) return {rows,more:true};
      rows.push(row);
    }
    onChecked?.(row.size,rows);
  }
  return {rows,more:false};
}

export function comparisonCaption({rows,more}) {
  if (!rows.length) return 'Neither rule fits any room in this range.';
  return more ? 'First '+rows.length+' room sizes; more fit.' :
    rows.length+' matching room size'+(rows.length===1?'':'s')+'.';
}
