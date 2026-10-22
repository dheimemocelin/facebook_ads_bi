(function (root) {
  "use strict";

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const n = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const money = (value) => n(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const int = (value) => n(value).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  const pct = (value) => `${(n(value) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  const em = (code) => `&#x${code};`;
  const list = (items) => items?.length
    ? `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
    : '<p class="muted">Sem pontos adicionais para este recorte.</p>';

  function change(value, lowerIsBetter = false, neutral = false) {
    if (value == null || !Number.isFinite(value)) return '<small class="delta muted">Sem base comparativa</small>';
    if (Math.abs(value) < 0.0005) return '<small class="delta muted">Sem varia&ccedil;&atilde;o</small>';
    const good = neutral ? false : lowerIsBetter ? value < 0 : value > 0;
    const arrow = value > 0 ? "&#9650;" : "&#9660;";
    return `<small class="delta ${neutral ? "muted" : good ? "gain" : "risk"}">${arrow} ${pct(Math.abs(value))} vs. per&iacute;odo anterior</small>`;
  }

  function chart(days, key, label, currency = false) {
    if (!days?.length) return `<div class="chart-empty">Sem dados di&aacute;rios neste per&iacute;odo.</div>`;
    const rawMax = Math.max(1, ...days.map((day) => n(day[key])));
    const magnitude = 10 ** Math.floor(Math.log10(rawMax));
    const max = Math.ceil(rawMax / magnitude) * magnitude;
    const step = 590 / days.length;
    const format = currency ? money : int;
    const shortDate = (value) => String(value).slice(5).split("-").reverse().join("/");
    const point = (day, index) => [100 + (index + 0.5) * step, 250 - n(day[key]) / max * 215];
    const ticks = [...new Set([0, Math.floor((days.length - 1) / 2), days.length - 1])];
    const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) =>
      `<path d="M100 ${250 - fraction * 215}H690" stroke="currentColor" opacity=".14"/><text x="87" y="${254 - fraction * 215}" text-anchor="end">${currency ? "R$ " : ""}${(max * fraction).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</text>`).join("");
    const marks = currency
      ? days.map((day, index) => `<rect x="${100 + (index + 0.2) * step}" y="${point(day, index)[1]}" width="${step * 0.6}" height="${n(day[key]) / max * 215}" rx="4" fill="#168c8c"><title>${esc(shortDate(day.date))}: ${format(day[key])}</title></rect>`).join("")
      : `<polyline points="${days.map((day, index) => point(day, index).join(",")).join(" ")}" fill="none" stroke="#168c8c" stroke-width="3" stroke-linejoin="round"/>${days.map((day, index) => `<circle cx="${point(day, index)[0]}" cy="${point(day, index)[1]}" r="${days.length > 35 ? 2 : 4}" fill="#168c8c"><title>${esc(shortDate(day.date))}: ${format(day[key])}</title></circle>`).join("")}`;
    return `<figure class="chart-figure"><figcaption><span>${esc(label)}</span><strong>${format(days.reduce((sum, day) => sum + n(day[key]), 0))}<small>no per&iacute;odo</small></strong></figcaption><div class="chart-canvas"><svg viewBox="0 0 720 295" role="img" aria-label="${esc(label)}. Eixo vertical de zero a ${format(max)}.">${grid}${marks}${ticks.map((index) => `<text x="${point(days[index], index)[0]}" y="280" text-anchor="middle">${esc(shortDate(days[index].date))}</text>`).join("")}</svg></div></figure>`;
  }

  function metric(label, value, variation, accent = "teal") {
    return `<article class="sem accent-${accent}"><div class="rot">${label}</div><strong class="val">${value}</strong>${variation || ""}</article>`;
  }

  function rowsTable(items, kind) {
    if (!items?.length) return '<div class="empty-note">Sem dados para exibir neste per&iacute;odo.</div>';
    const account = kind === "account";
    return `<div class="table-scroll"><table class="dt"><thead><tr><th>${account ? "Conta" : "Campanha"}</th><th class="n">Investimento</th><th class="n">Resultados</th><th class="n">Custo / resultado</th><th>Leitura</th></tr></thead><tbody>${items.map((item) => {
      const results = n(item.resultados ?? item.results);
      const spend = n(item.gastos ?? item.spend);
      return `<tr><td>${esc(item.name ?? item.campaign_name ?? "Conta sem nome")}</td><td class="n">${money(spend)}</td><td class="n">${int(results)}</td><td class="n">${results ? money(spend / results) : "&mdash;"}</td><td>${results ? "Com resultados" : "Sem resultados"}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }

  function reportRuntime() {
    const root = document.documentElement;
    const buttons = [...document.querySelectorAll("[data-view]")];
    const viewport = document.querySelector('meta[name="viewport"]');
    const widthMobile = 700;
    function applyMode(mode) {
      const narrow = window.innerWidth <= widthMobile;
      const mobile = mode === "mobile" || (mode === "auto" && narrow);
      root.classList.toggle("modo-mobile", mobile);
      root.classList.toggle("modo-desktop", mode === "desktop");
      root.classList.toggle("tela-larga", mobile && !narrow);
      if (viewport) viewport.content = mode === "desktop" && narrow
        ? "width=1100"
        : "width=device-width, initial-scale=1.0";
      buttons.forEach((button) => button.classList.toggle("on", button.dataset.view === mode));
      try { localStorage.setItem("meta-bi-report-view", mode); } catch (_) { /* storage may be unavailable */ }
    }
    let saved = "auto";
    try { saved = localStorage.getItem("meta-bi-report-view") || "auto"; } catch (_) { /* storage may be unavailable */ }
    applyMode(saved);
    buttons.forEach((button) => { button.onclick = () => applyMode(button.dataset.view); });
    window.addEventListener("resize", () => applyMode(saved = (() => {
      const active = buttons.find((button) => button.classList.contains("on"));
      return active?.dataset.view || "auto";
    })()));

    const links = [...document.querySelectorAll(".nav a")];
    const sections = [...document.querySelectorAll("main > section[id]")];
    const markActive = () => {
      const current = sections.filter((section) => section.getBoundingClientRect().top <= 155).at(-1) || sections[0];
      links.forEach((link) => link.classList.toggle("on", link.hash === `#${current?.id}`));
    };
    document.addEventListener("scroll", markActive, { passive: true });
    window.addEventListener("hashchange", markActive);
    markActive();

    document.getElementById("download").onclick = () => {
      const blob = new Blob([`<!doctype html>\n${document.documentElement.outerHTML}`], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "meta-bi-relatorio-executivo.html";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    document.getElementById("print").onclick = () => window.print();
  }

  function build(data) {
    const d = data || {};
    const totals = d.totals || {};
    const narrative = d.narrative || {};
    const delta = d.currentDelta || {};
    const accounts = d.accounts || [];
    const campaigns = d.campaigns || [];
    const ads = (d.ads || []).map((ad) => {
      const safe = /^data:image\/(png|jpeg|webp|gif);base64,/i.test(ad.image || "");
      return `<article class="creative">${safe ? `<img src="${esc(ad.image)}" alt="${esc(ad.ad_name)}">` : `<div class="missing">${em("1F5BC")}<small>Imagem indispon&iacute;vel</small></div>`}<div><h3>${esc(ad.ad_name || "An&uacute;ncio sem nome")}</h3><p class="muted">${esc(ad.campaign_name || "Campanha n&atilde;o identificada")}</p><p><strong>${int(ad.resultados)} resultados</strong> &middot; ${money(ad.gastos)}</p><small>${int(ad.impressions)} impress&otilde;es &middot; Custo / resultado ${ad.resultados ? money(ad.gastos / ad.resultados) : "&mdash;"}</small></div></article>`;
    }).join("");
    const attention = narrative.attention?.length ? narrative.attention : ["Nenhum alerta calculado para o recorte atual."];
    const intro = narrative.intro || "Resumo dos indicadores dispon&iacute;veis no per&iacute;odo selecionado.";
    const heroTitle = narrative.headline || "Leitura executiva da opera&ccedil;&atilde;o de m&iacute;dia";
    const dailyRows = d.daily || [];
    const dateLabel = esc(d.periodLabel || "Per&iacute;odo n&atilde;o informado");
    const accountLabel = esc(d.accountLabel || "Todas as contas");
    const sections = [
      ["resumo", em("2728") + " Resumo"], ["periodo", em("1F4C8") + " Per&iacute;odo"],
      ["desempenho", em("1F4C8") + " Evolu&ccedil;&atilde;o"], ["contas", em("1F3E2") + " Contas"],
      ["campanhas", em("1F3AF") + " Campanhas"], ["funil", em("1F9ED") + " Funil"],
      ["criativos", em("1F5BC") + " Criativos"], ["gestao", em("1F4A1") + " Gest&atilde;o"],
    ];
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><meta name="color-scheme" content="light"><title>Relat&oacute;rio executivo Meta BI &middot; ${accountLabel}</title><style>
      :root{--brand:#137f80;--brand-dark:#075b61;--brand-light:#e8f5f3;--brand-soft:#f2f9f8;--ink:#1b2428;--ink-2:#3c484e;--muted:#707d83;--paper:#fff;--paper-2:#f7f9fa;--line:#e5eaec;--line-2:#f0f3f4;--gain:#19865b;--gain-bg:#e9f6ef;--amber:#b7791f;--amber-bg:#fff5df;--risk:#c64946;--risk-bg:#fff0ee;--purple:#7353b8;--shadow:0 1px 2px rgba(18,40,45,.04),0 3px 12px rgba(18,40,45,.055)}
      *{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:116px}body{margin:0;background:var(--paper-2);color:var(--ink);font:14px/1.55 Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums}::selection{background:#b9e5df;color:var(--ink)}button,a{font:inherit}button:focus-visible,a:focus-visible,[tabindex]:focus-visible{outline:2px solid var(--brand);outline-offset:3px}.skip-link{position:absolute;left:-999px;top:8px;background:var(--paper);padding:8px 12px;z-index:200}.skip-link:focus{left:8px}.app{max-width:1180px;margin:0 auto}.head{position:sticky;top:0;z-index:100;background:rgba(255,255,255,.97);border-bottom:1px solid var(--line);box-shadow:var(--shadow)}.head-top{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:15px 30px 12px}.head-id{display:flex;align-items:center;gap:12px;min-width:0}.brand-mark{display:grid;place-items:center;width:36px;height:36px;flex:0 0 36px;border-radius:10px;background:var(--brand-light);color:var(--brand);font-size:18px}.head-id .name{font-size:17px;font-weight:750;white-space:nowrap}.head-id .badge{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:20px;background:var(--brand-light);color:var(--brand-dark);font-size:10px;font-weight:750;white-space:nowrap}.head-meta{text-align:right;color:var(--muted);font-size:11px;line-height:1.55}.head-meta b{color:var(--ink-2)}.view-modes{display:flex;gap:3px;margin-top:4px}.view-modes button{border:1px solid var(--line);border-radius:20px;background:var(--paper-2);color:var(--ink-2);padding:4px 10px;font-size:10px;font-weight:700;cursor:pointer}.view-modes button.on{border-color:var(--brand);background:var(--brand);color:#fff}.nav{display:flex;gap:4px;overflow-x:auto;padding:0 25px 11px;scrollbar-width:thin}.nav::-webkit-scrollbar{height:4px}.nav::-webkit-scrollbar-thumb{background:#8bc9c3;border-radius:4px}.nav a{flex:0 0 auto;padding:7px 12px;border:1px solid transparent;border-radius:20px;color:var(--muted);font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap}.nav a:hover{background:var(--paper-2);color:var(--ink-2)}.nav a.on{background:var(--brand);color:#fff}main{padding:24px 30px 64px}section{scroll-margin-top:116px;margin:0 0 34px}.p-head{display:flex;align-items:center;gap:11px;margin-bottom:5px}.p-ic{display:grid;place-items:center;width:34px;height:34px;flex:0 0 34px;border-radius:10px;background:var(--brand-light);color:var(--brand);font-size:17px}.p-head h2{font-size:21px;line-height:1.25;letter-spacing:-.02em}.p-sub{max-width:820px;margin:0 0 16px 45px;color:var(--muted);font-size:12px}.grid{display:grid;gap:13px;margin-bottom:14px}.g2{grid-template-columns:repeat(2,minmax(0,1fr))}.g3{grid-template-columns:repeat(3,minmax(0,1fr))}.g4{grid-template-columns:repeat(4,minmax(0,1fr))}.grid>*{min-width:0}.sem{min-width:0;padding:15px 16px;border:1px solid var(--line);border-radius:12px;background:var(--paper);box-shadow:var(--shadow)}.sem .rot{color:var(--muted);font-size:10px;font-weight:750;letter-spacing:.04em;text-transform:uppercase}.sem .val{display:block;margin:7px 0 4px;font-size:24px;line-height:1.2;letter-spacing:-.025em}.sem .delta{display:block;font-size:10px;font-weight:700}.gain{color:var(--gain)!important}.risk{color:var(--risk)!important}.muted,.sem .muted{color:var(--muted)}.card{min-width:0;margin-bottom:13px;padding:17px 18px 14px;border:1px solid var(--line);border-radius:13px;background:var(--paper);box-shadow:var(--shadow)}.card-t{display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:13px;font-weight:750}.card-t .dot{width:9px;height:9px;border-radius:3px;background:var(--brand)}.card-d{margin-bottom:12px;color:var(--muted);font-size:11px}.obs{margin:12px 0;padding:15px 17px;border:1px solid var(--line);border-radius:12px;background:var(--paper);box-shadow:var(--shadow)}.obs.brand{background:var(--brand-soft);border-color:#d0e9e5}.obs.warn{background:var(--amber-bg);border-color:#f1dfb8}.obs-t{display:flex;align-items:center;gap:8px;margin-bottom:8px;color:var(--brand-dark);font-size:12px;font-weight:750}.obs.warn .obs-t{color:var(--amber)}.obs p{margin:5px 0;color:var(--ink-2);font-size:12px}.hero{position:relative;overflow:hidden;margin-bottom:16px;padding:27px 30px;border-radius:15px;background:linear-gradient(130deg,#104f59,#147f80 70%,#35a89a);color:#fff}.hero:after{position:absolute;right:-90px;bottom:-160px;width:380px;height:380px;border:1px solid rgba(255,255,255,.12);border-radius:50%;content:""}.hero .eye{position:relative;z-index:1;margin-bottom:8px;color:#b8eee0;font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.hero h1{position:relative;z-index:1;max-width:28ch;margin:0 0 8px;font-size:clamp(23px,2.4vw,31px);line-height:1.18;letter-spacing:-.025em}.hero h1 .lt{color:rgba(255,255,255,.72);font-weight:500}.hero p{position:relative;z-index:1;max-width:680px;margin:0;color:rgba(255,255,255,.82);font-size:12px;line-height:1.65}.hero .tags{position:relative;z-index:1;display:flex;flex-wrap:wrap;gap:8px;margin-top:15px}.hero .tags span{padding:5px 10px;border:1px solid rgba(255,255,255,.22);border-radius:20px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.8);font-size:10px}.hero .tags b{color:#fff}.chart-card{height:100%;min-width:0;padding:16px;border:1px solid var(--line);border-radius:13px;background:var(--paper);box-shadow:var(--shadow)}.chart-figure{margin:0}.chart-figure figcaption{display:flex;justify-content:space-between;align-items:center;gap:10px;color:var(--muted);font-size:11px}.chart-figure figcaption strong{color:var(--ink);font-size:19px;text-align:right}.chart-figure figcaption small{display:block;color:var(--muted);font-size:9px;font-weight:500}.chart-canvas{width:100%;margin-top:15px}.chart-canvas svg{display:block;width:100%;height:auto;max-height:285px;overflow:visible;color:#98a5a8}.chart-canvas text{fill:currentColor;font-size:11px}.chart-empty,.empty-note{padding:18px 12px;color:var(--muted);font-size:12px}.table-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line-2);border-radius:9px}.dt{width:100%;border-collapse:collapse;font-size:11px}.dt th{padding:9px 10px;border-bottom:2px solid var(--line);color:var(--muted);font-size:9px;letter-spacing:.05em;text-align:left;text-transform:uppercase}.dt td{padding:9px 10px;border-bottom:1px solid var(--line-2);color:var(--ink-2);vertical-align:top}.dt tr:last-child td{border-bottom:0}.dt th.n,.dt td.n{text-align:right;font-variant-numeric:tabular-nums}.dt td:first-child{min-width:155px;overflow-wrap:anywhere}.dt td:not(:first-child){white-space:nowrap}.funnel{display:grid;justify-items:center;gap:25px;max-width:660px;margin:25px auto 14px}.stage{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:16px 19px;border:1px solid #b8dfd8;border-radius:11px;background:#e8f5f3}.stage:nth-child(2){width:82%;background:#d9efeb}.stage:nth-child(3){width:64%;background:#c8e8e2}.stage:not(:last-child):after{position:absolute;top:100%;left:50%;height:24px;border-left:1px dashed #71aaa1;content:""}.stage span{font-size:12px;font-weight:700}.stage small{display:block;color:var(--muted);font-size:10px;font-weight:500}.stage strong{color:var(--brand-dark);font-size:23px}.note{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);color:var(--muted);font-size:10px}.creative{display:grid;grid-template-columns:118px minmax(0,1fr);gap:15px;padding:15px 0;border-bottom:1px solid var(--line-2)}.creative:last-child{border-bottom:0}.creative img,.creative .missing{display:grid;width:118px;height:118px;place-items:center;object-fit:contain;border-radius:10px;background:var(--paper-2)}.creative .missing{color:var(--brand);font-size:24px}.creative .missing small{color:var(--muted);font-size:9px}.creative h3{margin:2px 0 6px;font-size:13px;overflow-wrap:anywhere}.creative p{margin:4px 0;color:var(--ink-2);font-size:11px}.creative small{color:var(--muted);font-size:10px}.priority{display:grid;grid-template-columns:34px minmax(0,1fr);gap:11px;margin:9px 0;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--paper);box-shadow:var(--shadow)}.priority .rank{font-size:23px;font-weight:800;color:var(--brand)}.priority h3{margin:2px 0 5px;font-size:13px}.priority p{margin:0;color:var(--ink-2);font-size:11px;line-height:1.6}.attention-list li{padding:11px 0;border-bottom:1px solid rgba(183,121,31,.16);color:var(--ink-2);font-size:11px}.attention-list li:last-child{border:0}.footer{display:flex;justify-content:space-between;gap:12px;padding:12px 30px;border-top:1px solid var(--line);color:var(--muted);font-size:10px}.footer b{color:var(--ink-2)}
      @media(max-width:900px){.g2,.g3,.g4{grid-template-columns:1fr}.head-top{padding-inline:20px}main{padding-inline:20px}.attention-grid{grid-template-columns:1fr!important}}
      @media(max-width:700px){.head-top{align-items:flex-start;padding:11px 13px 8px}.head-id{gap:8px}.brand-mark{width:30px;height:30px;flex-basis:30px}.head-id .name{font-size:13px}.head-id .badge{font-size:8px;padding:3px 7px}.head-meta{font-size:9px}.view-modes{justify-content:flex-end}.view-modes button{padding:4px 8px;font-size:9px}.nav{gap:2px;padding:0 8px 8px}.nav a{padding:6px 9px;font-size:10px}main{padding:15px 12px 42px}section{margin-bottom:25px}.p-head h2{font-size:18px}.p-sub{margin-left:0;font-size:11px}.hero{padding:20px 18px}.hero h1{font-size:23px}.sem{padding:12px}.sem .val{font-size:21px}.card{padding:13px}.creative{grid-template-columns:82px minmax(0,1fr);gap:11px}.creative img,.creative .missing{width:82px;height:90px}.dt{min-width:620px}.footer{padding:10px 13px;font-size:9px}.footer .privacy{display:none}}
      html.modo-mobile body{font-size:15px}html.modo-mobile .p-head h2{font-size:19px}html.modo-mobile .p-sub{font-size:13px}html.modo-mobile .card{padding:16px 14px}html.modo-mobile .card-d,html.modo-mobile .priority p{font-size:13px;line-height:1.6}html.modo-mobile .sem .rot{font-size:11px}html.modo-mobile .sem .val{font-size:22px}html.modo-mobile .nav a{font-size:12px;padding:7px 11px}html.modo-mobile .table-scroll{position:relative}html.modo-mobile .dt{min-width:max-content}html.tela-larga .app{max-width:540px;margin:0 auto;border-right:1px solid var(--line);border-left:1px solid var(--line);box-shadow:0 0 24px rgba(20,50,55,.12)}html.modo-desktop .g2{grid-template-columns:repeat(2,minmax(0,1fr))}html.modo-desktop .g3{grid-template-columns:repeat(3,minmax(0,1fr))}html.modo-desktop .g4{grid-template-columns:repeat(4,minmax(0,1fr))}
      @media print{@page{size:A4;margin:13mm}html,body{background:#fff!important;color:#172326!important;font-size:10pt}body{display:block}.head{position:static;box-shadow:none}.view-modes,.actions,.nav,.skip-link{display:none!important}main{max-width:none;padding:10px 0}.app{max-width:none}section{break-inside:avoid;margin:0 0 20px;scroll-margin:0}.hero,.sem,.card,.obs,.priority{box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}.hero{break-inside:avoid}.grid{gap:8px}.sem{padding:9px}.sem .val{font-size:18px}.chart-canvas svg{max-height:225px}.table-scroll{overflow:visible}.dt{min-width:0;font-size:8pt}.dt td:first-child{min-width:0}footer{padding:8px 0}}
    </style></head><body><a class="skip-link" href="#main">Pular para o relat&oacute;rio</a><div class="app"><header class="head"><div class="head-top"><div class="head-id"><span class="brand-mark">${em("1F4CA")}</span><div><div class="name">Meta BI <span class="badge">RELAT&Oacute;RIO EXECUTIVO</span></div><div class="head-meta" style="text-align:left">${accountLabel} &middot; ${dateLabel}</div></div></div><div class="head-meta"><b>Dados dispon&iacute;veis at&eacute; ${esc(d.availableLabel || "&mdash;")}</b>${d.periodComplete ? "" : " &middot; Per&iacute;odo em andamento"}<div class="view-modes" role="group" aria-label="Modo de visualiza&ccedil;&atilde;o"><button type="button" data-view="auto">Auto</button><button type="button" data-view="desktop">Computador</button><button type="button" data-view="mobile">Celular</button></div><div class="actions"><button type="button" id="download">Baixar HTML</button><button type="button" id="print">Imprimir / Salvar PDF</button></div></div></div><nav class="nav" aria-label="Se&ccedil;&otilde;es do relat&oacute;rio">${sections.map(([id, label], index) => `<a href="#${id}" class="${index === 0 ? "on" : ""}">${label}</a>`).join("")}</nav></header><main id="main">
      <section id="resumo"><div class="hero"><div class="eye">${em("2728")} Leitura executiva da m&iacute;dia</div><h1>${esc(heroTitle)}</h1><p>${esc(intro)}</p><div class="tags"><span>Contas <b>${accountLabel}</b></span><span>Per&iacute;odo <b>${dateLabel}</b></span></div></div><div class="obs brand"><div class="obs-t">${em("2728")} Resumo em um minuto</div>${narrative.interpretation ? `<p>${esc(narrative.interpretation)}</p>` : `<p>Resultados representam leads e conversas iniciadas. N&atilde;o equivalem a vendas ou pessoas &uacute;nicas.</p>`}</div><div class="grid g2 attention-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><article class="card"><div class="card-t"><span class="dot"></span>${em("1F3C6")} Destaques do per&iacute;odo</div>${list(narrative.highlights)}</article><article class="obs warn"><div class="obs-t">${em("1F6A6")} O que merece aten&ccedil;&atilde;o</div><ul class="attention-list">${attention.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></article></div><p class="note">${esc(d.narrativeSource || "Resumo consolidado dos dados Gold do Meta BI")} &middot; Resultados = leads + conversas; n&atilde;o representam vendas ou pessoas &uacute;nicas.</p></section>
      <section id="periodo"><div class="p-head"><span class="p-ic">${em("1F4CA")}</span><h2>O per&iacute;odo em n&uacute;meros</h2></div><p class="p-sub">Indicadores consolidados de ${dateLabel}, com varia&ccedil;&atilde;o em rela&ccedil;&atilde;o ao per&iacute;odo anterior de mesma dura&ccedil;&atilde;o.</p><div class="grid g4">${metric("Investimento em m&iacute;dia", d.currentHasData ? money(totals.gastos) : "&mdash;", change(delta.spend, false, true), "teal")}${metric("Resultados", d.currentHasData ? int(totals.resultados) : "&mdash;", change(delta.results), "green")}${metric("Custo por resultado", totals.resultados ? money(totals.cpl) : "&mdash;", change(delta.cpl, true), "amber")}${metric("An&uacute;ncios no recorte", int(d.creativeCount), "", "purple")}</div><div class="obs brand"><div class="obs-t">${em("2139")} Como interpretar</div><p>${int(totals.leads)} leads + ${int(totals.conversas)} conversas = ${int(totals.resultados)} resultados no recorte. O custo por resultado &eacute; o investimento dividido pela soma de leads e conversas.</p><p>${d.periodComplete ? "O per&iacute;odo selecionado est&aacute; encerrado." : "O per&iacute;odo selecionado ainda est&aacute; em andamento; os totais podem mudar."}</p></div></section>
      <section id="desempenho"><div class="p-head"><span class="p-ic">${em("1F4C8")}</span><h2>Evolu&ccedil;&atilde;o do per&iacute;odo</h2></div><p class="p-sub">Acompanhe a varia&ccedil;&atilde;o di&aacute;ria do investimento e dos resultados registrados.</p><div class="grid g2"><div class="chart-card"><div class="card-t"><span class="dot"></span>Investimento por dia</div>${chart(dailyRows, "spend", "Investimento di&aacute;rio", true)}</div><div class="chart-card"><div class="card-t"><span class="dot"></span>Resultados por dia</div>${chart(dailyRows, "results", "Leads + conversas", false)}</div></div><div class="card"><div class="card-t"><span class="dot"></span>Dados di&aacute;rios</div>${dailyRows.length ? `<div class="table-scroll"><table class="dt"><thead><tr><th>Data</th><th class="n">Investimento</th><th class="n">Leads</th><th class="n">Conversas</th><th class="n">Resultados</th></tr></thead><tbody>${dailyRows.map((row) => `<tr><td>${esc(row.date)}</td><td class="n">${money(row.spend)}</td><td class="n">${int(row.leads)}</td><td class="n">${int(row.conversations)}</td><td class="n">${int(row.results)}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty-note">Sem dados di&aacute;rios neste per&iacute;odo.</div>'}</div></section>
      <section id="contas"><div class="p-head"><span class="p-ic">${em("1F3E2")}</span><h2>Desempenho das contas</h2></div><p class="p-sub">Compara&ccedil;&atilde;o das contas selecionadas no investimento, resultados e custo por resultado.</p><div class="card"><div class="card-t"><span class="dot"></span>Resumo por conta</div>${rowsTable(accounts, "account")}</div></section>
      <section id="campanhas"><div class="p-head"><span class="p-ic">${em("1F3AF")}</span><h2>Desempenho das campanhas</h2></div><p class="p-sub">Campanhas ordenadas pelo investimento no per&iacute;odo. Resultados = leads + conversas iniciadas.</p><div class="card"><div class="card-t"><span class="dot"></span>Campanhas do recorte</div>${rowsTable(campaigns, "campaign")}</div></section>
      <section id="funil"><div class="p-head"><span class="p-ic">${em("1F9ED")}</span><h2>Da divulga&ccedil;&atilde;o aos contatos</h2></div><p class="p-sub">Volumes agregados para orientar a leitura das etapas; n&atilde;o representam a jornada das mesmas pessoas.</p><div class="card"><div class="funnel"><div class="stage"><span>Impress&otilde;es<small>Exibi&ccedil;&otilde;es dos an&uacute;ncios</small></span><strong>${int(totals.impressions)}</strong></div><div class="stage"><span>Cliques<small>${totals.impressions ? pct(totals.clicks / totals.impressions) : "&mdash;"} das impress&otilde;es</small></span><strong>${int(totals.clicks)}</strong></div><div class="stage"><span>Resultados<small>${totals.clicks ? pct(totals.resultados / totals.clicks) : "&mdash;"} em rela&ccedil;&atilde;o aos cliques</small></span><strong>${int(totals.resultados)}</strong></div></div><p class="note">Resultados incluem ${int(totals.leads)} leads e ${int(totals.conversas)} conversas. N&atilde;o representam vendas.</p></div></section>
      <section id="criativos"><div class="p-head"><span class="p-ic">${em("1F5BC")}</span><h2>An&uacute;ncios e criativos em destaque</h2></div><p class="p-sub">At&eacute; 10 an&uacute;ncios ordenados por resultados, com investimento como desempate.</p><div class="card">${ads || '<div class="empty-note">Sem an&uacute;ncios neste per&iacute;odo.</div>'}<p class="note">As imagens s&atilde;o incorporadas somente quando dispon&iacute;veis em formato seguro. A aus&ecirc;ncia de imagem n&atilde;o remove o an&uacute;ncio da contagem.</p></div></section>
      <section id="gestao"><div class="p-head"><span class="p-ic">${em("1F4A1")}</span><h2>Pontos para a gest&atilde;o</h2></div><p class="p-sub">Leituras e pr&oacute;ximas verifica&ccedil;&otilde;es para apoiar a decis&atilde;o, sem substituir a an&aacute;lise comercial.</p><div class="grid g2"><article class="card"><div class="card-t"><span class="dot"></span>${em("1F4A1")} Pr&oacute;ximas a&ccedil;&otilde;es</div>${list(narrative.actions)}</article><article class="obs warn"><div class="obs-t">${em("1F6A6")} Sinais do recorte</div><ul class="attention-list">${attention.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></article></div><p class="note">Relat&oacute;rio confidencial &middot; dados restritos &agrave;s contas e ao per&iacute;odo selecionados.</p></section>
      </main><footer class="footer"><span><b>Meta BI</b> &middot; Relat&oacute;rio executivo</span><span class="privacy">Resultados = leads + conversas; n&atilde;o representam vendas ou pessoas &uacute;nicas.</span><span>${dateLabel}</span></footer></div><script>(${reportRuntime.toString()})();</script></body></html>`;
  }

  root.ExecutiveReport = { build };
  if (typeof module !== "undefined") module.exports = { build, change };
})(typeof window !== "undefined" ? window : globalThis);
