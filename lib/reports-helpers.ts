export function formatPeriodChange(pct: number | null | undefined): {
  label: string;
  positive: boolean | null;
} {
  if (pct === null || pct === undefined) {
    return { label: "No prior period baseline", positive: null };
  }
  if (pct === 0) {
    return { label: "0% vs prior period", positive: null };
  }
  return {
    label: `${pct > 0 ? "+" : ""}${pct}% vs prior period`,
    positive: pct > 0,
  };
}
