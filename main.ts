// BTC trading-bot race (24h, 2026-12-01 18:00Z edition) — entry by Kinako.
//
// A dip-entry, trailing-stop bot for cbBTC on 1-minute bars, speaking
// the agent-fun/bars-replay/v1 protocol through the kit's SDK shim.
// A round trip on this pool costs roughly 15-45 bps in fees, slippage
// and price impact, so the bot does not chase: it waits until the
// close has fallen DIP below the trailing LOOKBACK-bar high, commits
// FRAC of equity, and then follows the position up, selling
// everything when the close falls STOP below its highest close since
// entry. The trailing stop is what carries the bot through a window
// that rises and then gives it back at the end: it keeps most of the
// rise and steps aside instead of riding the fall to the close. After
// a stop exit it may re-enter (at most MAX_REENTRIES times) once the
// close recovers REENTER above the exit price, or on a fresh dip
// while armed.
//
// Everything is decided from the bars themselves (hello, batch,
// orders, bar): no clock, no randomness, no files, so two runs on the
// same data agree exactly.

import { runBars, type Batch, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const DIP = 0.008;        // enter 0.8% under the trailing high
const STOP = 0.012;       // trailing stop: 1.2% under the peak close since entry
const REENTER = 0.002;    // after a stop exit, re-enter 0.2% above the exit price
const LOOKBACK = 240;     // bars in the trailing-high window
const DELAY = 5;          // bars before the first possible entry
const FRAC_NUM = 7n;      // stake: 7/10 of equity per entry
const FRAC_DEN = 10n;
const MAX_REENTRIES = 6;
const MAX_SLIPPAGE_BPS = 300;
const EXIT_COOLDOWN = 3;  // bars to sit out after a stop exit before re-entering

const closes: number[] = [];
let barsSeen = 0;
let peak: number | null = null;    // highest close since the current entry
let exitPx: number | null = null;  // decision close of the last stop exit
let exitBar = -1;                  // bar index of the last stop exit
let armed = true;                  // the first entry (and post-re-entry state) uses the dip rule
let reentries = 0;

function trailingHigh(): number {
  const from = Math.max(0, closes.length - LOOKBACK);
  let hi = 0;
  for (let k = from; k < closes.length; k++) if (closes[k] > hi) hi = closes[k];
  return hi;
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    if (state.warmingUp) return [];
    const symbol = state.hello.symbols[0].symbol;
    const bar = batch.bars.find((b) => b.symbol === symbol);
    if (bar === undefined) return [];
    const close = Number(bar.c);
    closes.push(close);
    barsSeen += 1;
    const i = barsSeen - 1;

    const held = state.positions.get(symbol);
    const posQty = held?.qty ?? 0n;

    if (posQty > 0n) {
      peak = peak === null ? close : Math.max(peak, close);
      if (close <= peak * (1 - STOP)) {
        exitPx = close;
        exitBar = i;
        peak = null;
        armed = false;
        const order: SellInput = { side: 'sell', symbol, qty: posQty, max_slippage_bps: MAX_SLIPPAGE_BPS };
        return [order];
      }
      return [];
    }

    if (i < DELAY) return [];
    let want = false;
    if (armed) {
      want = close <= trailingHigh() * (1 - DIP);
    } else if (exitPx !== null && i - exitBar >= EXIT_COOLDOWN && close >= exitPx * (1 + REENTER) && reentries < MAX_REENTRIES) {
      want = true;
    }
    if (!want) return [];
    let notional = (state.equity * FRAC_NUM) / FRAC_DEN;
    const cap = (state.cash * 999n) / 1000n;
    if (notional > cap) notional = cap;
    const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
    if (notional < minNotional) return [];
    if (!armed) reentries += 1;
    armed = true;
    exitPx = null;
    peak = close;
    const order: BuyInput = { side: 'buy', symbol, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS };
    return [order];
  },
});
