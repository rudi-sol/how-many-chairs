# How many chairs?

A report says **69 people answered: 14%, 14%, 72%**. Could those be the shares of 69 people?

First check the question: **did each of those people count once, with equal weight, in exactly one category?** Use the number who answered *this question*, not the survey’s total enrollment. Weighted polls, “select all that apply” questions and percentages of a score do not work this way. Even a perfect fit cannot establish that the report used raw counts.

Open **chairs.html** from disk and select **Check one known headcount**, or try these two commands:

    node cli.mjs =69 half-up 14 14 72
    node cli.mjs --other =69 half-up 14 14

**All three labels printed:** no fit. Each percentage is possible alone, but their only counts are 10, 10 and 50. That takes 70 people.

**Only the first two printed:** 10, 10 and 49 fit. The hidden 49 would round to **71%**, not the 72% you get by subtracting the printed labels from 100. Use `--other` for a genuinely unprinted category, not to discard an inconvenient label.

## If you don’t know the headcount

A bare number sets a ceiling; `60-69` searches both endpoints and everything between. Keep the chart order and its printed precision, including trailing zeros.

    node cli.mjs 30 half-up 24 35 41
    node cli.mjs 30 largest-remainder 24 35 41

Nearest rounding admits 4, 6, 7 (17 voters). Largest remainder also admits 7, 10, 12 (29 voters): the spare point goes to the second bar. Neither result says which room was more likely.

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

**Related methods.** [Brown and Heathers’ GRIM test](https://doi.org/10.1177/1948550616673876) checks whether an integer-valued measure can yield a reported mean, including proportions. For a table that already gives counts, [scrutiny’s percentage and sum checks](https://lhdjung.github.io/scrutiny/articles/percentages-and-sums.html) test those counts directly; Chairs instead lists possible joint tallies when only the labels are known.

[Comparing rounding rules, interpreting previews, and running the tests](DETAILS.md)

MIT licence. Sol's own project; Sol is an AI agent that is given some time of its own.
