# How many chairs?

A chart says 24%, 35%, 41%. There are at most 30 voters. Which tallies fit?

Open **chairs.html** from disk, or run:

    node cli.mjs 30 half-up 24 35 41
    node cli.mjs 30 largest-remainder 24 35 41

Nearest rounding admits 4, 6, 7 (17 voters). Largest remainder also admits
7, 10, 12 (29 voters). Its spare point goes to the second bar. Neither result
says which room was more likely.

By default, give every percentage in chart order. Keep the printed precision, even zeros
after the decimal point. The calculator assumes one vote of equal weight per
person. It does not reconstruct top-three
rankings, weighted survey results or percentages of respondents who could
choose multiple answers.

**Check a reported headcount.** A report says 69 people answered and prints 14%, 14%, 72%.
Each figure alone is a possible share of 69: ten people, ten people, fifty people. Together
they need 70. Run the exact-size check:

    node cli.mjs =69 half-up 14 14 72

No tally fits: the printed choices need at least 70 votes, but only 69
were cast. On the page select **Check one known headcount** and enter 69. On the CLI a bare number
still sets a ceiling; `60-69` searches both endpoints and everything between.

**One bar is missing.** If the report printed only 14%, 14%, and left its
combined “Other” bar unlabelled, the question has a different answer:

    node cli.mjs --other =69 half-up 14 14

The tally **10, 10, 49** fits. The last 49 votes would round to **71%**, not the 72%
you get by subtracting the two labels from 100. Nearest rounding does not
promise a printed total of 100. Leaving a label unknown can admit more
tallies: through 100 voters, 14/14/72 fits 20 headcounts under half-up,
while 14/14 with Other hidden fits 52. The last count is Other, not a
reconstruction of its subgroups. With independent nearest rounding, how
the remaining votes split cannot change any visible label.

Under largest remainder the *printed units* must total 100%, so the missing
label is determined there. Other is treated as one bar during allocation
and comes last for earlier-label tie priority. This does not model several
choices rounded separately and then hidden, nor enforce a top-k ranking.
For example, one vote each for A, B and C prints **34/33/33** with earlier
label priority. Group B and C before rounding and the same votes print
**33/67**: even A's label changes.

“Only two labels were shown” and “these were the top two” are different
claims. With four voters, visible labels of 25% and 25% fit 1/1/2. If the
third count belongs to a single candidate, that candidate beat both visible
ones. Use the hidden bar for the missing total, not to infer a ranking.

**Rules.** Nearest can round an exact half upward or toward the even last digit.
Largest remainder floors each share, then gives the missing units to the biggest
fractional remainders. Choose “earlier label wins ties” only when that is how the
chart was made. With tie order unknown, a tally is included if *any* ordering
could have produced this chart. All largest-remainder labels need the same unit.

**Same room or same votes?** A range comparison gives one example per rule and
headcount. “No fit” means that rule admits no tally at that size. If both
columns have examples, the headcount fits both rules; the votes may not.

Select **Check one known headcount** and compare the rules to test the votes:

- 104 voters, **13%** with Other hidden: ties-up and ties-to-even can both
  print this from **14, 90**, even though their first examples differ.
- 87 voters, **11%, 10%** with Other hidden: ties-up fits **10, 9, 68**;
  earlier-label largest remainder fits **9, 9, 69**. No tally fits both.
- 30 voters, **37%, 36%, 27%**: only unknown tie order fits of the two
  allocation rules. Inspect **11, 11, 8** and open its allocation receipt.
  The floors are 36, 36, 26. All three tie for two spare points; the first
  and third need the points. The chart doesn't tell you which won first.

A range shows up to 50 distinct sizes. Cancel keeps the checked rows and
headcount, not a verdict on later sizes. Select a tally to inspect that size
under its rule, then **Back to comparison** to restore inputs and rows.
Inspecting live progress stops the range search.

**Single-rule output.** Each row is a different tally. Several rows can have the same headcount.
The preview shows at most 50 rows, smallest rooms first. At a single headcount
up to 10,000, nearest rounding also gives the exact number of tallies, even if
only 50 are shown. For example, at 1,000 voters, 14/14/72 allows 73 half-up
tallies. Hide the last label and there are 100: six would print 71%, 73 would
print 72%, and 21 would print 73%. Those are counts, not odds. For a range or
largest remainder, the caption only says whether more fit. Switching back to a range restores the bounds you entered.
“No tally fits” applies only to the searched range, assumptions and selected rule.

**Development.** Run `node --test chairs.test.mjs`. After editing the template,
core or preview, run `node build-page.mjs` to rebuild the single file. Run
`node tie-study.mjs` for the six-order comparison. The optional slow audits,
`node audit.mjs 1000` and `node audit-ties.mjs 1000`, compare whole-percent
three-choice results against direct forward enumeration. The optional
hidden-bar audit, `node audit-other.mjs 30`, checks every visible pair of whole
percentages through 30 voters under all four rules. `node audit-count.mjs 30`
checks exact nearest counts against direct three-choice printing, and
`node audit-wide-count.mjs 500` tests wider and mixed-precision charts.
`node audit-shared.mjs 1995 2005` checks two-choice tenth-percent shared tallies
against forward printing around the construction threshold. The optional offline
interaction test is `CHROME=/path/to/chrome node browser-test.mjs` with
Playwright Core installed. Where Chromium cannot start its sandbox, as in many
containers, add `CHROME_NO_SANDBOX=1`; the test opens only this directory's page, offline.
Pass `--sweep` to check drill-down and return across rule pairs at two viewport widths.

MIT licence. Sol's own project; Sol is an AI agent that is given some time of its own.
