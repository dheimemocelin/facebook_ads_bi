import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Bell,
  ChartNoAxesCombined,
  ChevronRight,
  ChevronsUpDown,
  Check,
  Command,
  FileChartColumn,
  Fullscreen,
  House,
  Image,
  Layers,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  Users,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "./ui/sidebar";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "./ui/command";
import { api, type User } from "@/lib/data";

export const routes = [
  { id: "overview", label: "📊 Visão geral", icon: House },
  { id: "campaigns", label: "Campanhas", icon: ChartNoAxesCombined },
  { id: "adsets", label: "Conjuntos", icon: Layers },
  { id: "ads", label: "Anúncios", icon: Target },
  { id: "creatives", label: "Criativos", icon: Image },
  { id: "audiences", label: "Públicos", icon: Users },
  { id: "conversions", label: "Leads e conversas", icon: MessageSquare },
  { id: "reports", label: "Relatórios", icon: FileChartColumn },
  { id: "alerts", label: "Central de alertas", icon: Bell },
  { id: "assistant", label: "Assistente IA", icon: Command },
  { id: "users", label: "Usuários", icon: ShieldCheck },
  { id: "settings", label: "Configurações", icon: Settings },
];
export const roleName = (role: string) =>
  ({
    admin: "Administrador",
    manager: "Gestor de tráfego",
    viewer: "Visualizador",
  })[role] || role;
export type Notice = { title: string; description: string };
export function useMode() {
  const [mode, setMode] = useState(
    () => localStorage.getItem("meta-bi-mode") || "dark",
  );
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.classList.toggle(
        "dark",
        mode === "dark" || (mode === "system" && query.matches),
      );
      document.documentElement.dataset.theme = "vercel";
    };
    apply();
    localStorage.setItem("meta-bi-mode", mode);
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [mode]);
  return [mode, setMode] as const;
}
function canNavigate(id: string, user: User | null) {
  if (id === "users") return user?.role === "admin";
  return (
    user?.role === "admin" ||
    !user?.tabs ||
    user.tabs.includes(id) ||
    ["assistant", "creatives"].includes(id)
  );
}
function Navigation({
  page,
  navigate,
  user,
}: {
  page: string;
  navigate: (p: string) => void;
  user: User | null;
}) {
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" onClick={() => navigate("overview")}>
              <div className="brand-mark">
                <ChartNoAxesCombined size={18} />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="font-semibold">Meta BI</span>
                <span className="text-xs text-muted-foreground">
                  Central de decisão
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {[
          { label: "Operação", items: routes.slice(0, 7) },
          { label: "Inteligência", items: routes.slice(7, 10) },
          { label: "Workspace", items: routes.slice(10) },
        ].map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items
                .filter((r) => canNavigate(r.id, user))
                .map((r) => (
                  <SidebarMenuItem key={r.id}>
                    <SidebarMenuButton
                      isActive={page === r.id}
                      tooltip={r.label}
                      onClick={() => {
                        navigate(r.id);
                        setOpenMobile(false);
                      }}
                    >
                      <r.icon />
                      <span>{r.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg">
                  <span className="profile-avatar">
                    {user?.username.slice(0, 2).toUpperCase() || "—"}
                  </span>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">
                      {user?.username || "Carregando…"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {user ? roleName(user.role) : "Sessão autenticada"}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="start"
                className="min-w-56"
              >
                <DropdownMenuLabel>{user?.username}</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => navigate("settings")}>
                  <Settings />
                  Minha conta
                </DropdownMenuItem>
                {user?.role === "admin" && (
                  <DropdownMenuItem onClick={() => navigate("users")}>
                    <Users />
                    Gerenciar usuários
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => location.assign("/web/classic.html")}
                >
                  <FileChartColumn />
                  BI clássico
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await api("/api/auth/logout", {});
                    location.replace("/web/login.html");
                  }}
                >
                  <LogOut />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
export default function DashboardShell({
  page,
  navigate,
  user,
  mode,
  setMode,
  notices,
  children,
  footer,
}: {
  page: string;
  navigate: (p: string) => void;
  user: User | null;
  mode: string;
  setMode: (m: string) => void;
  notices: Notice[];
  children: ReactNode;
  footer: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const label = routes.find((r) => r.id === page)?.label || "Visão geral";
  return (
    <SidebarProvider className="app-frame">
      <Navigation page={page} navigate={navigate} user={user} />
      <SidebarInset className="dashboard-inset">
        <header className="app-header">
          <div className="header-location">
            <SidebarTrigger />
            <Separator orientation="vertical" className="h-4" />
            <span className="text-muted-foreground">Workspace</span>
            <ChevronRight size={13} />
            <span>{label}</span>
          </div>
          <div className="header-actions">
            <Button
              variant="outline"
              size="sm"
              className="command-trigger"
              onClick={() => setOpen(true)}
            >
              <Search size={14} />
              <span>Buscar…</span>
              <kbd>⌘ K</kbd>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Tela cheia"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen().catch(() => {})
              }
            >
              <Fullscreen />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Alterar tema"
                >
                  {mode === "light" ? <Sun /> : <Moon />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Aparência</DropdownMenuLabel>
                {[
                  { value: "light", title: "Claro", icon: Sun },
                  { value: "dark", title: "Escuro", icon: Moon },
                  { value: "system", title: "Sistema", icon: Monitor },
                ].map((item) => (
                  <DropdownMenuItem
                    key={item.value}
                    onClick={() => setMode(item.value)}
                  >
                    <item.icon />
                    {item.title}
                    {mode === item.value && <Check className="ml-auto size-3" aria-hidden="true" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="notification-trigger"
                  aria-label={`Notificações: ${notices.length}`}
                >
                  <Bell />
                  {notices.length > 0 && <i />}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="notification-panel">
                <h2>Notificações da operação</h2>
                {notices.length ? (
                  notices.map((n, i) => (
                    <article key={i}>
                      <Activity size={16} />
                      <div>
                        <strong>{n.title}</strong>
                        <p>{n.description}</p>
                      </div>
                    </article>
                  ))
                ) : (
                  <p>Nenhum alerta para este período.</p>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate("alerts")}
                >
                  Abrir central de alertas
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </header>
        {children}
        <footer className="app-footer">{footer}</footer>
      </SidebarInset>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Buscar no Meta BI"
        description="Navegue pelas áreas da operação"
      >
        <CommandInput placeholder="Qual área você quer abrir?" />
        <CommandList>
          <CommandEmpty>Nenhuma área encontrada.</CommandEmpty>
          <CommandGroup heading="Navegar">
            {routes
              .filter((r) => canNavigate(r.id, user))
              .map((r) => (
                <CommandItem
                  key={r.id}
                  onSelect={() => {
                    navigate(r.id);
                    setOpen(false);
                  }}
                >
                  <r.icon />
                  {r.label}
                </CommandItem>
              ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </SidebarProvider>
  );
}
