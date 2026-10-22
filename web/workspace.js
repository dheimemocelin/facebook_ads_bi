/* Data-in, markup-out: no invented CRM stages or business benchmarks. */
(function (root) {
  "use strict";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const int = (value) => new Intl.NumberFormat("pt-BR", {maximumFractionDigits: 0}).format(value || 0);
  const money = (value) => new Intl.NumberFormat("pt-BR", {style:"currency",currency:"BRL"}).format(value || 0);
  const rate = (value, base) => base > 0 ? `${(value / base * 100).toLocaleString("pt-BR", {maximumFractionDigits:2})}%` : "Sem base";
  function companyMarkup(companies, metric) {
    const field = metric === "gastos" ? "gastos" : "resultados";
    const ordered = [...companies].sort((a,b) => b[field] - a[field] || a.name.localeCompare(b.name, "pt-BR"));
    const max = Math.max(0, ...ordered.map((row) => row[field]));
    return ordered.map((row) => `<article class="workspace-company"><div class="workspace-company-heading"><div><h3>${esc(row.name)}</h3><small>Conta ${esc(row.id)}</small></div><strong>${field === "gastos" ? money(row.gastos) : `${int(row.resultados)} resultados`}</strong></div><div class="workspace-company-bar" aria-hidden="true"><i style="width:${max > 0 ? Math.max(0, row[field] / max * 100) : 0}%"></i></div><div class="workspace-company-meta"><span>Investimento <b>${money(row.gastos)}</b></span><span>Resultados <b>${int(row.resultados)}</b></span><span>Custo / resultado <b>${row.resultados > 0 ? money(row.gastos / row.resultados) : "Sem resultado"}</b></span></div></article>`).join("") || '<p class="workspace-caption">Nenhuma empresa com dados para os filtros selecionados.</p>';
  }
  function funnelMarkup(t) {
    const results = t.leads + t.conversas;
    const stages = [
      ["Impressões", t.impressions, "Exibições dos anúncios"],
      ["Cliques", t.clicks, `${rate(t.clicks, t.impressions)} em relação às impressões`],
      ["Resultados", results, `${rate(results, t.clicks)} em relação aos cliques`],
    ];
    if (!t.impressions && !t.clicks && !results) return '<p class="workspace-caption">Sem volumes de mídia no período selecionado.</p>';
    return stages.map(([label,value,note]) => `<div class="workspace-funnel-stage"><div><h3>${label}</h3><p>${esc(note)}</p></div><strong>${int(value)}</strong></div>`).join("") + `<div class="workspace-funnel-split"><div><strong>${int(t.leads)}</strong><span>Leads de formulário</span></div><div><strong>${int(t.conversas)}</strong><span>Conversas iniciadas</span></div></div>`;
  }
  let latest = null;
  function update({companies, totals, daily}) {
    latest = {companies, totals, daily};
    const metric = document.getElementById("workspaceCompanyMetric")?.value;
    document.getElementById("workspaceCompanyBars").innerHTML = companyMarkup(companies, metric);
    document.getElementById("workspaceFunnelStages").innerHTML = funnelMarkup(totals);
    document.getElementById("workspaceSecondaryMetrics").innerHTML = `<div><strong>${int(totals.clicks)}</strong><span>Cliques</span></div><div><strong>${rate(totals.clicks, totals.impressions)}</strong><span>CTR</span></div>`;
    document.getElementById("workspaceDailyValues").innerHTML = `<div class="table-wrap"><table class="perf-table"><thead><tr><th>Dia</th><th>Investimento</th><th>Leads</th><th>Conversas</th></tr></thead><tbody>${daily.map((row)=>`<tr><td>${esc(row.date)}</td><td>${money(row.spend)}</td><td>${int(row.leads)}</td><td>${int(row.convs)}</td></tr>`).join("") || '<tr><td colspan="4">Sem dados.</td></tr>'}</tbody></table></div>`;
  }
  function init(onLayoutChange) {
    document.querySelectorAll("[data-workspace-view]").forEach((button) => {
      button.addEventListener("click", () => {
        document.querySelectorAll("[data-workspace-view]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
        document.querySelectorAll("[data-workspace-panel]").forEach((panel) => { panel.hidden = panel.dataset.workspacePanel !== button.dataset.workspaceView; });
        onLayoutChange();
      });
    });
    document.getElementById("workspaceCompanyMetric")?.addEventListener("change", () => { if (latest) update(latest); });
  }
  root.MediaWorkspace = {init, update, companyMarkup, funnelMarkup};
  if (typeof module !== "undefined") module.exports = root.MediaWorkspace;
})(typeof window !== "undefined" ? window : globalThis);
