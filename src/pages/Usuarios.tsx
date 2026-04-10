import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { User, Key, Eye, EyeOff, Search, Shield, UserPlus, Link, Unlink } from "lucide-react";
import { useUsuarios } from "@/hooks/useUsuarios";
import type { Enums } from "@/integrations/supabase/types";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

type PdiRole = Enums<"pdi_role">;

const ROLE_LABELS: Record<PdiRole, string> = {
  admin_geral: "Admin Geral",
  admin_ceo: "Admin CEO",
  admin_diretor: "Admin Diretor",
  gerente: "Gerente",
};

const Usuarios = () => {
  const { user, profile, isAdmin } = useAuth();
  const { usuarios, isLoading, updateRole, toggleAtivo, colaboradoresSemVinculo, vincularColaborador } = useUsuarios();
  const queryClient = useQueryClient();

  // Password dialog state
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  // Create user dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newNome, setNewNome] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  // Link collaborator dialog state
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUserId, setLinkUserId] = useState("");
  const [linkUserName, setLinkUserName] = useState("");
  const [selectedColaboradorId, setSelectedColaboradorId] = useState("");

  // Search filter
  const [search, setSearch] = useState("");

  const provider = user?.app_metadata?.provider ?? "email";

  const handleSubmit = async () => {
    if (password.length < 6) {
      toast({ title: "A senha deve ter no mínimo 6 caracteres", variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      toast({ title: "As senhas não coincidem", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast({ title: "Erro ao salvar senha", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Senha salva com sucesso!" });
      setOpen(false);
      setPassword("");
      setConfirm("");
    }
  };

  const handleCreateUser = async () => {
    if (!newNome.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    if (!newEmail.trim() || !newEmail.includes("@")) {
      toast({ title: "Email inválido", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "A senha deve ter no mínimo 6 caracteres", variant: "destructive" });
      return;
    }
    setCreating(true);
    const { data, error } = await supabase.functions.invoke("create-user", {
      body: { nome: newNome.trim(), email: newEmail.trim(), password: newPassword },
    });
    setCreating(false);
    if (error || data?.error) {
      toast({
        title: "Erro ao cadastrar usuário",
        description: data?.error || error?.message || "Erro desconhecido",
        variant: "destructive",
      });
    } else {
      if (data?.vinculado) {
        toast({
          title: "Usuário cadastrado e vinculado!",
          description: `Vinculado ao colaborador${data.colaborador_cargo ? ` (${data.colaborador_cargo})` : ""} no organograma.`,
        });
      } else {
        toast({
          title: "Usuário cadastrado com sucesso!",
          description: "Vincule-o manualmente a um colaborador no Organograma.",
        });
      }
      setCreateOpen(false);
      setNewNome("");
      setNewEmail("");
      setNewPassword("");
      queryClient.invalidateQueries({ queryKey: ["usuarios-gestao"] });
    }
  };

  const handleLinkColaborador = () => {
    if (!selectedColaboradorId || !linkUserId) return;
    vincularColaborador.mutate(
      { colaboradorId: selectedColaboradorId, userId: linkUserId },
      {
        onSuccess: () => {
          setLinkOpen(false);
          setSelectedColaboradorId("");
          setLinkUserId("");
          setLinkUserName("");
        },
      }
    );
  };

  const openLinkDialog = (userId: string, userName: string) => {
    setLinkUserId(userId);
    setLinkUserName(userName);
    setSelectedColaboradorId("");
    setLinkOpen(true);
  };

  const filteredUsuarios = usuarios.filter(
    (u) =>
      u.nome.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-foreground">Gestão de Usuários</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerenciar acessos e permissões</p>
      </div>

      {/* Seção Minha Conta */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <User className="h-5 w-5" />
            Minha Conta
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Nome</span>
            <span className="font-medium">{profile?.nome ?? user?.email?.split("@")[0]}</span>
          </div>
          <div className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{user?.email}</span>
          </div>
          <div className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Provedor de login</span>
            <span className="font-medium capitalize">{provider}</span>
          </div>
          <Button variant="outline" className="mt-2" onClick={() => setOpen(true)}>
            <Key className="h-4 w-4 mr-2" />
            {provider === "google" ? "Criar senha" : "Alterar senha"}
          </Button>
        </CardContent>
      </Card>

      {/* Seção Gestão (admin_geral) */}
      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="h-5 w-5" />
              Gestão de Usuários
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome ou email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Button onClick={() => setCreateOpen(true)}>
                <UserPlus className="h-4 w-4 mr-2" />
                Cadastrar Usuário
              </Button>
            </div>

            {isLoading ? (
              <p className="text-muted-foreground text-sm">Carregando...</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Colaborador</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Cadastro</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsuarios.map((u) => {
                      const isSelf = u.id === user?.id;
                      return (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.nome}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>
                            {u.colaborador_nome ? (
                              <Badge variant="secondary" className="gap-1">
                                <Link className="h-3 w-3" />
                                {u.colaborador_nome}
                              </Badge>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1"
                                onClick={() => openLinkDialog(u.id, u.nome)}
                              >
                                <Unlink className="h-3 w-3" />
                                Vincular
                              </Button>
                            )}
                          </TableCell>
                          <TableCell>
                            {isSelf ? (
                              <Badge variant="secondary">{u.role ? ROLE_LABELS[u.role] : "Sem role"}</Badge>
                            ) : (
                              <Select
                                value={u.role ?? ""}
                                onValueChange={(val) =>
                                  updateRole.mutate({ userId: u.id, newRole: val as PdiRole })
                                }
                              >
                                <SelectTrigger className="w-[160px] h-8">
                                  <SelectValue placeholder="Sem role" />
                                </SelectTrigger>
                                <SelectContent>
                                  {(Object.keys(ROLE_LABELS) as PdiRole[]).map((r) => (
                                    <SelectItem key={r} value={r}>
                                      {ROLE_LABELS[r]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          </TableCell>
                          <TableCell>
                            {isSelf ? (
                              <Badge variant={u.ativo ? "default" : "destructive"}>
                                {u.ativo ? "Ativo" : "Inativo"}
                              </Badge>
                            ) : (
                              <Switch
                                checked={u.ativo}
                                onCheckedChange={(checked) =>
                                  toggleAtivo.mutate({ userId: u.id, ativo: checked })
                                }
                              />
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {format(new Date(u.created_at), "dd/MM/yyyy")}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {filteredUsuarios.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground">
                          Nenhum usuário encontrado
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Password Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setPassword(""); setConfirm(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{provider === "google" ? "Criar senha" : "Alterar senha"}</DialogTitle>
            <DialogDescription>
              {provider === "google"
                ? "Crie uma senha para também poder acessar com email e senha."
                : "Digite sua nova senha abaixo."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  maxLength={72}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword((p) => !p)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar senha</Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirm ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repita a senha"
                  maxLength={72}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowConfirm((p) => !p)}
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSubmit} disabled={loading || !password || !confirm}>
              {loading ? "Salvando..." : "Salvar senha"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={createOpen} onOpenChange={(v) => { setCreateOpen(v); if (!v) { setNewNome(""); setNewEmail(""); setNewPassword(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cadastrar Novo Usuário</DialogTitle>
            <DialogDescription>
              O usuário receberá acesso com a role "Gerente" e poderá alterar sua senha após o primeiro login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="create-nome">Nome completo</Label>
              <Input
                id="create-nome"
                value={newNome}
                onChange={(e) => setNewNome(e.target.value)}
                placeholder="Nome do usuário"
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-email">Email</Label>
              <Input
                id="create-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="email@exemplo.com"
                maxLength={255}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="create-password">Senha inicial</Label>
              <div className="relative">
                <Input
                  id="create-password"
                  type={showNewPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  maxLength={72}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowNewPassword((p) => !p)}
                  tabIndex={-1}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCreateUser} disabled={creating || !newNome || !newEmail || !newPassword}>
              {creating ? "Cadastrando..." : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link Collaborator Dialog */}
      <Dialog open={linkOpen} onOpenChange={(v) => { setLinkOpen(v); if (!v) { setSelectedColaboradorId(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vincular Colaborador</DialogTitle>
            <DialogDescription>
              Vincule o usuário <strong>{linkUserName}</strong> a um colaborador do organograma.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {colaboradoresSemVinculo.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todos os colaboradores já estão vinculados a um usuário.
              </p>
            ) : (
              <div className="space-y-2">
                <Label>Colaborador</Label>
                <Select value={selectedColaboradorId} onValueChange={setSelectedColaboradorId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um colaborador..." />
                  </SelectTrigger>
                  <SelectContent>
                    {colaboradoresSemVinculo.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nome}{c.cargo ? ` — ${c.cargo}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleLinkColaborador}
              disabled={!selectedColaboradorId || vincularColaborador.isPending}
            >
              {vincularColaborador.isPending ? "Vinculando..." : "Vincular"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Usuarios;
