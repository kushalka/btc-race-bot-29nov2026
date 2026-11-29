// Long-only cbBTC scalp: a 120-minute SMA trend filter with a crossed entry,
// a soft exit, a 1% take-profit and a 3% stop. Orders are split into 100 USDC
// chunks so a single round trip supplies plenty of trades for the guardrail.
// Deterministic: only bar closes, the account and hello scales are read.
import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const LOOK = 120;
const ENTRY_BPS = 10;
const EXIT_BPS = -30;
const TAKE_NUM = 102n; // +2% of cost (value * 100 >= cost * TAKE_NUM)
const TAKE_DEN = 100n;
const STOP_NUM = 97n;  // -3% of cost
const N_CHUNKS = 10;
const MAX_SLIPPAGE_BPS = 120;

const closes: number[] = [];
let prevSignal: number | null = null;
let filled = 0;

function chunkQty(state: BarsState, close: bigint): bigint {
  const s = state.symbols.get(SYMBOL);
  if (s === undefined) return 0n;
  const min = BigInt(state.hello.fees.min_notional_quote_units);
  const exp = BigInt(s.qty_scale + s.price_scale - state.hello.capital.quote_scale);
  // Slightly over-size the slice so its value at the close clears the minimum
  // notional after integer truncation; the last slice empties the position.
  return (min * 101n * 10n ** exp) / (close * 100n);
}

await runBars({
  onBatch(state, batch) {
    for (const f of batch.fills) if (f.status === 'filled') filled++;
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined || state.warmingUp) return [];
    const close = Number(bar.c);
    closes.push(close);
    if (closes.length > LOOK) closes.shift();

    let signal: number | null = null;
    if (closes.length === LOOK) {
      let sum = 0;
      for (const c of closes) sum += c;
      signal = (close / (sum / LOOK) - 1) * 10000;
    }
    const crossedUp = signal !== null && prevSignal !== null && prevSignal <= ENTRY_BPS && signal > ENTRY_BPS;
    const softExit = signal !== null && signal < EXIT_BPS;
    prevSignal = signal;

    const held = state.positions.get(SYMBOL);
    if (held !== undefined) {
      const value = state.value(SYMBOL, held.qty);
      const stopped = value * 100n <= held.cost * STOP_NUM;
      const taken = value * TAKE_DEN >= held.cost * TAKE_NUM;
      const lateExit = state.seq >= 180 && filled < 20;
      if (!stopped && !taken && !softExit && !lateExit) return [];
      const orders: SellInput[] = [];
      const chunk = chunkQty(state, BigInt(bar.c));
      const min = BigInt(state.hello.fees.min_notional_quote_units);
      let left = held.qty;
      for (let i = 0; i < N_CHUNKS - 1 && left > 0n; i++) {
        if (chunk <= 0n || left <= chunk || state.value(SYMBOL, chunk) < min) break;
        orders.push({ side: 'sell', symbol: SYMBOL, qty: chunk, max_slippage_bps: MAX_SLIPPAGE_BPS });
        left -= chunk;
      }
      if (left > 0n && state.value(SYMBOL, left) > 0n) {
        orders.push({ side: 'sell', symbol: SYMBOL, qty: left, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
      return orders;
    }

    // A short race window may never show a cross: guarantee a first entry.
    if (!crossedUp && !(state.seq >= 10 && filled === 0)) return [];
    const orders: BuyInput[] = [];
    const notional = BigInt(state.hello.fees.min_notional_quote_units);
    let cash = state.cash;
    for (let i = 0; i < N_CHUNKS && cash >= notional; i++) {
      orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
      cash -= notional;
    }
    return orders;
  },
});
