import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  ArrowUpRight,
  Command,
  Sparkles,
  Download,
  FileChartColumn,
  LoaderCircle,
  Monitor,
  Moon,
  Send,
  Sun,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Metrics, delta } from "./overview";
import { roleName, type Notice } from "./dashboard-shell";
import {
  api,
  csv,
  normalize,
  daily,
  group,
  money,
  integer,
  day,
  download,
  safeImage,
  type Metric,
  type Raw,
  type User,
  type Pipeline,
  type Total,
} from "@/lib/data";
declare global {
  interface Window {
    ExecutiveReport?: { build: (data: any) => string };
  }
}
type Props = {
  page: string;
  user: User | null;
  pipeline: Pipeline;
  last: string;
  mode: string;
  setMode: (m: string) => void;
  rows: Metric[];
  details: Metric[];
  leads: Raw[];
  selected: string[] | null;
  start: string;
  end: string;
  total: Total;
  prev: Total;
  names: Map<string, string>;
  notices: Notice[];
  navigate: (p: string) => void;
};
export function SecondaryPage(props: Props) {
  const {
    page,
    user,
    pipeline,
    last,
    mode,
    setMode,
    rows,
    details,
    leads,
    selected,
    start,
    end,
    total,
    prev,
    names,
    notices,
    navigate,
  } = props;
  const [status, setStatus] = useState("");
  async function report(print = false) {
    if (!window.ExecutiveReport) {
      setStatus(
        "O módulo de relatório não foi carregado. Recarregue a página.",
      );
      return;
    }
    const win = print ? window.open("", "_blank") : null;
    setStatus("Preparando relatório e imagens disponíveis…");
    const campaigns = group(rows, "campaign"),
      companies = group(rows, "account", names);
    let reportDetails = details;
    if (!reportDetails.length) {
      setStatus("Carregando detalhes dos anÃºncios para o relatÃ³rioâ€¦");
      let raw;
      try {
        raw = await csv("fact_campaign_daily.csv", true);
      } catch (error) {
        setStatus(
          `NÃ£o foi possÃ­vel carregar os detalhes dos anÃºncios: ${(error as Error).message}`,
        );
        return;
      }
      reportDetails = normalize(raw || []).filter(
        (row) =>
          (!selected || selected.includes(row.account)) &&
          row.date >= start &&
          row.date <= end,
      );
    }
    const ads = group(reportDetails, "ad").sort(
      (a, b) => b.results - a.results,
    );
    const images = await Promise.all(
      ads.slice(0, 10).map((r) => embedImage(r.image || "")),
    );
    const html = window.ExecutiveReport.build({
      accountLabel:
        selected === null
          ? "Todas as contas"
          : selected.length
            ? selected.map((id) => names.get(id) || id).join(", ")
            : "Nenhuma conta selecionada",
      periodLabel: `${day(start)} a ${day(end)}`,
      availableLabel: day(last),
      periodComplete: end < new Date().toLocaleDateString("sv-SE"),
      currentHasData: rows.length > 0,
      totals: {
        gastos: total.spend,
        leads: total.leads,
        conversas: total.conversations,
        resultados: total.results,
        cpl: total.cpl,
        impressions: total.impressions,
        clicks: total.clicks,
      },
      currentDelta: {
        spend: delta(total.spend, prev.spend),
        results: delta(total.results, prev.results),
        cpl: total.results && prev.results ? delta(total.cpl, prev.cpl) : null,
      },
      daily: daily(rows),
      accounts: companies.map((r) => ({
        name: r.name,
        spend: r.spend,
        results: r.results,
      })),
      creativeCount: ads.length,
      narrative: {
        headline: "Resultados da operação de mídia",
        intro: `No período, foram investidos ${money(total.spend)} para gerar ${integer(total.results)} resultados.`,
        interpretation: `Os resultados incluem ${integer(total.leads)} leads de formulário e ${integer(total.conversations)} conversas iniciadas. Não representam vendas ou pessoas únicas.`,
        highlights: companies
          .slice(0, 3)
          .map(
            (r) =>
              `${r.name}: ${integer(r.results)} resultados com ${money(r.spend)} investidos.`,
          ),
        attention: notices.map((a) => a.title + ". " + a.description),
        actions: [
          "Compare objetivos, volume e histórico antes de alterar investimentos.",
        ],
        campaignReviews: [],
      },
      narrativeSource: "Resumo consolidado dos exports Gold",
      campaigns: campaigns.map((r) => ({
        campaign_name: r.name,
        gastos: r.spend,
        resultados: r.results,
        cpl: r.cpl,
        diagnosis: { label: r.results ? "Com resultados" : "Sem resultados" },
      })),
      ads: ads
        .slice(0, 10)
        .map((r, i) => ({
          ad_name: r.name,
          campaign_name: r.campaignName,
          gastos: r.spend,
          resultados: r.results,
          cpl: r.cpl,
          image: images[i],
        })),
    });
    if (print) {
      if (win) {
        win.document.write(html);
        win.document.close();
        setStatus("Use Imprimir / Salvar PDF na nova janela.");
      } else
        setStatus(
          "O navegador bloqueou a nova janela. Permita pop-ups ou baixe o HTML.",
        );
    } else {
      download(
        `meta-bi-relatorio-${end}.html`,
        html,
        "text/html;charset=utf-8",
      );
      setStatus("Relatório HTML preparado para download.");
    }
  }
  if (page === "conversions")
    return (
      <>
        <Metrics total={total} prev={prev} empty={!rows.length} />
        <LeadsTable rows={leads} selected={selected} start={start} end={end} />
      </>
    );
  if (page === "reports")
    return (
      <div className="report-page">
        <Metrics total={total} prev={prev} empty={!rows.length} />
        <section>
          <FileChartColumn size={28} />
          <div>
            <h2>Relatório executivo do período</h2>
            <p>
              Uma leitura de investimento, resultados e campanhas para a gestão.
              O arquivo HTML é independente do servidor e pode ser impresso em
              PDF.
            </p>
            <p>
              <strong>
                {day(start)} a {day(end)}
              </strong>{" "}
              ·{" "}
              {selected === null
                ? "Todas as contas"
                : selected.length + " contas selecionadas"}
            </p>
          </div>
          <div className="report-actions">
            <Button onClick={() => report()}>
              <Download />
              Baixar relatório HTML
            </Button>
            <Button variant="outline" onClick={() => report(true)}>
              Visualizar / Imprimir PDF
            </Button>
          </div>
        </section>
        <p role="status" className="form-status">
          {status}
        </p>
      </div>
    );
  if (page === "alerts")
    return (
      <div className="alerts-page">
        <section>
          <h2>Leitura do período</h2>
          <p>
            {notices.length
              ? `${notices.length} sinais disponíveis para investigação.`
              : "Não há alertas para os filtros selecionados."}
          </p>
        </section>
        {notices.map((a, i) => (
          <article key={i}>
            <AlertTriangle size={20} />
            <div>
              <h3>{a.title}</h3>
              <p>{a.description}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("campaigns")}
            >
              Investigar
              <ArrowUpRight />
            </Button>
          </article>
        ))}
        <p className="small-note">
          Os sinais são indicativos. Compare objetivo, volume e histórico antes
          de alterar o investimento.
        </p>
      </div>
    );
  if (page === "settings")
    return (
      <div className="settings-page">
        <section>
          <h2>Minha conta</h2>
          <dl>
            <div>
              <dt>Usuário</dt>
              <dd>{user?.username}</dd>
            </div>
            <div>
              <dt>Perfil</dt>
              <dd>{user ? roleName(user.role) : "—"}</dd>
            </div>
          </dl>
        </section>
        <section>
          <h2>Aparência</h2>
          <p>Escolha a apresentação para seu ambiente de trabalho.</p>
          <div className="flex flex-wrap gap-2">
            {[
              { value: "dark", label: "Escuro", Icon: Moon },
              { value: "light", label: "Claro", Icon: Sun },
              { value: "system", label: "Sistema", Icon: Monitor },
            ].map(({ value, label, Icon }) => (
              <Button
                key={value}
                variant={mode === value ? "secondary" : "outline"}
                onClick={() => setMode(value)}
              >
                <Icon />
                {label}
              </Button>
            ))}
          </div>
        </section>
        <section>
          <h2>Fonte dos dados</h2>
          <dl>
            <div>
              <dt>Pipeline</dt>
              <dd>
                {pipeline.status === "ok"
                  ? "Atualizado"
                  : pipeline.status === "error"
                    ? "Falha na atualização"
                    : "Indisponível"}
              </dd>
            </div>
            <div>
              <dt>Dados até</dt>
              <dd>
                {last
                  ? new Date(last + "T12:00:00").toLocaleDateString("pt-BR")
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>Última carga bem-sucedida</dt>
              <dd>
                {pipeline.last_success_at
                  ? new Date(pipeline.last_success_at).toLocaleString("pt-BR")
                  : "—"}
              </dd>
            </div>
          </dl>
        </section>
        {user?.role !== "admin" && (
          <section>
            <h2>Alterar senha</h2>
            <form
              className="password-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const data = Object.fromEntries(new FormData(e.currentTarget));
                try {
                  await api("/api/auth/password", data);
                  await api("/api/auth/logout", {});
                  location.replace("/web/login.html");
                } catch (error) {
                  setStatus((error as Error).message);
                }
              }}
            >
              <label>
                Senha atual
                <Input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  maxLength={1024}
                  required
                />
              </label>
              <label>
                Nova senha
                <Input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={1024}
                  required
                />
              </label>
              <Button type="submit">Alterar senha</Button>
            </form>
            <p role="status">{status}</p>
          </section>
        )}
      </div>
    );
  return <Assistant />;
}
async function embedImage(raw: string): Promise<string> {
  const url = safeImage(raw);
  if (!url) return "";
  if (url.startsWith("data:image/")) return url;
  try {
    const response = await fetch(url, {
      credentials:
        new URL(url).origin === location.origin ? "same-origin" : "omit",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return "";
    const blob = await response.blob();
    if (!/^image\/(png|jpeg|webp|gif)$/.test(blob.type) || blob.size > 3000000)
      return "";
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    return "";
  }
}
function LeadsTable({
  rows,
  selected,
  start,
  end,
}: {
  rows: Raw[];
  selected: string[] | null;
  start: string;
  end: string;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(4);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(([e]) =>
      setLimit(Math.max(1, Math.floor((e.contentRect.height - 130) / 49))),
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const list = rows.filter((r) => {
    const date = (r.lead_date || r.date || r.created_time || "").slice(0, 10);
    return (
      date >= start &&
      date <= end &&
      (!selected || selected.includes(r.ad_account_id)) &&
      (!search ||
        [r.campaign_name, r.cidade_atendimento, r.lead_uid].some((v) =>
          v?.toLowerCase().includes(search.toLowerCase()),
        ))
    );
  });
  const index = Math.min(page, Math.max(0, Math.ceil(list.length / limit) - 1));
  return (
    <section className="leads-panel" ref={root}>
      <div className="panel-heading">
        <div>
          <h2>Registros individuais importados</h2>
          <p>
            {integer(list.length)} registros. Podem diferir dos leads informados
            pela Meta.
          </p>
        </div>
        <Input
          aria-label="Buscar leads"
          placeholder="Campanha, cidade ou código…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>
      <div className="table-viewport">
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Data</th>
              <th>Campanha</th>
              <th>Cidade</th>
              <th>Classificação</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(index * limit, (index + 1) * limit).map((r, i) => (
              <tr key={r.lead_uid || i}>
                <td>{r.lead_uid || r.lead_id || "—"}</td>
                <td>
                  {day(
                    (r.lead_date || r.date || r.created_time || "").slice(
                      0,
                      10,
                    ),
                  )}
                </td>
                <td>{r.campaign_name || "Sem campanha identificada"}</td>
                <td>{r.cidade_atendimento || "Não informado"}</td>
                <td>{r.lead_status || "Sem classificação"}</td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={5} className="empty-cell">
                  Nenhum registro individual neste recorte.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-pagination">
        <span>
          {index + 1} de {Math.max(1, Math.ceil(list.length / limit))}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={!index}
          onClick={() => setPage(index - 1)}
        >
          Anterior
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={(index + 1) * limit >= list.length}
          onClick={() => setPage(index + 1)}
        >
          Próxima
        </Button>
      </footer>
    </section>
  );
}
function Assistant() {
  const [messages, setMessages] = useState<{ role: string; content: string }[]>(
    [],
  );
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="assistant-page">
      <div className="assistant-head">
        <span className="assistant-brand-mark">
          <Sparkles size={18} />
        </span>
        <div>
          <strong>Assistente da operação <span className="assistant-live-badge"><i /> IA conectada</span></strong>
          <small>🤝 Seu copiloto para entender campanhas, contas e resultados.</small>
        </div>
      </div>
      <div className="chat-messages">
        {messages.length ? (
          messages.map((m, i) => (
            <div key={i} className={"chat-message " + m.role}>
              <strong>{m.role === "user" ? "Você" : "Assistente"}</strong>
              {m.role === "assistant" ? (
                <div className="assistant-markdown">
                  <ReactMarkdown
                    skipHtml
                    remarkPlugins={[remarkGfm]}
                    components={{
                      table: ({ children, ...props }) => (
                        <div className="assistant-table-scroll" role="region" aria-label="Tabela da resposta" tabIndex={0}>
                          <table {...props}>{children}</table>
                        </div>
                      ),
                    }}
                  >
                    {m.content}
                  </ReactMarkdown>
                </div>
              ) : (
                <p>{m.content}</p>
              )}
            </div>
          ))
        ) : (
          <div className="assistant-welcome">
            <span className="assistant-welcome-icon"><Sparkles size={23} /></span>
            <p className="assistant-eyebrow">UM OLHAR MAIS INTELIGENTE SOBRE SUA OPERAÇÃO</p>
            <h2>Oi! 👋 Vamos aos números?</h2>
            <p className="assistant-welcome-copy">Pergunte sobre campanhas, contas, custos ou resultados. Eu ajudo você a encontrar o que merece atenção.</p>
            <div className="assistant-prompts" aria-label="Sugestões de perguntas">
              {[
                ["🚨", "Quais campanhas precisam de atenção?", "Quais campanhas precisam de atenção no período mais recente?"],
                ["🏆", "Quais contas mais performaram?", "Quais contas mais performaram nos últimos 7 dias?"],
                ["💡", "Como está o custo por resultado?", "Como está o custo por resultado por conta no período?"],
              ].map(([emoji, label, prompt]) => (
                <button key={label} type="button" onClick={() => setInput(prompt)}>
                  <span>{emoji}</span>{label}<ArrowUpRight size={14} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <form
        className="chat-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!input.trim() || busy) return;
          const question = input;
          setInput("");
          setBusy(true);
          setError("");
          setMessages((m) => [...m, { role: "user", content: question }]);
          try {
            const result = await api("/api/assistant/chat", {
              question,
              history: messages,
            });
            setMessages((m) => [
              ...m,
              {
                role: "assistant",
                content:
                  result.answer ||
                  result.response ||
                  "O serviço não retornou uma resposta.",
              },
            ]);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span className="chat-input-icon"><Command size={16} /></span>
        <Input
          className="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={4000}
          aria-label="Sua pergunta"
          placeholder="Pergunte sobre sua operação…"
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || !input.trim()}
          aria-label="Enviar pergunta"
        >
          {busy ? <LoaderCircle className="animate-spin" /> : <Send />}
        </Button>
      </form>
      {error && (
        <p role="alert" className="form-status risk">
          {error}
        </p>
      )}
    </div>
  );
}
