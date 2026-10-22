// Mantém os exports em cache durante a sessão e evita baixar o CSV pesado a cada renderização.
// Alterar a versão quando o pipeline publicar uma nova estrutura de export.
const cacheBust = () => "v=20260918b";
const paths = {
  accounts: "../../data/gold/exports/fact_account_daily.csv",
  campaigns: "../../data/gold/exports/fact_campaign_daily.csv",
  campaignAge: "../../data/gold/exports/fact_campaign_age_daily.csv",
  dimensions: "../../data/gold/exports/dim_adaccounts.csv",
  leads: "../../data/gold/exports/leads_consorcio_enriched.csv",
  pipelineStatus: "../../data/gold/exports/pipeline_status.json",
};

function parseCsv(text) {
  const rows = []; let row = []; let value = ""; let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const current = text[i]; const next = text[i + 1];
    if (quoted) { if (current === '"' && next === '"') { value += '"'; i += 1; } else if (current === '"') quoted = false; else value += current; continue; }
    if (current === '"') quoted = true; else if (current === ",") { row.push(value); value = ""; } else if (current === "\n") { row.push(value.replace(/\r$/, "")); rows.push(row); row = []; value = ""; } else value += current;
  }
  if (value.length || row.length) { row.push(value.replace(/\r$/, "")); rows.push(row); }
  // Some Gold exports are UTF-8 with BOM. If it remains on the first header,
  // `ad_account_id` is read as `\ufeffad_account_id` and the account dimension
  // silently loses every company name, leaving the selector with ACT_* IDs.
  const headers = (rows.shift() || []).map((header) => header.replace(/^\uFEFF/, "").trim());
  return rows.filter((item) => item.length && item.some(Boolean)).map((item) => Object.fromEntries(headers.map((header, index) => [header, item[index] ?? ""])));
}

async function load(path, parser, optional = false) {
  const response = await fetch(`${path}?${cacheBust()}`, { cache: "no-store" });
  if (!response.ok) { if (optional) return parser === JSON.parse ? null : []; throw new Error(`Falha ao carregar ${path}`); }
  return parser(await response.text());
}

export async function loadCoreExports() {
  const [accounts, dimensions] = await Promise.all([load(paths.accounts, parseCsv), load(paths.dimensions, parseCsv, true)]);
  return { accounts, campaigns: [], dimensions, campaignAge: [], leads: [], pipelineStatus: null };
}

export async function loadCampaignExport() { return load(paths.campaigns, parseCsv); }

export async function loadSupplementalExports() {
  const campaignAge = await load(paths.campaignAge, parseCsv, true);
  const [leads, pipelineStatus] = await Promise.all([load(paths.leads, parseCsv, true), load(paths.pipelineStatus, JSON.parse, true)]);
  return { campaignAge, leads, pipelineStatus };
}

export async function loadExports() { const core = await loadCoreExports(); return { ...core, campaigns: await loadCampaignExport(), ...(await loadSupplementalExports()) }; }
