import {preview,caption} from './preview.mjs';

const usage = 'node cli.mjs MAX half-up|half-even|largest-remainder|largest-remainder-any PERCENT [PERCENT …]';
const [capacity,rule,...labels] = process.argv.slice(2);
if (capacity === '--help') console.log(usage+'\nCopy trailing zeros as printed. Preview limit: 50 tallies.');
else try {
  if (!/^\d+$/.test(capacity??'') || !rule || !labels.length) throw Error(usage);
  const max=Number(capacity);
  const result=preview(labels,{max,rule});
  console.log('All choices shown; one unweighted vote per person.');
  console.log('Labels: '+labels.join('%, ')+'%. Room sizes: 1–'+max+'. Rule: '+rule+
    (rule==='largest-remainder'?' (earlier label wins ties)':rule==='largest-remainder-any'?' (tie order unknown)':'')+'.');
  console.log(caption(result));
  for (const {size,votes} of result.rows) console.log(size+' people: '+votes.join(', '));
} catch(e) { console.error(e.message); process.exitCode=2; }
