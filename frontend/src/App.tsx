import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronsUpDown,
  FileChartColumn,
  Layers,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import DashboardShell, { routes, useMode } from "./components/dashboard-shell";
import Overview from "./components/overview";
import DataTable from "./components/data-table";
const UsersPage = lazy(() => import("./components/users-page"));
const SecondaryPage = lazy(() =>
  import("./components/secondary-pages").then((m) => ({
    default: m.SecondaryPage,
  })),
);

import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./components/ui/popover";
import {
  api,
  csv,
  canonicalAccountName,
  normalize,
  aggregate,
  group,
  money,
  integer,
  offset,
  previous,
  day,
  type Metric,
  type Raw,
  type User,
  type Pipeline,
  type AccountRules,
} from "./lib/data";

const descriptions: Record<string, string> = {
  overview: "O desempenho da sua operação, em perspectiva.",
  campaigns: "Investimento, volume e eficiência de cada campanha.",
  adsets: "Compare a distribuição do investimento entre conjuntos.",
  ads: "Acompanhe o desempenho de cada anúncio.",
  creatives: "Explore as peças e os resultados no nível de anúncio.",
  audiences: "Distribuição de investimento e resultados por idade.",
  conversions: "Resultados de mídia e registros individuais disponíveis.",
  reports: "Relatórios executivos para compartilhar com a diretoria.",
  alerts: "Sinais calculados sobre o período selecionado.",
  assistant: "Converse com o assistente conectado à operação.",
  users: "Acessos individuais para sua equipe.",
  settings: "Preferências e informações da sua sessão.",
};
const today = () => new Date().toLocaleDateString("sv-SE");
export default function App() {
  const [page, setPage] = useState(() =>
    routes.some((r) => r.id === location.hash.slice(1))
      ? location.hash.slice(1)
      : "overview",
  );
  const [mode, setMode] = useMode();
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<Metric[]>([]);
  const [detail, setDetail] = useState<Metric[] | null>(null);
  const [age, setAge] = useState<Metric[] | null>(null);
  const [leads, setLeads] = useState<Raw[] | null>(null);
  const [dimensions, setDimensions] = useState<Raw[]>([]);
  const [pipeline, setPipeline] = useState<Pipeline>({});
  const [accountRules, setAccountRules] = useState<AccountRules>({ accounts: [] });
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[] | null>(null);
  const [accountSearch, setAccountSearch] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [preset, setPreset] = useState("7");
  const navigate = (p: string) => {
    location.hash = p;
    setPage(p);
    setError("");
  };
  useEffect(() => {
    const listener = () => {
      const p = location.hash.slice(1);
      setPage(routes.some((r) => r.id === p) ? p : "overview");
      setError("");
    };
    addEventListener("hashchange", listener);
    return () => removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [auth, raw, dims, status, rules] = await Promise.all([
          api("/api/auth/me"),
          csv("agg_campaign_summary_daily.csv", true).then(
            (r) => r ?? csv("fact_campaign_daily.csv"),
          ),
          csv("dim_adaccounts.csv", true),
          api("/data/gold/exports/pipeline_status.json").catch(() => ({})),
          api("/api/account-rules"),
        ]);
        if (!active) return;
        setUser(auth.user);
        const rows = normalize(raw || []);
        setSummary(rows);
        setDimensions(dims || []);
        setPipeline(status);
        setAccountRules(rules);
        const last = rows.reduce(
          (last, r) => (r.date > last ? r.date : last),
          "",
        );
        if (last) {
          setEnd(last);
          setStart(offset(last, -6));
        }
      } catch (e) {
        if (active) setError((e as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const type = ["adsets", "ads", "creatives"].includes(page)
      ? "detail"
      : page === "audiences"
        ? "age"
        : page === "conversions"
          ? "leads"
          : "";
    if (
      !type ||
      (type === "detail" && detail) ||
      (type === "age" && age) ||
      (type === "leads" && leads)
    ) {
      setDetailLoading(false);
      return;
    }
    setDetailLoading(true);
    csv(
      type === "detail"
        ? "fact_campaign_daily.csv"
        : type === "age"
          ? "fact_campaign_age_daily.csv"
          : "leads_consorcio_enriched.csv",
      type !== "detail",
    )
      .then((rows) => {
        if (!active) return;
        if (type === "detail") setDetail(normalize(rows || []));
        else if (type === "age") setAge(normalize(rows || []));
        else setLeads(rows || []);
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setDetailLoading(false));
    return () => {
      active = false;
    };
  }, [page, detail, age, leads]);
  useEffect(() => {
    document.title = `Meta BI | ${routes.find((r) => r.id === page)?.label || "Visão geral"}`;
  }, [page]);
  const names = useMemo(
    () =>
      new Map(
        dimensions.map((r) => [
          r.ad_account_id,
          canonicalAccountName(
            r.ad_account_id,
            [r.account_name, r.business_name],
            accountRules,
          ),
        ]),
      ),
    [dimensions, accountRules],
  );
  const accounts = useMemo(
    () =>
      [...new Set(summary.map((r) => r.account))]
        .filter((id) => {
          const accountName = names.get(id) || id;
          return accountRules.accounts.some(
            (rule) => rule.name === accountName,
          );
        })
        .map((id) => ({ id, name: names.get(id) || id }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [summary, names, accountRules],
  );
  const last = useMemo(
    () => summary.reduce((last, r) => (r.date > last ? r.date : last), ""),
    [summary],
  );
  const scope = (rows: Metric[], from = start, to = end) =>
    rows.filter(
      (r) =>
        (!selected || selected.includes(r.account)) &&
        r.date >= from &&
        r.date <= to,
    );
  const current = useMemo(
    () => scope(summary),
    [summary, selected, start, end],
  );
  const previousRange =
    start && end ? previous(start, end) : { start: "", end: "" };
  const total = useMemo(() => aggregate(current), [current]);
  const prev = useMemo(
    () => aggregate(scope(summary, previousRange.start, previousRange.end)),
    [summary, selected, start, end],
  );
  const companies = useMemo(
    () => group(current, "account", names),
    [current, names],
  );
  const campaigns = useMemo(() => group(current, "campaign"), [current]);
  const filteredDetail = useMemo(
    () => scope(detail || []),
    [detail, selected, start, end],
  );
  const filteredAge = useMemo(
    () => scope(age || []),
    [age, selected, start, end],
  );
  const risk = campaigns.filter((r) => r.spend > 0 && !r.results);
  const alerts = [
    ...(pipeline.status === "error"
      ? [
          {
            title: "A atualização dos dados falhou",
            description: `Etapa: ${pipeline.step || "não informada"}. Os dados anteriores foram preservados.`,
          },
        ]
      : []),
    ...(last && last < offset(today(), -1)
      ? [
          {
            title: "Dados ainda não chegaram até ontem",
            description: `Os exports disponíveis terminam em ${day(last)}.`,
          },
        ]
      : []),
    ...(risk.length
      ? [
          {
            title: `${risk.length} campanhas sem resultado`,
            description: `${money(risk.reduce((s, r) => s + r.spend, 0))} investidos sem leads ou conversas no período.`,
          },
        ]
      : []),
  ];
  const rowSource =
    page === "campaigns"
      ? campaigns
      : page === "adsets"
        ? group(filteredDetail, "adset")
        : ["ads", "creatives"].includes(page)
          ? group(filteredDetail, "ad")
          : page === "audiences"
            ? group(filteredAge, "age")
            : companies;
  function changePreset(value: string) {
    setPreset(value);
    if (value === "custom") return;
    const reference = last || today();
    let from = offset(reference, value === "30" ? -29 : -6);
    let to = reference;
    if (value === "month") from = reference.slice(0, 7) + "-01";
    if (value === "all")
      from = summary.reduce((d, r) => (!d || r.date < d ? r.date : d), "");
    if (value === "prevMonth") {
      const d = new Date(reference + "T12:00:00Z");
      d.setUTCDate(0);
      to = d.toISOString().slice(0, 10);
      from = to.slice(0, 7) + "-01";
    }
    setStart(from);
    setEnd(to);
  }
  const label = routes.find((r) => r.id === page)?.label || "Visão geral";
  const hideFilters = ["users", "settings", "assistant"].includes(page);
  const content =
    loading || detailLoading ? (
      <div className="empty-state" role="status">
        <LoaderCircle className="animate-spin" />
        <h2>
          {loading ? "Carregando sua operação" : "Carregando esta análise"}
        </h2>
        <p>Aguarde a leitura dos exports Gold.</p>
      </div>
    ) : error ? (
      <div className="empty-state" role="alert">
        <AlertTriangle />
        <h2>Não foi possível carregar</h2>
        <p>{error}</p>
        <Button variant="outline" onClick={() => location.reload()}>
          <RefreshCw />
          Tentar novamente
        </Button>
      </div>
    ) : page === "overview" ? (
      <Overview
        rows={current}
        total={total}
        prev={prev}
        companies={companies}
        notices={alerts.length}
        onAccount={(id) => setSelected([id])}
        onAlerts={() => navigate("alerts")}
      />
    ) : ["campaigns", "adsets", "ads", "creatives", "audiences"].includes(
        page,
      ) ? (
      <>
        <div className="compact-summary">
          <span>
            <small>Investimento</small>
            <strong>
              {money(
                (page === "audiences"
                  ? aggregate(filteredAge)
                  : page === "campaigns"
                    ? total
                    : aggregate(filteredDetail)
                ).spend,
              )}
            </strong>
          </span>
          <span>
            <small>Registros agrupados</small>
            <strong>{integer(rowSource.length)}</strong>
          </span>
          <p>
            {page === "audiences"
              ? "Idades ausentes aparecem como Não classificado."
              : page === "creatives"
                ? "Imagens ausentes usam um placeholder. Ordene Resultados para encontrar destaques."
                : "Resultados = leads de formulário + conversas iniciadas."}
          </p>
        </div>
        <DataTable
          rows={rowSource}
          images={["ads", "creatives"].includes(page)}
          title={label}
        />
      </>
    ) : page === "users" ? (
      user?.role === "admin" ? (
        <UsersPage />
      ) : (
        <div className="empty-state">Acesso restrito ao administrador.</div>
      )
    ) : (
      <SecondaryPage
        page={page}
        user={user}
        pipeline={pipeline}
        last={last}
        mode={mode}
        setMode={setMode}
        rows={current}
        details={filteredDetail}
        leads={leads || []}
        selected={selected}
        start={start}
        end={end}
        total={total}
        prev={prev}
        names={names}
        notices={alerts}
        navigate={navigate}
      />
    );
  return (
    <DashboardShell
      page={page}
      navigate={navigate}
      user={user}
      mode={mode}
      setMode={setMode}
      notices={alerts}
      footer={
        <>
          <span>
            Meta BI <span className="footer-divider">/</span>{" "}
            {start && end ? `${day(start)} a ${day(end)}` : "—"}
          </span>
          <span>
            Resultados = leads + conversas. Não representam vendas ou pessoas
            únicas.
          </span>
          <span>
            {pipeline.last_success_at
              ? `Atualizado ${new Date(pipeline.last_success_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
              : "Atualização indisponível"}
          </span>
        </>
      }
    >
      <main className="app-main" id="main-content">
        <div className="page-title">
          <div>
            <h1>{label}</h1>
            <p>{descriptions[page]}</p>
          </div>
          {page === "overview" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("reports")}
            >
              <FileChartColumn />
              Relatório executivo
            </Button>
          )}
        </div>
        {!hideFilters && (
          <div className="global-filters">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="account-trigger">
                  <Layers size={15} />
                  {selected === null
                    ? "Todas as contas"
                    : !selected.length
                      ? "Nenhuma conta selecionada"
                      : selected.length === 1
                        ? names.get(selected[0]) || selected[0]
                        : `${selected.length} contas selecionadas`}
                  <ChevronsUpDown size={13} />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="account-popover">
                <Input
                  placeholder="Buscar conta…"
                  aria-label="Buscar conta"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                />
                <label className="account-option">
                  <input
                    type="checkbox"
                    checked={selected === null}
                    onChange={() =>
                      setSelected((old) => (old === null ? [] : null))
                    }
                  />
                  Todas as contas
                </label>
                <div className="account-list">
                  {accounts
                    .filter((a) =>
                      a.name
                        .toLowerCase()
                        .includes(accountSearch.toLowerCase()),
                    )
                    .map((a) => (
                      <label className="account-option" key={a.id}>
                        <input
                          type="checkbox"
                          checked={selected === null || selected.includes(a.id)}
                          onChange={() =>
                            setSelected((old) => {
                              const list = old ?? accounts.map((a) => a.id);
                              return list.includes(a.id)
                                ? list.filter((id) => id !== a.id)
                                : [...list, a.id];
                            })
                          }
                        />
                        {a.name}
                      </label>
                    ))}
                </div>
              </PopoverContent>
            </Popover>
            <select
              className="native-select"
              value={preset}
              onChange={(e) => changePreset(e.target.value)}
              aria-label="Período"
            >
              <option value="7">Últimos 7 dias disponíveis</option>
              <option value="30">Últimos 30 dias disponíveis</option>
              <option value="month">Mês dos dados mais recentes</option>
              <option value="prevMonth">Mês anterior</option>
              <option value="all">Todo o histórico</option>
              <option value="custom">Personalizado</option>
            </select>
            <div className="date-inputs">
              <input
                type="date"
                value={start}
                max={end}
                aria-label="Data inicial"
                onChange={(e) => {
                  setPreset("custom");
                  setStart(e.target.value);
                }}
              />
              <span>—</span>
              <input
                type="date"
                value={end}
                min={start}
                aria-label="Data final"
                onChange={(e) => {
                  setPreset("custom");
                  setEnd(e.target.value);
                }}
              />
            </div>
            <span className="data-status">
              <i className={pipeline.status === "ok" ? "ok" : ""} />
              {last ? `Dados até ${day(last)}` : "Lendo dados"}
            </span>
          </div>
        )}
        <div className={"page-body page-" + page}>
          <Suspense
            fallback={
              <div className="empty-state" role="status">
                Carregando página…
              </div>
            }
          >
            {content}
          </Suspense>
        </div>
      </main>
    </DashboardShell>
  );
}
