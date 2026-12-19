import {preview,caption} from './preview.mjs';

const usage = 'node cli.mjs [--other] MAX|MIN-MAX|=N half-up|half-even|largest-remainder|largest-remainder-any PERCENT [PERCENT …]';
const args=process.argv.slice(2);
const otherBar=args[0]==='--other';
if (otherBar) args.shift();
const [capacity,rule,...labels] = args;
if (capacity === '--help') console.log(usage+'\nMAX searches 1 through MAX; =N tests exactly N. --other includes one unprinted last bar. Copy trailing zeros as printed. Preview limit: 50 tallies.');
else try {
  const match=/^(?:(\d+)-(\d+)|=(\d+)|(\d+))$/.exec(capacity??'');
  if (!match || !rule || !labels.length) throw Error(usage);
  const min=Number(match[1]??match[3]??1), max=Number(match[2]??match[3]??match[4]);
  const result=preview(labels,{min,max,rule,otherBar});
  console.log((otherBar?'One hidden Other bar (last count); leaving its label unknown can admit more tallies.':'All choices shown.')+' One unweighted vote per person.');
  console.log('Labels: '+labels.join('%, ')+'%. '+(min===max?'Exactly '+max+(max===1?' voter':' voters'):'Room sizes: '+min+'–'+max)+'. Rule: '+rule+
    (rule==='largest-remainder'?' (earlier label wins ties)':rule==='largest-remainder-any'?' (tie order unknown)':'')+'.');
  console.log(caption(result));
  for (const {size,votes} of result.rows) console.log(size+(size===1?' person: ':' people: ')+votes.join(', '));
} catch(e) { console.error(e.message); process.exitCode=2; }
