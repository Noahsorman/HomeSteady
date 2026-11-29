import * as calc from '../domain/calc.js';
import { readAll } from './db.js';
import { STORE_NAMES, type Meta, type RecordMap, type StoreName } from './schema.js';

/** Everything the screens need, loaded from IndexedDB. Deleted records are left out. */
export type Snapshot = { [S in StoreName]: (RecordMap[S] & Meta)[] };

let current: Snapshot | undefined;

/** Synchronous access for rendering. Throws if called before the first load. */
export function data(): Snapshot {
  if (!current) throw new Error('Data has not been loaded yet');
  return current;
}

/**
 * A monthly payment on a loan with an amortization is worked out from the loan (interest on the current
 * balance plus the repayment), not typed in. Done here so every screen sees the same amount.
 */
function withLoanPayments(loaded: Snapshot): Snapshot['payments'] {
  return loaded.payments.map((payment) => {
    if (payment.loanId === undefined || payment.frequency !== 'monthly') return payment;
    const loan = loaded.loans.find((item) => item.id === payment.loanId);
    if (loan === undefined || loan.amortizationOre === undefined || loan.amortizationOre <= 0) return payment;
    return { ...payment, amountOre: calc.loanMonthlyPaymentOre(loan) };
  });
}

/** Reloads from IndexedDB and tells the UI to re-render. */
export async function reloadSnapshot(): Promise<void> {
  const raw = await Promise.all(STORE_NAMES.map((name) => readAll(name)));
  const entries = STORE_NAMES.map((name, index) => [
    name,
    (raw[index] as Meta[]).filter((record) => !record.deleted),
  ]);
  const loaded = Object.fromEntries(entries) as unknown as Snapshot;
  current = { ...loaded, payments: withLoanPayments(loaded) };
  window.dispatchEvent(new Event('data-changed'));
}
