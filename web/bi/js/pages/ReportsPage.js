import { el } from "../utils/dom.js";
import { aggregate, campaignPerformance, dailySeries } from "../domain/metrics.js";
import { formatCurrency, formatDate, formatNumber, formatPercent } from "../utils/formatters.js";
import { accountIsSelected, selectedAccountIds } from "../app/state.js";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const ratio = (value, base) => (base ? (value - base) / base : null);
const signed = (value) => (value === null ? "—" : `${value >= 0 ? "+" : ""}${(value * 100).toFixed(1).replace(".", ",")}%`);
const reportAccount = (state, data) => {
  const ids = selectedAccountIds(state);
  return !ids.length ? "Todas as contas" : ids.length === 1 ? data.accountNames?.get(ids[0]) || ids[0] : `${ids.length} contas selecionadas`;
};

function modelFor({ state, data }) {
  const rows = (data.campaigns || []).filter((row) => accountIsSelected(row, state) && row.date >= state.startDate && row.date <= state.endDate);
  const previous = (data.campaigns || []).filter((row) => accountIsSelected(row, state) && state.previousStart && row.date >= state.previousStart && row.date <= state.previousEnd);
  const period = state?.startDate && state?.endDate ? `${state.startDate} → ${state.endDate}` : "Período selecionado";
  return {
    rows,
    previous,
    current: aggregate(rows),
    prior: aggregate(previous),
    daily: dailySeries(rows),
    campaigns: campaignPerformance(rows).slice(0, 10),
    account: reportAccount(state, data),
    period,
  };
}

function deltaText(current, prior, key) {
  return signed(ratio(current[key], prior[key]));
}
function kpi(label, value, delta, tone = "blue") {
  return el("div", {
    className: `report-kpi ${tone}`,
    children: [
      el("span", { text: label }),
      el("strong", { text: value }),
      el("small", { text: delta === "—" ? "Sem comparação" : `${delta} vs período anterior` }),
    ],
  });
}

function reportHeader(model, onDownload) {
  const button = el("button", { className: "report-download", attrs: { type: "button" }, text: "Baixar relatório HTML" });
  button.addEventListener("click", onDownload);
  return el("header", {
    className: "report-page-header",
    children: [
      el("div", {
        children: [
          el("span", { className: "report-eyebrow", text: "Relatório executivo" }),
          el("h1", { text: "DDM Insights · Meta BI" }),
          el("p", { text: `${model.account} · ${model.period}` }),
        ],
      }),
      button,
    ],
  });
}

function reportReading(model) {
  const current = model.current;
  const prior = model.prior;
  const resultDelta = ratio(current.results, prior.results);
  const cplDelta = ratio(current.cpl, prior.cpl);
  const volumeText =
    resultDelta === null
      ? "não há base comparativa disponível"
      : resultDelta < 0
        ? `os resultados recuaram ${Math.abs(resultDelta * 100).toFixed(1).replace(".", ",")}%`
        : `os resultados cresceram ${(resultDelta * 100).toFixed(1).replace(".", ",")}%`;
  const efficiencyText =
    cplDelta === null
      ? "o CPL não possui base comparativa"
      : cplDelta < 0
        ? `o CPL melhorou ${Math.abs(cplDelta * 100).toFixed(1).replace(".", ",")}%`
        : `o CPL subiu ${(cplDelta * 100).toFixed(1).replace(".", ",")}%`;
  return el("section", {
    className: "report-reading-block",
    children: [
      el("span", { className: "report-eyebrow", text: "Leitura do período" }),
      el("h2", { text: resultDelta !== null && resultDelta < 0 ? "Volume sob atenção" : "Evolução do período" }),
      el("p", { text: `No período foram investidos ${formatCurrency(current.spend)} e gerados ${formatNumber(current.results)} resultados, com custo médio de ${current.results ? formatCurrency(current.cpl) : "—"}.` }),
      el("p", { text: `Na comparação, ${volumeText}; ${efficiencyText}.` }),
      el("div", {
        className: "report-reading-grid",
        children: [
          el("div", { children: [el("span", { text: "Maior contribuição" }), el("strong", { text: model.campaigns[0]?.name || "Sem campanha com dados" })] }),
          el("div", { children: [el("span", { text: "Principal atenção" }), el("strong", { text: model.campaigns.find((row) => row.results === 0 && row.spend > 0)?.name || "Nenhum sinal crítico identificado" })] }),
        ],
      }),
    ],
  });
}

