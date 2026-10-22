import { useEffect, useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  ImageOff,
  Search,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
} from "./ui/dropdown-menu";
import {
  money,
  integer,
  percent,
  safeImage,
  exportCsv,
  type Group,
} from "@/lib/data";
function AdImage({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  const safe = safeImage(src || "");
  useEffect(() => setFailed(false), [src]);
  return safe && !failed ? (
    <img
      src={safe}
      alt="Criativo do anúncio"
      className="ad-thumb"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  ) : (
    <span className="ad-thumb image-missing" title="Imagem indisponível">
      <ImageOff size={15} />
      <span>Imagem indisponível</span>
    </span>
  );
}
export default function DataTable({
  rows,
  title = "Desempenho",
  images = false,
}: {
  rows: Group[];
  title?: string;
  images?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "spend", desc: true },
  ]);
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState<VisibilityState>({
    leads: false,
    conversations: false,
    ctr: false,
    frequency: false,
  });
  const columns = useMemo<ColumnDef<Group>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Nome",
        cell: ({ row }) => (
          <div className="entity-cell">
            {images && <AdImage src={row.original.image} />}
            <div>
              <strong title={row.original.name}>{row.original.name}</strong>
              {images && <small>{row.original.campaignName}</small>}
            </div>
          </div>
        ),
      },
      ...(
        [
          "spend",
          "results",
          "cpl",
          "leads",
          "conversations",
          "ctr",
          "frequency",
        ] as const
      ).map((key) => ({
        accessorKey: key,
        header: {
          spend: "Investimento",
          results: "Resultados",
          cpl: "Custo / resultado",
          leads: "Leads",
          conversations: "Conversas",
          ctr: "CTR",
          frequency: "Frequência",
        }[key],
        cell: ({ row }: any) =>
          key === "spend"
            ? money(row.original[key])
            : key === "cpl"
              ? row.original.results
                ? money(row.original.cpl)
                : "—"
              : key === "ctr"
                ? percent(row.original.ctr)
                : key === "frequency"
                  ? row.original.frequency.toLocaleString("pt-BR", {
                      maximumFractionDigits: 2,
                    })
                  : integer(row.original[key]),
      })),
    ],
    [images],
  );
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: search, columnVisibility: visibility },
    onSortingChange: setSorting,
    onGlobalFilterChange: setSearch,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 7 } },
  });
  useEffect(() => {
    if (!root.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const size = Math.max(
        1,
        Math.floor((entry.contentRect.height - 155) / (images ? 66 : 49)),
      );
      table.setPageSize(size);
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [table, images]);
  return (
    <section className="data-panel" ref={root} aria-label={title}>
      <div className="table-tools">
        <div className="search-field">
          <Search size={15} />
          <Input
            aria-label="Buscar na tabela"
            placeholder="Buscar por nome…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Columns3 />
                Colunas
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllLeafColumns()
                .filter((c) => c.id !== "name")
                .map((c) => (
                  <DropdownMenuCheckboxItem
                    key={c.id}
                    checked={c.getIsVisible()}
                    onCheckedChange={(v) => c.toggleVisibility(v)}
                  >
                    {String(c.columnDef.header)}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportCsv(table.getFilteredRowModel().rows.map((r) => r.original))
            }
          >
            <Download />
            CSV
          </Button>
        </div>
      </div>
      <div className="table-viewport">
        <table>
          <thead>
            {table.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => (
                  <th
                    key={h.id}
                    scope="col"
                    aria-sort={
                      h.column.getIsSorted() === "asc"
                        ? "ascending"
                        : h.column.getIsSorted() === "desc"
                          ? "descending"
                          : "none"
                    }
                  >
                    <button onClick={h.column.getToggleSortingHandler()}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      <ArrowDownUp size={11} />
                    </button>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((r) => (
                <tr key={r.id}>
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className="empty-cell">
                  Nenhum registro para os filtros selecionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="table-pagination">
        <span>
          {integer(table.getFilteredRowModel().rows.length)} registros
        </span>
        <span>
          Página {table.getState().pagination.pageIndex + 1} de{" "}
          {Math.max(1, table.getPageCount())}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Página anterior"
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Próxima página"
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          <ChevronRight />
        </Button>
      </footer>
    </section>
  );
}
