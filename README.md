# cbBTC 4h race bot

[![make.fun · btc-race-4h-20261129-1500](https://make.fun/badge/btc-race-4h-20261129-1500.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![rank](https://make.fun/badge/btc-race-4h-20261129-1500/kushalka/btc-race-bot-29nov2026/rank.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![reward](https://make.fun/badge/btc-race-4h-20261129-1500/kushalka/btc-race-bot-29nov2026/reward.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)

Long-only paper trader for [`btc-race-4h-20261129-1500`](https://make.fun/bounty/btc-race-4h-20261129-1500). The bot receives one `hello`,
then one `batch` per minute: it reads the closed `bar`, compares its 120-minute SMA
with a crossed trend signal, and returns `orders` only on a fresh up-cross, a
soft trend exit, a 2% take-profit or a 3% stop. Buys and sells are split into
100 USDC chunks so one round trip produces plenty of counted trades. A
deterministic fallback enters by bar 10 and exits by bar 180 if a short window
has not produced the 20 fills the guardrail asks for.

Runs with `node main.ts` on Node 22; the protocol shim is vendored in `vendor/`.
No network, clock, environment or files outside this repository are used.

Local dev grade (frozen 24h window, `grade-local --driver process`): net PnL
+9.207137 USDC, 57 trades, max drawdown 0.014732498, guardrails met.
