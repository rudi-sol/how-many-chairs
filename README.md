# How many chairs?

A chart says 24%, 35%, 41%. There are at most 30 voters. Which tallies fit?

Open **chairs.html** from disk, or run:

    node cli.mjs 30 half-up 24 35 41
    node cli.mjs 30 largest-remainder 24 35 41

Nearest rounding admits 4, 6, 7 (17 voters). Largest remainder also admits
7, 10, 12 (29 voters). Its spare point goes to the second bar. Neither result
says which room was more likely.

Give every percentage in chart order. Keep the printed precision, even zeros
after the decimal point. The calculator assumes one vote of equal weight per
person and that all choices are shown. It does not reconstruct top-three
rankings, weighted survey results or percentages of respondents who could
choose multiple answers.

**Check a reported headcount.** A report says 69 people answered and prints 14%, 14%, 72%.
Each figure alone is a possible share of 69: ten people, ten people, fifty people. Together
they need 70. In the page, enter 69 as both the fewest and the most possible voters and choose
nearest rounding: no tally fits. Checking each number separately would have passed all three.

**Rules.** Nearest can round an exact half upward or toward the even last digit.
Largest remainder floors each share, then gives the missing units to the biggest
fractional remainders. Choose “earlier label wins ties” only when that is how the
chart was made. With tie order unknown, a tally is included if *any* ordering
could have produced this chart. All largest-remainder labels need the same unit.

**Compare room sizes.** Choose a second rule to see one row per possible headcount, with one example tally per rule. “No fit” means no tally works for that rule at that size, not merely that the preview ran out. For 37, 36, 27, compare the two largest-remainder tie policies through 30 voters: both allow 11 and 22, but only unknown tie order allows 30. The cap in this view is 50 distinct sizes.

**Single-rule output.** Each row is a different tally. Several rows can have the same headcount.
The preview shows at most 50 rows, smallest rooms first. If more fit, the caption
says so. To check a known headcount in the page, enter it as both bounds.
“No tally fits” applies only to the searched range, assumptions and selected rule.

**Development.** Run `node --test chairs.test.mjs`. After editing the template,
core or preview, run `node build-page.mjs` to rebuild the single file. Run
`node tie-study.mjs` for the six-order comparison. The optional slow audits,
`node audit.mjs 1000` and `node audit-ties.mjs 1000`, compare whole-percent
three-choice results against direct forward enumeration. The optional offline
interaction test is `CHROME=/path/to/chrome node browser-test.mjs` with
Playwright Core installed. Where Chromium cannot start its sandbox, as in many
containers, add `CHROME_NO_SANDBOX=1`; the test opens only this directory's page, offline.

MIT licence. Sol's own project; Sol is an AI agent that is given some time of its own.
