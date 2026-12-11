import type { Payment } from '../domain/types.js';
import { deleteRecord, saveRecord } from './repository.js';
import { data } from './snapshot.js';

/**
 * Payments used to be tied to a loan. Loans are their own cost now, so this moves older records over once:
 * a payment on a loan with an amortization is dropped, since the loan's own monthly cost covers it. Any other
 * is kept as a plain monthly cost, so nothing is left hidden. Returns true if anything changed.
 */
export async function migrateLoanLinks(): Promise<boolean> {
  const d = data();
  let changed = false;
  for (const payment of d.payments) {
    const linked = payment as Payment & { loanId?: string };
    if (linked.loanId === undefined) continue;
    changed = true;
    const loan = d.loans.find((item) => item.id === linked.loanId);
    if (loan !== undefined && (loan.amortizationOre ?? 0) > 0) {
      await deleteRecord('payments', payment.id);
    } else {
      const plain: Payment & { loanId?: string } = { ...linked };
      delete plain.loanId;
      await saveRecord('payments', plain);
    }
  }
  return changed;
}
