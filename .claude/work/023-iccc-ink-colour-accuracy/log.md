# Log: 023 ink colour accuracy

- 2026-12-10: Brief written, Tier 1. Dispatching Sean to build.
- 2026-12-10: Sean built on `fix/ink-colour-accuracy`, version 0.7.2. Reported ink is now the strongest 25% of the ink cluster; strip filtering rules keep their old inputs. 613 tests pass. Residual over-read risks (shadow, two colours in one strip, vertical gradient, noise) are listed in the pull request for Carol.
- [2026-12-10 21:44:23] subagent completed
- 2026-12-10: Rework. The darkest 25% reading is replaced by a solid ink colour reading that is never lower than main and falls back to main on gradients and noise. The four risk cases now read the same as main. 621 tests pass.
- [2026-12-10 21:54:10] subagent completed
- 2026-12-10: Second rework after a real Chrome run. The solid ink reading now applies only when it changes no verdict (both readings under 3, or both 7 or more). Box height could not be used: 23 px and 24 px fonts give overlapping heights. Readings between 3 and 7 are the same as on main.
- 2026-12-10: Third rework after Carol's review. Pairs and every verdict now use main's reading. The solid ink is used only for the displayed foreground colour and ratio. Carol's comparison over 60 real-box images shows no differences. 559 tests pass.
- [2026-12-10 22:04:29] subagent completed
- [2026-12-10 22:16:33] subagent completed
- [2026-12-10 22:20:19] subagent completed
- [2026-12-10 22:21:52] subagent completed
- [2026-12-10 22:25:27] subagent completed
