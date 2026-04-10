import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables, Enums } from "@/integrations/supabase/types";
import { toast } from "@/hooks/use-toast";

type PdiProfile = Tables<"pdi_profiles">;
type PdiRole = Enums<"pdi_role">;

export interface UsuarioComRole extends PdiProfile {
  role: PdiRole | null;
  colaborador_id: string | null;
  colaborador_nome: string | null;
}

export const useUsuarios = () => {
  const qc = useQueryClient();

  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ["usuarios-gestao"],
    queryFn: async (): Promise<UsuarioComRole[]> => {
      const [profilesRes, rolesRes, colabRes] = await Promise.all([
        supabase.from("pdi_profiles").select("*").order("nome"),
        supabase.from("pdi_roles").select("*"),
        supabase.from("pdi_colaboradores").select("id, nome, user_id").not("user_id", "is", null),
      ]);

      if (profilesRes.error) throw profilesRes.error;
      if (rolesRes.error) throw rolesRes.error;
      if (colabRes.error) throw colabRes.error;

      const rolesMap = new Map<string, PdiRole>();
      for (const r of rolesRes.data) {
        rolesMap.set(r.user_id, r.role);
      }

      const colabMap = new Map<string, { id: string; nome: string }>();
      for (const c of colabRes.data) {
        if (c.user_id) colabMap.set(c.user_id, { id: c.id, nome: c.nome });
      }

      return profilesRes.data.map((p) => ({
        ...p,
        role: rolesMap.get(p.id) ?? null,
        colaborador_id: colabMap.get(p.id)?.id ?? null,
        colaborador_nome: colabMap.get(p.id)?.nome ?? null,
      }));
    },
  });

  // Colaboradores sem vínculo (user_id IS NULL) para o select de vinculação
  const { data: colaboradoresSemVinculo = [] } = useQuery({
    queryKey: ["colaboradores-sem-vinculo"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdi_colaboradores")
        .select("id, nome, cargo")
        .is("user_id", null)
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data;
    },
  });

  const updateRole = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: PdiRole }) => {
      await supabase.from("pdi_roles").delete().eq("user_id", userId);
      const { error } = await supabase.from("pdi_roles").insert({ user_id: userId, role: newRole });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["usuarios-gestao"] });
      toast({ title: "Role atualizada com sucesso!" });
    },
    onError: (e: Error) => {
      toast({ title: "Erro ao atualizar role", description: e.message, variant: "destructive" });
    },
  });

  const toggleAtivo = useMutation({
    mutationFn: async ({ userId, ativo }: { userId: string; ativo: boolean }) => {
      const { error } = await supabase.from("pdi_profiles").update({ ativo }).eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["usuarios-gestao"] });
      toast({ title: "Status atualizado!" });
    },
    onError: (e: Error) => {
      toast({ title: "Erro ao atualizar status", description: e.message, variant: "destructive" });
    },
  });

  const vincularColaborador = useMutation({
    mutationFn: async ({ colaboradorId, userId }: { colaboradorId: string; userId: string }) => {
      const { error } = await supabase
        .from("pdi_colaboradores")
        .update({ user_id: userId })
        .eq("id", colaboradorId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["usuarios-gestao"] });
      qc.invalidateQueries({ queryKey: ["colaboradores-sem-vinculo"] });
      qc.invalidateQueries({ queryKey: ["pdi_colaboradores"] });
      toast({ title: "Colaborador vinculado com sucesso!" });
    },
    onError: (e: Error) => {
      toast({ title: "Erro ao vincular colaborador", description: e.message, variant: "destructive" });
    },
  });

  return { usuarios, isLoading, updateRole, toggleAtivo, colaboradoresSemVinculo, vincularColaborador };
};