function dailyTable(model) {
  const max = Math.max(1, ...model.daily.map((row) => row.spend));
  const rows = model.daily.map((row) =>
    el("tr", {
      children: [
        el("td", { text: formatDate(row.date) }),
        el("td", { className: "number", text: formatCurrency(row.spend) }),
        el("td", { className: "number", text: formatNumber(row.results) }),
        el("td", { className: "number", text: row.results ? formatCurrency(row.cpl) : "—" }),
        el("td", {
          children: [
            el("div", {
              className: "report-bar-track",
              children: [el("i", { className: "report-bar", attrs: { style: `width:${Math.max(2, (row.spend / max) * 100)}%` } })],
            }),
          ],
        }),
      ],
    })
  );
  const table = el("table", { className: "report-table" });
  const headerCells = ["Dia", "Investimento", "Resultados", "CPL", "Intensidade"].map((label, index) => el("th", { className: index ? "number" : "", text: label }));
  const headerRow = el("tr", { children: headerCells });
  const header = el("thead", { children: [headerRow] });
  const body = el("tbody", { children: rows });
  table.append(header, body);
  return el("section", {
    className: "report-section",
    children: [
      el("div", {
        className: "report-section-title",
        children: [
          el("div", { children: [el("span", { className: "report-eyebrow", text: "Evolução" }), el("h2", { text: "Performance dia a dia" })] }),
          el("span", { text: `${model.daily.length} dias com dados` }),
        ],
      }),
      el("div", { className: "report-table-scroll", children: [table] }),
    ],
  });
}

function campaignTable(model) {
  const table = el("table", { className: "report-table report-campaign-table" });
  const campaignHeader = ["Campanha", "Investimento", "Resultados", "CPL", "CTR", "Diagnostico"].map((label, index) => el("th", { className: index ? "number" : "", text: label }));
  table.append(el("thead", { children: [el("tr", { children: campaignHeader })] }));
  const campaignRows = model.campaigns.map((row) => {
    const diagnosis =
      row.results === 0 && row.spend > 0
        ? "Sem resultado"
        : row.cpl && model.current.cpl && row.cpl < model.current.cpl * 0.75
          ? "Boa eficiencia"
          : row.cpl && model.current.cpl && row.cpl > model.current.cpl * 1.25
            ? "CPL alto"
            : "Estavel";
    const cells = [
      el("td", { text: row.name, attrs: { title: row.name } }),
      el("td", { className: "number", text: formatCurrency(row.spend) }),
      el("td", { className: "number", text: formatNumber(row.results) }),
      el("td", { className: "number", text: row.results ? formatCurrency(row.cpl) : "—" }),
      el("td", { className: "number", text: formatPercent(row.ctr) }),
      el("td", { className: `report-diagnosis ${diagnosis === "Sem resultado" ? "danger" : diagnosis === "Boa eficiencia" ? "success" : diagnosis === "CPL alto" ? "warning" : ""}`, text: diagnosis }),
    ];
    return el("tr", { children: cells });
  });
  table.append(el("tbody", { children: campaignRows }));
  return el("section", {
    className: "report-section",
    children: [
      el("div", {
        className: "report-section-title",
        children: [
          el("div", { children: [el("span", { className: "report-eyebrow", text: "Campanhas" }), el("h2", { text: "Destaques de performance" })] }),
          el("span", { text: `Top ${model.campaigns.length}` }),
        ],
      }),
      el("div", { className: "report-table-scroll", children: [table] }),
    ],
  });
}

