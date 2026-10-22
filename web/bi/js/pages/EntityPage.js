import { el } from "../utils/dom.js";
import { aggregate } from "../domain/metrics.js";
import { groupEntityRows, groupLeadRows, normalizeEntityRows } from "../domain/entityMetrics.js";
import { evaluateAccount } from "../diagnostics/evaluateAccount.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { accountIsSelected } from "../app/state.js";
import { leadsForState } from "../domain/leadUtils.js";

const titles = {
  campaigns: "Campanhas",
  adsets: "Conjuntos de anúncios",
  ads: "Anúncios",
  creatives: "Criativos",
  audiences: "Públicos",
  conversions: "Conversões",
  alerts: "Alertas",
  reports: "Relatórios",
  settings: "Configurações",
};

const subtitles = {
  campaigns: "Distribuição de investimento e resultados por campanha.",
  adsets: "Compare conjuntos e encontre onde a verba está concentrada.",
  ads: "Veja quais anúncios estão entregando resultado no período.",
  creatives: "Biblioteca operacional dos anúncios e seus sinais de performance.",
  audiences: "Entenda de onde vêm os leads registrados.",
  conversions: "Acompanhe a distribuição dos leads por status.",
  alerts: "Sinais calculados a partir das métricas reais do período.",
  reports: "Uma leitura compacta para orientar a próxima investigação.",
  settings: "Informações da operação e da fonte de dados.",
};

export const scoped = (rows, state, dateKey = "date") => rows.filter((row) => {
  const account = accountIsSelected(row, state);
  const date = String(row[dateKey] || row.date_start || "");
  return account && (!state.startDate || date >= state.startDate) && (!state.endDate || date <= state.endDate);
});

const cpl = (row) => (row.results ? formatCurrency(row.spend / row.results) : "—");
const safe = (value, fallback = "—") => (value === null || value === undefined || value === "" ? fallback : String(value));

export function pageHeader(page, state, data = {}) {
  const period = state?.startDate && state?.endDate ? `${state.startDate} → ${state.endDate}` : "Período selecionado";
  return el("header", {
    className: "entity-page-heading",
    children: [
      el("div", {
        children: [
          el("span", { className: "entity-kicker", text: "Meta BI / Operação" }),
          el("h1", { text: titles[page] || "Meta BI" }),
          el("p", { text: subtitles[page] || "Visão operacional baseada nos dados reais." }),
        ],
      }),
      el("div", {
        className: "entity-context",
        children: [
          el("span", { className: "entity-context-label", text: "Janela analisada" }),
          el("strong", { text: period }),
          el("span", { className: "entity-context-source", text: data?.loadingCampaigns ? "Atualizando dados…" : "Dados reais" }),
        ],
      }),
    ],
  });
}

function statStrip(items) {
  const strip = el("div", { className: "entity-stat-strip", attrs: { role: "list", "aria-label": "Resumo da página" } });
  items.forEach((item) => {
    strip.append(
      el("div", {
        className: "entity-stat",
        attrs: { role: "listitem" },
        children: [
          el("span", { className: "entity-stat-label", text: item.label }),
          el("strong", { className: item.muted ? "is-muted" : "", text: safe(item.value) }),
          el("span", { className: "entity-stat-detail", text: item.detail || "" }),
        ],
      })
    );
  });
  return strip;
}

function emptyState(message = "Nenhum dado disponível para os filtros selecionados.") {
  return el("div", {
    className: "entity-empty",
    children: [
      el("span", { className: "entity-empty-mark", text: "—" }),
      el("strong", { text: "Sem dados no período" }),
      el("p", { text: message }),
    ],
  });
}

function table(title, columns, rows, note = "") {
  const panel = el("article", { className: "entity-panel entity-table-panel" });
  const heading = el("div", { className: "entity-panel-heading" });
  heading.append(
    el("div", { children: [el("span", { className: "entity-kicker", text: "Dados" }), el("h2", { text: title })] }),
    el("span", { className: "entity-count", text: `${rows.length} ${rows.length === 1 ? "registro" : "registros"}` })
  );
  if (!rows.length) {
    panel.append(heading, emptyState());
    return panel;
  }
  const head = el("tr");
  columns.forEach((column) => {
    head.append(
      el("th", {
        className: column.number ? "number" : "",
        text: column.label,
        attrs: column.title ? { title: column.title } : {},
      })
    );
  });
  const body = el("tbody");
  rows.forEach((row) => {
    const line = el("tr");
    columns.forEach((column) => {
      const value = column.value(row);
      const cell = el("td", { className: column.number ? "number" : "" });
      if (column.badge) {
        cell.append(el("span", { className: `entity-badge ${column.badge(row)}`, text: safe(value) }));
      } else {
        cell.textContent = safe(value);
      }
      if (column.titleValue) cell.title = safe(column.titleValue(row));
      line.append(cell);
    });
    body.append(line);
  });
  const htmlTable = el("table", { className: "entity-table" });
  htmlTable.append(el("thead", { children: [head] }), body);
  panel.append(heading, el("div", { className: "entity-table-scroll", children: [htmlTable] }));
  if (note) panel.append(el("p", { className: "entity-note", text: note }));
  return panel;
}

