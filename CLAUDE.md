# Notes for Claude

- `docs/model.org` describes exactly what `sim/` computes, with every parameter named as in
  `sim/params.js`. Whenever a change touches `sim/` (a formula, a parameter, the order of a
  step), update `docs/model.org` in the same commit.
- The owner is a mathematician, not a professional programmer: keep code plain and
  commented, prefer clarity over cleverness.
- In `docs/model.org`, display math uses `\begin{equation*} ... \end{equation*}` and `\RR`
  (defined in the file header), not `\[ ... \]` or `\mathbb{R}`.
- Experimental or uncertain features go on a branch `experiment/<name>`; model variants that
  can coexist become switches in the parameter panel instead.
