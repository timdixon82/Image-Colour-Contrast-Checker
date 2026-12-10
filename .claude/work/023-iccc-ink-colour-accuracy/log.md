# Log: 023 ink colour accuracy

- 2026-12-10: Brief written, Tier 1. Dispatching Sean to build.
- 2026-12-10: Sean built on `fix/ink-colour-accuracy`, version 0.7.2. Reported ink is now the strongest 25% of the ink cluster; strip filtering rules keep their old inputs. 613 tests pass. Residual over-read risks (shadow, two colours in one strip, vertical gradient, noise) are listed in the pull request for Carol.