function performancePage(title, rows, key, kind) {
  const items = groupEntityRows(rows, key).map((row) => ({
    ...row,
    diagnostic: row.results === 0 && row.spend > 0 ? "Sem resultado" : row.cpl ? "Monitorar eficiência" : "Sem dados",
  }));
  const current = aggregate(rows);
  const noun = kind === "ads" ? "anúncios" : kind === "adsets" ? "conjuntos" : "campanhas";
  return el("div", {
    className: "entity-stack",
    children: [
      statStrip([
        { label: `Total de ${noun}`, value: formatNumber(items.length) },
        { label: "Investimento", value: formatCurrency(current.spend) },
        { label: "Resultados", value: formatNumber(current.results), detail: current.cpl ? `CPL ${formatCurrency(current.cpl)}` : "CPL —" },
      ]),
      table(
        title,
        [
          { label: "Nome", value: (row) => row.name, titleValue: (row) => row.name },
          { label: "Investimento", number: true, value: (row) => formatCurrency(row.spend) },
          { label: "Resultados", number: true, value: (row) => formatNumber(row.results) },
          { label: "CPL", number: true, value: cpl },
          { label: "CTR", number: true, value: (row) => formatPercent(row.ctr) },
          { label: "Frequência", number: true, value: (row) => (row.frequency ? row.frequency.toFixed(2).replace(".", ",") : "—") },
          { label: "Diagnóstico", value: (row) => row.diagnostic, badge: () => "neutral" },
        ],
        items,
        "Dados agregados dos exports reais. Valores ausentes permanecem como —."
      ),
    ],
  });
}

export function EntityPage({ page, state, data }) {
  const pageRoot = el("section", { className: "entity-page" });
  pageRoot.append(pageHeader(page, state, data));
  const campaigns = scoped(data.campaigns || [], state);
  const age = normalizeEntityRows(scoped(data.campaignAge || [], state, "date_start"));
  const leads = leadsForState(data.leads || [], state);

  if (page === "adsets") {
    pageRoot.append(performancePage("Desempenho dos conjuntos", age, "adset_name", "adsets"));
  } else if (page === "ads") {
    pageRoot.append(performancePage("Desempenho dos anúncios", age, "ad_name", "ads"));
  } else if (page === "audiences") {
    pageRoot.append(
      el("div", {
        className: "entity-stack",
        children: [
          statStrip([
            { label: "Leads no período", value: formatNumber(leads.length) },
            { label: "Cidades", value: formatNumber(new Set(leads.map((row) => row.cidade_atendimento).filter(Boolean)).size) },
            { label: "Fonte", value: "Leads enriquecidos", muted: true },
          ]),
          table(
            "Distribuição de públicos",
            [
              { label: "Cidade", value: (row) => row.name },
              { label: "Leads", number: true, value: (row) => formatNumber(row.leads) },
            ],
            groupLeadRows(leads, "cidade_atendimento"),
            "Esta visão usa somente leads enriquecidos; campanhas sem leads no recorte aparecem como sem dados aqui."
          ),
        ],
      })
    );
  } else if (page === "alerts") {
    const current = aggregate(campaigns);
    const evaluation = evaluateAccount(campaigns, {});
    pageRoot.append(
      el("div", {
        className: "entity-stack",
        children: [
          statStrip([
            { label: "Sinais ativos", value: formatNumber(evaluation.alerts.length) },
            { label: "Investimento analisado", value: formatCurrency(current.spend) },
            { label: "Resultados", value: formatNumber(current.results) },
          ]),
          table(
            "Diagnósticos do período",
            [
              { label: "Severidade", value: (row) => row.severity.toUpperCase(), badge: (row) => (row.severity === "critical" ? "danger" : row.severity === "warning" ? "warning" : "positive") },
              { label: "Sinal", value: (row) => row.title },
              { label: "Quantidade", number: true, value: (row) => (typeof row.count === "number" ? String(row.count) : "—") },
              { label: "Descrição", value: (row) => row.description },
            ],
            evaluation.alerts,
            "Diagnósticos determinísticos derivados das métricas reais."
          ),
        ],
      })
    );
  } else if (page === "settings") {
    pageRoot.append(
      el("article", {
        className: "entity-panel settings-panel",
        children: [
          el("span", { className: "entity-kicker", text: "Sistema" }),
          el("h2", { text: "Configurações" }),
          el("p", { text: "A autenticação, os exports e as integrações continuam sob responsabilidade da infraestrutura atual." }),
          el("div", {
            className: "settings-list",
            children: [
              el("div", { children: [el("span", { text: "Fonte de dados" }), el("strong", { text: "Exports Gold locais" })] }),
              el("div", { children: [el("span", { text: "Atualização" }), el("strong", { text: data.pipelineStatus?.status || "Não disponível" })] }),
              el("div", { children: [el("span", { text: "Escopo" }), el("strong", { text: "Meta BI operacional" })] }),
            ],
          }),
        ],
      })
    );
  }

  return pageRoot;
}
