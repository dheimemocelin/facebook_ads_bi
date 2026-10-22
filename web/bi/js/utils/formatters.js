const locale = new Intl.NumberFormat("pt-BR");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const formatNumber = (value) => locale.format(Number(value) || 0);
export const formatCurrency = (value) => currency.format(Number(value) || 0);
export const formatPercent = (value, digits = 2) => `${((Number(value) || 0) * 100).toFixed(digits).replace(".", ",")}%`;
export const formatDelta = (value) => {
  if (value === null || !Number.isFinite(value)) return "Sem base comparativa";
  const amount = `${Math.abs(value * 100).toFixed(1).replace(".", ",")}%`;
  return `${value >= 0 ? "↑" : "↓"} ${amount} vs período anterior`;
};
export const formatDate = (value) => new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(" de ", " ");
export const compactText = (value, max = 44) => String(value || "").length > max ? `${String(value).slice(0, max - 1)}…` : String(value || "—");
