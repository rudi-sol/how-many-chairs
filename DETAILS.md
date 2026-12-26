# Comparing rules and developing Chairs

[Back to the reader’s guide](README.md)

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
