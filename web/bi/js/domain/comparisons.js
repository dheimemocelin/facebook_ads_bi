import { aggregate, delta } from "./metrics.js";

export function comparePeriods(currentRows, previousRows, currentAccounts = [], previousAccounts = []) {
  const current = aggregate(currentRows, currentAccounts);
  const previous = aggregate(previousRows, previousAccounts);
  return { current, previous, deltas: { spend: delta(current.spend, previous.spend), results: delta(current.results, previous.results), cpl: delta(current.cpl, previous.cpl), ctr: delta(current.ctr, previous.ctr), cpc: delta(current.cpc, previous.cpc), frequency: delta(current.frequency, previous.frequency) } };
}
