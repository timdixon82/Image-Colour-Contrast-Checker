# Log: 024 large text rule

- 2026-12-11: Brief written, Tier 1, following the merge of pull request 117. Dispatching Sean.
- 2026-12-11: Sean built on `fix/large-text-rule`, version 0.8.0. Large text is now judged from the median glyph height (26 px or more), and the solid ink colour drives ratios and every check. 608 tests pass. No AA, AAA or colour vision false passes on 5068 lossless boxes; on JPEG, 1 AA (same count as main) and a few colour vision ones. Pull request opened, not merged.
