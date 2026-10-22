import { el } from "../utils/dom.js";
import { selectedAccountIds } from "../app/state.js";

const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function GlobalFilters({ state, data, onChange }) {
  const wrapper = el("div", { className: "filters" });
  const sourceRows = [...(data.campaigns || []), ...(data.accounts || []), ...(data.leads || [])];
  const anonymizedIds = new Set((data.leads || [])
    .filter((row) => row.ad_account_id && String(row.ad_account_name || "") === String(row.ad_account_id))
    .map((row) => String(row.ad_account_id).trim()));
  const visibleAccountIds = data.accountNames instanceof Map ? new Set(data.accountNames.keys()) : null;
  const accounts = [...new Set(sourceRows.map((row) => String(row.ad_account_id || "").trim()).filter((id) => id && (!visibleAccountIds || visibleAccountIds.has(id))))]
    .map((id) => ({ id, name: anonymizedIds.has(id) ? id : (data.accountNames?.get(id) || id) }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const selected = new Set(selectedAccountIds(state));

  const accountField = el("div", { className: "field account-filter-field" });
  const picker = el("div", { className: "v2-account-picker" });
  const trigger = el("button", { className: "v2-account-trigger", attrs: { type: "button", "aria-expanded": "false" } });
  const menu = el("div", { className: "v2-account-menu hidden" });
  const search = el("input", { className: "v2-account-search", attrs: { type: "search", placeholder: "Buscar conta...", "aria-label": "Buscar conta" } });
  const allRow = el("label", { className: "v2-account-row v2-account-row-all" });
  const allCheckbox = el("input", { attrs: { type: "checkbox" } });
  const list = el("div", { className: "v2-account-list" });

  const updateTrigger = () => {
    const ids = [...selected];
    trigger.textContent = !ids.length ? "Todas as contas" : ids.length === 1 ? (accounts.find((item) => item.id === ids[0])?.name || ids[0]) : `${ids.length} contas selecionadas`;
    allCheckbox.checked = !ids.length;
  };
  const apply = () => {
    const ids = [...selected];
    onChange({ selectedAccountIds: ids, selectedAccountId: ids.length === 1 ? ids[0] : "all" });
  };
  const renderList = () => {
    const query = normalize(search.value);
    const rows = accounts.filter((item) => !query || normalize(item.name).includes(query));
    list.replaceChildren(...rows.map((item) => {
      const row = el("label", { className: "v2-account-row" });
      const checkbox = el("input", { attrs: { type: "checkbox" } });
      checkbox.checked = selected.has(item.id);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selected.add(item.id); else selected.delete(item.id);
        updateTrigger(); apply();
      });
      row.append(checkbox, el("span", { text: item.name }));
      return row;
    }));
  };

  allRow.append(allCheckbox, el("span", { text: "Todas as contas" }));
  accountField.append(el("label", { text: "Conta" }), picker);
  picker.append(trigger, menu);
  menu.append(search, allRow, list);
  trigger.addEventListener("click", () => {
    const open = menu.classList.toggle("hidden") === false;
    trigger.setAttribute("aria-expanded", String(open));
    if (open) search.focus();
  });
  search.addEventListener("input", renderList);
  allCheckbox.addEventListener("change", () => {
    if (!allCheckbox.checked) return;
    selected.clear(); updateTrigger(); apply(); renderList();
  });
  document.addEventListener("click", (event) => {
    if (!picker.contains(event.target)) {
      menu.classList.add("hidden");
      trigger.setAttribute("aria-expanded", "false");
    }
  });
  updateTrigger(); renderList();

  const presetSelect = el("select", { attrs: { id: "v2-preset" } });
  [["today", "Hoje"], ["yesterday", "Ontem"], ["last7", "Últimos 7 dias"], ["last14", "Últimos 14 dias"], ["last30", "Últimos 30 dias"], ["monthCurrent", "Mês atual"], ["monthPrevious", "Mês anterior"], ["latest", "Último período disponível"], ["custom", "Período personalizado"], ["all", "Todo o período"]].forEach(([value, text]) => presetSelect.append(el("option", { text, attrs: { value } })));
  const comparisonSelect = el("select", { attrs: { id: "v2-comparison" } });
  [["previous", "Período anterior"], ["previousMonth", "Mês anterior"], ["none", "Sem comparação"]].forEach(([value, text]) => comparisonSelect.append(el("option", { text, attrs: { value } })));
  const startInput = el("input", { attrs: { id: "v2-start", type: "date" } });
  const endInput = el("input", { attrs: { id: "v2-end", type: "date" } });
  [["Período", presetSelect], ["Comparar", comparisonSelect], ["De", startInput], ["Até", endInput]].forEach(([label, control]) => wrapper.append(el("div", { className: "field", children: [el("label", { text: label, attrs: { for: control.id } }), control] })));
  wrapper.prepend(accountField);
  presetSelect.value = state.datePreset; comparisonSelect.value = state.comparisonMode; startInput.value = state.startDate; endInput.value = state.endDate;
  presetSelect.addEventListener("change", () => onChange({ datePreset: presetSelect.value }));
  comparisonSelect.addEventListener("change", () => onChange({ comparisonMode: comparisonSelect.value }));
  startInput.addEventListener("change", () => onChange({ startDate: startInput.value, datePreset: "custom" }));
  endInput.addEventListener("change", () => onChange({ endDate: endInput.value, datePreset: "custom" }));
  return wrapper;
}
