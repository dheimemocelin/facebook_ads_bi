import { useEffect, useState } from "react";
import { Plus, Users, ShieldCheck, KeyRound } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "./ui/sheet";
import { api, type User } from "@/lib/data";
import { roleName } from "./dashboard-shell";
export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState("");
  const [password, setPassword] = useState("");
  const load = () => api("/api/admin/users").then((d) => setUsers(d.users));
  useEffect(() => {
    load().catch((e) => setStatus(e.message));
  }, []);
  async function action(payload: unknown) {
    setBusy(true);
    setStatus("");
    try {
      await api("/api/admin/users", payload);
      await load();
      setOpen(false);
      setReset("");
      setPassword("");
      setStatus("Alteração salva.");
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="users-page">
      <div className="panel-heading">
        <div>
          <h2>Equipe e permissões</h2>
          <p>{users.length} usuários cadastrados.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          Adicionar usuário
        </Button>
      </div>
      <div className="users-grid">
        {users.map((u) => (
          <article key={u.username} className="user-row">
            <span className="profile-avatar">
              <Users size={18} />
            </span>
            <div>
              <strong>{u.username}</strong>
              <small>{roleName(u.role)}</small>
            </div>
            <span className={"access-state " + (u.active ? "" : "inactive")}>
              {u.active ? "Ativo" : "Desativado"}
            </span>
            {u.builtin ? (
              <span className="text-muted-foreground text-xs flex gap-2">
                <ShieldCheck size={15} />
                Principal
              </span>
            ) : (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReset(u.username);
                    setOpen(true);
                  }}
                >
                  <KeyRound />
                  Redefinir senha
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    action({ action: "toggle", username: u.username })
                  }
                >
                  {u.active ? "Desativar" : "Reativar"}
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
      <p role="status" className="form-status">
        {status}
      </p>
      <p className="small-note">
        Os usuários compartilham os dados da operação. Apenas o administrador
        pode gerenciar acessos.
      </p>
      <Sheet
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) {
            setReset("");
            setPassword("");
          }
        }}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {reset ? "Redefinir senha" : "Adicionar usuário"}
            </SheetTitle>
            <SheetDescription>
              {reset
                ? `Nova senha para ${reset}. As sessões anteriores serão encerradas.`
                : "Crie um acesso individual para sua equipe."}
            </SheetDescription>
          </SheetHeader>
          <form
            className="user-form"
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              action(
                reset
                  ? { action: "reset", username: reset, password }
                  : { action: "create", ...values },
              );
            }}
          >
            {!reset && (
              <>
                <label>
                  Nome de usuário
                  <Input
                    name="username"
                    pattern="[A-Za-z0-9._@-]{3,64}"
                    minLength={3}
                    maxLength={64}
                    required
                    autoComplete="off"
                    placeholder="nome.sobrenome"
                  />
                </label>
                <label>
                  Perfil
                  <select name="role" className="native-select">
                    <option value="viewer">Visualizador</option>
                    <option value="manager">Gestor de tráfego</option>
                  </select>
                </label>
              </>
            )}
            <label>
              {reset ? "Nova senha" : "Senha inicial"}
              <Input
                name="password"
                type="password"
                minLength={12}
                maxLength={1024}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <p className="small-note">Use pelo menos 12 caracteres.</p>
            <Button type="submit" disabled={busy}>
              {busy ? "Salvando…" : "Salvar"}
            </Button>
            <p role="status" className="form-status">
              {status}
            </p>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
