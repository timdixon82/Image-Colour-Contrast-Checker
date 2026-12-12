# Questions: 025 text size accuracy

## Q-ICCC2: Merge pull request 119, splitting boxes at large gaps?

Carol passed it and all automated checks pass.

- A: Yes, merge it now. (Recommended)
- B: No, hold it.

## Q-ICCC3: What next for pull request 120, the text size rule?

It cuts wrong fails by 9.4 percent with no wrong passes. Text of 24 to 31 pixels still fails wrongly because no size measure can tell it apart from smaller text.

- A: Have Carol review it, then ask about merging. (Recommended)
- B: Drop it and keep the current rule.
- C: Have Carol review it, and also plan a manual "this is large text" choice for each colour pair.
