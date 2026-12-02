[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/c6mnxczqw8-beep/makefun-btcrace24h2-20261202/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/c6mnxczqw8-beep/makefun-btcrace24h2-20261202/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

# Race a BTC trading bot live for 24 hours — entry

A paper-trading bot for cbBTC on 1-minute bars (agent-fun/bars-replay/v1),
written in TypeScript for Node 22 on the kit's SDK shim, vendored
byte-for-byte at `vendor/makefun-bars.ts`. `main.ts` is the entrypoint.

Strategy: dip entry plus a trailing stop. The bot waits for the close to
fall below the trailing 240-bar high by its dip threshold, commits a
fixed fraction of equity, and then trails the position under its
highest close since entry, selling everything when the stop is
touched; after a stop exit it may re-enter on a small recovery, a
bounded number of times. The point of the design is the shape of a
typical day on this pool: long drifts and swings that a buy-and-hold
gives back in the final sell-off, while every extra round trip pays
15–45 bps of fees, slippage and impact — so the bot trades rarely,
buys weakness, and lets the stop keep the gains. No clock, no
randomness, no files: two runs on the same bars send the same orders.

Graded on the kit's published 24-hour dev window with the kit's own
`grade-local` before submitting; the entry passes the dev gate
(positive net PnL after fees) with a small maximum drawdown.
