import type { Ledger } from "./model";

// Keep a slow read across polling ticks. A write invalidates only earlier reads.
export function ledgerReader(
  read: () => Promise<Ledger>,
  accept: (ledger: Ledger) => void,
  fail: () => void,
) {
  let active: Promise<Ledger> | undefined;
  return {
    invalidate() {
      active = undefined;
    },
    async sync() {
      if (active) return;
      const request = read();
      active = request;
      try {
        const ledger = await request;
        if (active === request) accept(ledger);
      } catch {
        if (active === request) fail();
      } finally {
        if (active === request) active = undefined;
      }
    },
  };
}
