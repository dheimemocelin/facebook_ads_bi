/* Monthly extension of Reports. Inherits Meta BI's operational palette and controls.
 * Month + account selection leads to a complete contact sheet, not a top-N ranking.
 * Unique delivered ad IDs are counted; visual assets are not inferred from names.
 */
(function (root) {
  "use strict";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
  const id = (value) => String(value ?? "").replace(/^act_/, "").trim();
  const day = (value) => String(value || "").slice(0, 10);
  const dateLabel = (value) => value.split("-").reverse().join("/");
  const monthLabel = (value) => new Date(`${value}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const safeImage = (value, base) => {
    if (!value) return "";
    try {
      const url = new URL(String(value), base);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };

  function aggregate(rows, month, accountId = "", accounts = new Map()) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { groups: [], count: 0, omitted: 0, first: "", last: "" };
    const groups = new Map();
    const names = new Map([...accounts].map(([key, value]) => [id(key), value.account_name || key]));
    let omitted = 0;
    let first = "", last = "";
    for (const row of rows) {
      const account = id(row.ad_account_id);
      const date = day(row.date_start);
      if (accountId && account !== id(accountId)) continue;
      if (date.slice(0, 7) !== month || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      first = !first || date < first ? date : first;
      last = date > last ? date : last;
      if (!(Number(row.impressions) > 0)) continue;
      const adId = String(row.ad_id || row.adid || "").trim();
      if (!adId || !account) { omitted++; continue; }
      if (!groups.has(account)) groups.set(account, { id: account, name: names.get(account) || row.account_name || account, ads: new Map() });
      const group = groups.get(account);
      if (!group.ads.has(adId)) group.ads.set(adId, { id: adId, name: "", campaign: "", first: date, last: date, dates: new Set(), images: new Set() });
      const ad = group.ads.get(adId);
      // Most recent observed name; never merge different IDs with identical names/images.
      if (date >= ad.last) {
        ad.name = row.ad_name || ad.name || adId;
        ad.campaign = row.campaign_name || ad.campaign;
      }
      ad.first = date < ad.first ? date : ad.first;
      ad.last = date > ad.last ? date : ad.last;
      ad.dates.add(date);
      for (const url of [row.image_url, row.thumbnail_url, row.ad_image_url, row.image_url_meta]) {
        if (url) ad.images.add(String(url));
      }
    }
    const result = [...groups.values()].map((group) => ({ ...group,
      ads: [...group.ads.values()].map((ad) => ({ ...ad, days: ad.dates.size, images: [...ad.images] }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id)),
    })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
    return { groups: result, count: result.reduce((sum, group) => sum + group.ads.length, 0), omitted, first, last };
  }

  function sheet(model, month) {
    const missing = model.groups.reduce((sum, group) => sum + group.ads.filter((ad) => !ad.images.length).length, 0);
    return `<div class="mc-summary"><strong>${model.count} anúncios veiculados</strong><span>${model.groups.length} empresas / contas</span><span>${esc(monthLabel(month))}</span></div>
      <p class="mc-note">Contagem por ID de anúncio com impressões no mês, inclusive anúncios hoje desativados. A mesma peça em anúncios diferentes conta mais de uma vez.</p>
      <p class="mc-note">${model.first ? `Registros disponíveis neste recorte: ${dateLabel(model.first)} a ${dateLabel(model.last)}. Isso não garante cobertura completa do mês.` : "Nenhum registro disponível neste mês. Carregue o histórico ou escolha outro mês."}</p>
      ${missing ? `<p class="mc-note">${missing} anúncios sem miniatura na base. Eles continuam incluídos na contagem.</p>` : ""}
      ${model.omitted ? `<p class="mc-note">${model.omitted} registros com impressões foram excluídos por falta de ID de anúncio ou conta. O total pode estar incompleto.</p>` : ""}
      ${model.groups.map((group, gi) => `<section class="mc-company"><div class="mc-company-head"><div><h3>${esc(group.name)}</h3><small>Conta ${esc(group.id)}</small></div><strong>${group.ads.length} anúncios</strong></div>
      <div class="mc-grid">${group.ads.map((ad, ai) => `<article class="mc-ad"><div class="mc-media"><span>Sem miniatura</span><img data-mc-image="${gi}:${ai}" alt="Miniatura de ${esc(ad.name)}" loading="lazy" hidden></div><div class="mc-ad-copy"><h4>${esc(ad.name)}</h4><p>${esc(ad.campaign)}</p><small>ID ${esc(ad.id)}<br>${ad.days} dias com veiculação · ${dateLabel(ad.first)} a ${dateLabel(ad.last)}</small></div></article>`).join("")}</div></section>`).join("") || '<p class="mc-empty">Nenhum anúncio com impressões encontrado neste recorte.</p>'}`;
  }

  function loadImages(container, model, base, eager = false) {
    return Promise.all([...container.querySelectorAll("[data-mc-image]")].map((img) => new Promise((resolve) => {
      const [gi, ai] = img.dataset.mcImage.split(":").map(Number);
      const urls = model.groups[gi].ads[ai].images.map((url) => safeImage(url, base)).filter(Boolean);
      // Hidden placeholders cannot use lazy loading: visibility depends on onload.
      img.loading = "eager";
      let timer;
      const finish = () => { clearTimeout(timer); resolve(); };
      const next = () => {
        if (!urls.length) { img.hidden = true; finish(); return; }
        img.src = urls.shift();
      };
      img.onload = () => { img.hidden = false; img.previousElementSibling.hidden = true; finish(); };
      img.onerror = next;
      if (eager) {
        img.loading = "eager";
        timer = setTimeout(() => { img.onload = img.onerror = null; img.removeAttribute("src"); img.hidden = true; finish(); }, 10000);
      }
      next();
    })));
  }

  function mount(container, { rows, accounts }) {
    if (!container) return;
    const months = [...new Set(rows.map((row) => day(row.date_start).slice(0, 7)).filter((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value)))].sort().reverse();
    const now = new Date();
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const preferred = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, "0")}`;
    const names = new Map([...accounts].map(([key, value]) => [id(key), value.account_name || key]));
    const accountIds = [...new Set(rows.map((row) => id(row.ad_account_id)).filter(Boolean))].sort((a, b) => (names.get(a) || a).localeCompare(names.get(b) || b, "pt-BR"));
    container.innerHTML = `<div class="mc-heading"><div><h2>Prestação mensal de criativos</h2><p>Todos os anúncios que rodaram, com miniaturas e quantidade por empresa.</p></div><button type="button" class="btn-sm primary" data-mc-print>Imprimir / salvar PDF</button></div>
      <div class="mc-controls"><label>Mês de referência<select data-mc-month>${months.map((month) => `<option value="${month}">${esc(monthLabel(month))}</option>`).join("")}</select></label><label>Empresa / conta<select data-mc-account><option value="">Todas as empresas / contas</option>${accountIds.map((key) => `<option value="${esc(key)}">${esc(names.get(key) || key)} · ${esc(key)}</option>`).join("")}</select></label></div>
      <p class="mc-note">Este relatório usa os filtros de mês e empresa acima, independentemente dos filtros gerais do BI.</p><p class="mc-note" data-mc-status role="status"></p><div data-mc-sheet></div>`;
    const monthInput = container.querySelector("[data-mc-month]");
    const accountInput = container.querySelector("[data-mc-account]");
    const printButton = container.querySelector("[data-mc-print]");
    const status = container.querySelector("[data-mc-status]");
    const target = container.querySelector("[data-mc-sheet]");
    monthInput.value = months.includes(preferred) ? preferred : months[0] || "";
    let model;
    function render() {
      status.textContent = "";
      monthInput.disabled = !months.length;
      if (!monthInput.value) { target.innerHTML = '<p class="mc-empty">Sem histórico carregado para gerar a prestação mensal.</p>'; printButton.disabled = true; return; }
      model = aggregate(rows, monthInput.value, accountInput.value, accounts);
      target.innerHTML = sheet(model, monthInput.value);
      printButton.disabled = !model.count;
      loadImages(target, model, document.baseURI);
    }
    monthInput.addEventListener("change", render);
    accountInput.addEventListener("change", render);
    printButton.addEventListener("click", async () => {
      const popup = window.open("", "_blank");
      if (!popup) { status.textContent = "O navegador bloqueou a janela. Permita pop-ups para este BI e tente novamente."; return; }
      const snapshot = model;
      const month = monthInput.value;
      popup.opener = null;
      popup.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prestação mensal · ${esc(month)}</title><link rel="stylesheet" href="${esc(new URL("monthly-creatives.css", document.baseURI).href)}"></head><body class="mc-print"><main><div class="mc-print-toolbar"><button disabled type="button">Preparando imagens…</button><p role="status">Aguarde o carregamento das miniaturas.</p></div><h1>Prestação mensal de criativos</h1>${sheet(snapshot, month)}<p class="mc-note">Gerado em ${esc(new Date().toLocaleString("pt-BR"))}. Miniaturas representam a imagem/capa disponível na base, não um histórico de todas as edições do anúncio.</p></main></body></html>`);
      popup.document.close();
      const button = popup.document.querySelector("button");
      const stylesheet = popup.document.querySelector("link");
      const styled = new Promise((resolve) => { if (stylesheet.sheet) resolve(); else { stylesheet.onload = stylesheet.onerror = resolve; setTimeout(resolve, 5000); } });
      await Promise.all([loadImages(popup.document, snapshot, document.baseURI, true), styled]);
      if (popup.closed) return;
      const missing = [...popup.document.images].filter((img) => img.hidden).length;
      popup.document.querySelector('[role="status"]').textContent = missing ? `${missing} miniaturas indisponíveis. Todos os anúncios seguem na contagem.` : "Relatório pronto para salvar como PDF na janela de impressão.";
      button.textContent = "Imprimir / salvar PDF";
      button.disabled = false;
      button.addEventListener("click", () => popup.print());
    });
    render();
  }
  root.MonthlyCreatives = { aggregate, sheet, mount, safeImage };
  if (typeof module !== "undefined") module.exports = root.MonthlyCreatives;
})(typeof window !== "undefined" ? window : globalThis);
