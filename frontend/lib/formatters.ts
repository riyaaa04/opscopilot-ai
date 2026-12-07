export function formatCurrency(amount: number, currency = "USD"): string {
  const locale = currency.toUpperCase() === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatLeadBudget(
  amount: number,
  currency?: string,
  budgetDisplay?: string
): string {
  const normalizedCurrency = currency?.trim().toUpperCase();
  if (normalizedCurrency === "INR" || normalizedCurrency === "USD") {
    if (Number.isFinite(amount) && amount > 0) {
      return formatCurrency(amount, normalizedCurrency);
    }
    if (budgetDisplay) {
      const symbol = normalizedCurrency === "INR" ? "₹" : "$";
      return `${symbol}${budgetDisplay}`;
    }
  }
  if (budgetDisplay?.trim()) {
    return budgetDisplay.trim();
  }
  if (Number.isFinite(amount) && amount > 0) {
    return formatNumber(amount);
  }
  return "Not specified";
}

export function formatCurrencyPrecise(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatDuration(durationMs: number): string {
  if (durationMs < 1000) {
    return `${durationMs}ms`;
  }
  const seconds = (durationMs / 1000).toFixed(1);
  return `${seconds}s`;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}