function buildReportHtml(model) {
  const metricRow = (label, value, change) => `<div class="metric"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b><small>${escapeHtml(change)}</small></div>`;
  const daily = model.daily.map((row) => `<tr><td>${escapeHtml(formatDate(row.date))}</td><td>${escapeHtml(formatCurrency(row.spend))}</td><td>${escapeHtml(formatNumber(row.results))}</td><td>${escapeHtml(row.results ? formatCurrency(row.cpl) : "—")}</td></tr>`).join("");
  const campaigns = model.campaigns.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(formatCurrency(row.spend))}</td><td>${escapeHtml(formatNumber(row.results))}</td><td>${escapeHtml(row.results ? formatCurrency(row.cpl) : "—")}</td><td>${escapeHtml(formatPercent(row.ctr))}</td></tr>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DDM Insights · Meta BI</title><style>:root{--blue:#2463d4;--blue-soft:#eef4ff;--orange:#e88922;--ink:#172033;--muted:#687286;--line:#e3e7ee;--paper:#fff;--canvas:#f6f8fc}*{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:13px/1.55 Arial,sans-serif}.app{max-width:1180px;margin:auto}.head{position:sticky;top:0;background:var(--paper);border-bottom:1px solid var(--line);padding:20px 30px;z-index:2}.brand{font-size:20px;font-weight:700}.meta{color:var(--muted);font-size:12px;margin-top:4px}nav{display:flex;gap:8px;overflow:auto;margin-top:16px}nav a{color:var(--muted);text-decoration:none;padding:6px 10px;border-radius:16px;white-space:nowrap}nav a:first-child{background:var(--blue);color:#fff}main{padding:28px 30px 64px}section{margin-bottom:30px}.eyebrow{color:var(--blue);font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}.title{font-size:28px;margin:5px 0}.sub{color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.metric,.block{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:16px}.metric span,.metric small{display:block;color:var(--muted);font-size:11px}.metric b{display:block;font-size:22px;margin:8px 0 2px}.metric:nth-child(2) b{color:var(--blue)}.metric:nth-child(3) b{color:var(--orange)}.reading{background:var(--blue-soft);border-left:3px solid var(--blue);padding:18px}.reading h2{margin:4px 0 8px}.reading p{max-width:760px}.table{width:100%;border-collapse:collapse;background:var(--paper);border:1px solid var(--line)}th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line)}th{font-size:10px;text-transform:uppercase;color:var(--muted)}td:nth-child(n+2),th:nth-child(n+2){text-align:right;font-variant-numeric:tabular-nums}tr:last-child td{border:0}.orange{color:var(--orange)}@media(max-width:700px){.app{width:100%}.head,main{padding-left:16px;padding-right:16px}.grid{grid-template-columns:repeat(2,1fr)}.title{font-size:23px}td,th{padding:8px 6px;font-size:11px}.table{min-width:620px}.scroll{overflow:auto}}@media(max-width:440px){.grid{grid-template-columns:1fr}}</style></head><body><div class="app"><header class="head"><div class="brand">Meta BI · DDM Insights</div><div class="meta">${escapeHtml(model.account)} · ${escapeHtml(model.period)}</div><nav><a href="#resumo">Resumo</a><a href="#evolucao">Evolução</a><a href="#campanhas">Campanhas</a><a href="#proximos">Próximos passos</a></nav></header><main><section id="resumo"><span class="eyebrow">Resumo executivo</span><h1 class="title">Leitura do período</h1><p class="sub">Uma visão analítica para entender o que aconteceu, o que mudou e onde investigar.</p><div class="grid">${metricRow("Investimento", formatCurrency(model.current.spend), `${deltaText(model.current, model.prior, "spend")} vs período anterior`)}${metricRow("Resultados", formatNumber(model.current.results), `${deltaText(model.current, model.prior, "results")} vs período anterior`)}${metricRow("CPL", model.current.results ? formatCurrency(model.current.cpl) : "—", `${deltaText(model.current, model.prior, "cpl")} vs período anterior`)}${metricRow("CTR", formatPercent(model.current.ctr), `${deltaText(model.current, model.prior, "ctr")} vs período anterior`)}</div><div class="reading"><h2>${model.current.results < model.prior.results ? "Performance em atenção" : "Performance do período"}</h2><p>Foram investidos <b>${escapeHtml(formatCurrency(model.current.spend))}</b> e gerados <b>${escapeHtml(formatNumber(model.current.results))}</b> resultados, com custo médio de <b>${escapeHtml(model.current.results ? formatCurrency(model.current.cpl) : "—")}</b>.</p><p>Maior contribuição: <b>${escapeHtml(model.campaigns[0]?.name || "Sem dados")}</b>.</p></div></section><section id="evolucao"><span class="eyebrow">Evolução</span><h2>Performance dia a dia</h2><div class="scroll"><table class="table"><thead><tr><th>Dia</th><th>Investimento</th><th>Resultados</th><th>CPL</th></tr></thead><tbody>${daily}</tbody></table></div></section><section id="campanhas"><span class="eyebrow">Campanhas</span><h2>Destaques de performance</h2><div class="scroll"><table class="table"><thead><tr><th>Campanha</th><th>Investimento</th><th>Resultados</th><th>CPL</th><th>CTR</th></tr></thead><tbody>${campaigns}</tbody></table></div></section><section id="proximos" class="block"><span class="eyebrow">Próximos passos</span><h2>Onde investigar</h2><p>Priorize campanhas com investimento e nenhum resultado, depois investigue campanhas com CPL acima da referência do período. Use os dados como apoio à decisão, não como recomendação automática de orçamento.</p></section></main></div></body></html>`;
}

export function ReportsPage({ state, data }) {
  const model = modelFor({ state, data });
  const download = () => {
    const blob = new Blob([buildReportHtml(model)], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `meta-bi-ddm-insights-${state.startDate || "periodo"}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return el("section", {
    className: "reports-page",
    children: [
      reportHeader(model, download),
      el("div", {
        className: "report-kpi-strip",
        children: [
          kpi("Investimento", formatCurrency(model.current.spend), deltaText(model.current, model.prior, "spend"), "blue"),
          kpi("Resultados", formatNumber(model.current.results), deltaText(model.current, model.prior, "results"), "blue"),
          kpi("CPL", model.current.results ? formatCurrency(model.current.cpl) : "—", deltaText(model.current, model.prior, "cpl"), "orange"),
          kpi("CTR", formatPercent(model.current.ctr), deltaText(model.current, model.prior, "ctr"), "orange"),
        ],
      }),
      reportReading(model),
      dailyTable(model),
      campaignTable(model),
    ],
  });
}
