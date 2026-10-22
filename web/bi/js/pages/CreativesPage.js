import { el } from "../utils/dom.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { pageHeader, scoped } from "./EntityPage.js";

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const safeDivide = (a, b) => (b ? a / b : null);
const resolveImageUrl = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw) || raw.startsWith("data:")) return raw;
  return raw.replace(/^\.\.\/data\//, "../../data/");
};

function groupCreatives(rows, accountNames = new Map()) {
  const grouped = new Map();
  rows.forEach((row) => {
    const id = `${row.ad_account_id || "account-unknown"}|${row.ad_id || row.ad_name || "creative-unknown"}`;
    const item = grouped.get(id) || {
      id,
      name: row.ad_name || "Criativo sem nome",
      campaign: row.campaign_name || "Campanha sem nome",
      account: accountNames.get(row.ad_account_id) || row.ad_account_id || "Conta não identificada",
      imageUrl: resolveImageUrl(row.image_url),
      spend: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
      leads: 0,
      conversations: 0,
    };
    item.spend += number(row.spend);
    item.impressions += number(row.impressions);
    item.reach += number(row.reach);
    item.clicks += number(row.clicks);
    item.leads += number(row.leads);
    item.conversations += number(row.conversations);
    if (!item.imageUrl && row.image_url) item.imageUrl = resolveImageUrl(row.image_url);
    grouped.set(id, item);
  });
  return [...grouped.values()]
    .map((item) => {
      const results = item.leads + item.conversations;
      return {
        ...item,
        results,
        cpl: safeDivide(item.spend, results),
        costPerConversation: safeDivide(item.spend, item.conversations),
        ctr: safeDivide(item.clicks, item.impressions),
        cpc: safeDivide(item.spend, item.clicks),
        frequency: safeDivide(item.impressions, item.reach),
      };
    })
    .sort((a, b) => b.results - a.results || b.spend - a.spend);
}

const metric = (label, value) => el("div", { className: "creative-metric", children: [el("span", { text: label }), el("strong", { text: value })] });

function creativeCard(item, index) {
  const media = item.imageUrl
    ? el("img", { className: "creative-image", attrs: { src: item.imageUrl, alt: item.name, loading: "lazy" } })
    : el("div", { className: "creative-image creative-image-empty", children: [el("span", { text: "Imagem não disponível" })] });
  if (media.tagName === "IMG") {
    media.addEventListener("error", () => {
      media.replaceWith(el("div", { className: "creative-image creative-image-empty", children: [el("span", { text: "Imagem não disponível" })] }));
    });
  }
  return el("article", {
    className: "creative-card",
    children: [
      el("div", { className: "creative-media", children: [media, el("span", { className: "creative-rank", text: `#${index + 1}` })] }),
      el("div", {
        className: "creative-card-body",
        children: [
          el("h3", { text: item.name, attrs: { title: item.name } }),
          el("p", { className: "creative-account", text: item.account, attrs: { title: item.account } }),
          el("p", { className: "creative-campaign", text: item.campaign, attrs: { title: item.campaign } }),
          el("div", {
            className: "creative-primary-metrics",
            children: [
              metric("Resultados", formatNumber(item.results)),
              metric("Investimento", formatCurrency(item.spend)),
              metric("CPL", item.cpl === null ? "—" : formatCurrency(item.cpl)),
            ],
          }),
          el("div", {
            className: "creative-detail-grid",
            children: [
              metric("Impressões", formatNumber(item.impressions)),
              metric("Cliques", formatNumber(item.clicks)),
              metric("Leads", formatNumber(item.leads)),
              metric("Conversas", formatNumber(item.conversations)),
              metric("CTR", item.ctr === null ? "—" : formatPercent(item.ctr)),
              metric("CPC", item.cpc === null ? "—" : formatCurrency(item.cpc)),
              metric("Frequência", item.frequency === null ? "—" : item.frequency.toFixed(2).replace(".", ",")),
              metric("Custo/conversa", item.costPerConversation === null ? "—" : formatCurrency(item.costPerConversation)),
            ],
          }),
        ],
      }),
    ],
  });
}

export function CreativesPage({ state, data, rows, accountNames } = {}) {
  const effectiveRows = rows || (data?.campaigns ? scoped(data.campaigns, state || {}) : []);
  const effectiveNames = accountNames || data?.accountNames || new Map();
  const items = groupCreatives(effectiveRows, effectiveNames);
  const total = items.reduce((sum, item) => sum + item.results, 0);

  const library = el("div", {
    className: "creatives-library",
    children: [
      el("div", {
        className: "creative-library-summary",
        children: [
          el("div", {
            children: [
              el("span", { className: "entity-kicker", text: "Biblioteca de criativos" }),
              el("h2", { text: "Criativos que geraram resultado" }),
              el("p", { text: "Detalhamento por imagem a partir dos anúncios reais no período selecionado." }),
            ],
          }),
          el("div", {
            className: "creative-summary-stats",
            children: [metric("Total de criativos", formatNumber(items.length)), metric("Resultados", formatNumber(total))],
          }),
        ],
      }),
      items.length
        ? el("div", { className: "creative-grid", children: items.map(creativeCard) })
        : el("div", {
            className: "entity-panel entity-empty",
            children: [
              el("span", { className: "entity-empty-mark", text: "—" }),
              el("strong", { text: "Sem criativos no período" }),
              el("p", { text: "Nenhum anúncio com dados disponível para os filtros selecionados." }),
            ],
          }),
    ],
  });

  if (state && data) {
    const page = el("section", { className: "entity-page creatives-page" });
    page.append(pageHeader("creatives", state, data), library);
    return page;
  }

  return library;
}
