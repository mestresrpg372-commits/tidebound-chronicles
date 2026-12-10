import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Anchor, ArrowLeft, BookOpen, Crown, Globe2, RefreshCw, ScrollText, Shield, Ship, Users, Waves } from "lucide-react";
import { meQuery, roomQuery, roomMembersQuery, roomAuditQuery, ROOM_STATUS_LABEL } from "@/lib/rpg-queries";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sala/$roomId")({
  head: () => ({
    meta: [
      { title: "Sala da campanha — Grand Line RPG" },
      { name: "description", content: "Espaço de campanha do Grand Line RPG." },
    ],
  }),
  component: CampaignRoom,
});

function CampaignRoom() {
  const navigate = useNavigate();
  const { roomId } = useParams({ from: "/sala/$roomId" });
  const me = useQuery(meQuery);
  const room = useQuery({ ...roomQuery(roomId), enabled: !!me.data });
  const membership = useQuery({
    queryKey: ["room", roomId, "access", me.data?.id],
    enabled: !!me.data && !!room.data,
    queryFn: async () => {
      const [{ data: master, error: masterError }, { data: member, error: memberError }] = await Promise.all([
        supabase.rpc("is_room_master", { _room: roomId }),
        supabase.rpc("is_room_member", { _room: roomId }),
      ]);
      if (masterError) throw masterError;
      if (memberError) throw memberError;
      return { isMaster: !!master, isMember: !!member };
    },
  });
  const members = useQuery({
    ...roomMembersQuery(roomId),
    enabled: !!membership.data && (membership.data.isMaster || membership.data.isMember),
  });
  const audit = useQuery({
    ...roomAuditQuery(roomId),
    enabled: !!membership.data && (membership.data.isMaster || membership.data.isMember),
  });

  async function refreshRoom() {
    await Promise.all([room.refetch(), membership.refetch(), members.refetch(), audit.refetch()]);
  }

  useEffect(() => {
    if (!me.isLoading && !me.data) navigate({ to: "/auth", replace: true });
  }, [me.isLoading, me.data, navigate]);

  if (me.isLoading || room.isLoading || (room.data && membership.isLoading)) {
    return <div className="grid min-h-screen place-items-center bg-background text-muted-foreground"><div className="text-center"><Waves className="mx-auto mb-3 size-8 animate-pulse text-primary" /><p>Carregando a sala...</p></div></div>;
  }

  const canEnter = !!membership.data && (membership.data.isMaster || membership.data.isMember);
  if (!room.data || !canEnter) {
    return <main className="grid min-h-screen place-items-center bg-background px-5"><div className="max-w-md text-center"><Shield className="mx-auto size-10 text-primary" /><h1 className="mt-4 font-display text-2xl font-bold">Sala indisponível</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Esta campanha não existe, não está acessível para sua conta ou você ainda não faz parte dela.</p><Button asChild className="mt-6"><Link to="/painel"><ArrowLeft className="mr-2 size-4" />Voltar ao painel</Link></Button></div></main>;
  }

  const isMaster = membership.data.isMaster;
  const status = room.data.status;
  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <Link to="/painel" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-4" />Painel</Link>
          <div className="flex items-center gap-2"><Button type="button" variant="outline" size="sm" onClick={refreshRoom} disabled={room.isFetching || membership.isFetching || members.isFetching || audit.isFetching} className="gap-2"><RefreshCw className={`size-3.5 ${(room.isFetching || membership.isFetching || members.isFetching || audit.isFetching) ? "animate-spin" : ""}`} />Atualizar</Button><div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs text-primary">{isMaster ? <Crown className="size-3.5" /> : <CompassIcon />} {isMaster ? "Comando do Mestre" : "Área do aventureiro"}</div></div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
        <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-[oklch(0.25_0.06_230)] via-card to-[oklch(0.18_0.04_250)] p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-10 -top-16 size-64 rounded-full border border-primary/10" />
          <div className="relative max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-primary"><Anchor className="size-3.5" />Grand Line RPG · Campanha</div>
            <h1 className="font-display text-3xl font-bold sm:text-5xl">{room.data.name}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">{room.data.description || "Uma nova jornada começa neste mar."}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-border bg-background/50 px-3 py-1.5 text-xs">{ROOM_STATUS_LABEL[status] ?? status}</span>
              <span className="text-xs text-muted-foreground">Criada em {new Date(room.data.created_at).toLocaleDateString("pt-BR")}</span>
            </div>
          </div>
        </section>

        {status !== "active" && <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm leading-6 text-amber-200">{status === "paused" ? "Esta campanha está pausada pelo Mestre. As informações continuam disponíveis, mas a jornada está temporariamente suspensa." : "Esta campanha foi encerrada pelo Mestre. O conteúdo permanece disponível para consulta."}</div>}

        <section className="grid gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3"><div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><ScrollText className="size-5" /></div><div><h2 className="font-display text-lg font-bold">Regras da campanha</h2><p className="text-xs text-muted-foreground">Orientações definidas pelo Mestre</p></div></div>
            <p className="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{room.data.rules?.trim() || "O Mestre ainda não registrou regras específicas para esta campanha."}</p>
          </article>
          <article className="rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3"><div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Users className="size-5" /></div><div><h2 className="font-display text-lg font-bold">Tripulação</h2><p className="text-xs text-muted-foreground">Participantes desta campanha</p></div></div>
            {members.isLoading ? <p className="text-sm text-muted-foreground">Carregando participantes...</p> : members.isError ? <p className="text-sm leading-6 text-destructive">Não foi possível carregar os participantes. Use Atualizar para tentar novamente.</p> : (members.data ?? []).length === 0 ? <p className="text-sm leading-6 text-muted-foreground">Nenhum participante adicional foi registrado nesta sala.</p> : <div className="space-y-3">{members.data!.map((member) => <div key={member.user_id} className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.profiles?.display_name || "Aventureiro"}</p><p className="text-xs text-muted-foreground">{member.status === "active" ? "Participante ativo" : "Acesso suspenso"}</p></div><span className="text-xs text-muted-foreground">{new Date(member.joined_at).toLocaleDateString("pt-BR")}</span></div>)}</div>}
          </article>
        </section>

        <section className="space-y-4">
          <div><h2 className="font-display text-xl font-bold">Registro da campanha</h2><p className="mt-1 text-sm text-muted-foreground">Histórico das alterações registradas no sistema.</p></div>
          <div className="rounded-xl border border-border bg-card p-5">
            {audit.isLoading ? <p className="text-sm text-muted-foreground">Carregando histórico...</p> : audit.isError ? <p className="text-sm leading-6 text-destructive">Não foi possível carregar o histórico. Use Atualizar para tentar novamente.</p> : (audit.data ?? []).length === 0 ? <p className="text-sm leading-6 text-muted-foreground">Ainda não há acontecimentos registrados no histórico desta sala.</p> : <div className="space-y-3">{audit.data!.map((entry) => <div key={entry.id} className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3 last:border-0 last:pb-0"><div className="min-w-0"><p className="text-sm font-medium">{formatAuditAction(entry.action)}</p><p className="mt-1 text-xs text-muted-foreground">{entry.entity}</p></div><time className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString("pt-BR")}</time></div>)}</div>}
          </div>
        </section>

        <section className="space-y-4">
          <div><h2 className="font-display text-xl font-bold">Centro da jornada</h2><p className="mt-1 text-sm text-muted-foreground">Os módulos serão liberados conforme os sistemas da campanha forem conectados.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <ModuleCard icon={BookOpen} title="Crônicas" description="Registro dos acontecimentos oficiais e decisões do Mestre." status="Estrutura inicial" />
            <ModuleCard icon={Globe2} title="Mapa e navegação" description="Ilhas, regiões e rotas marítimas desta campanha." status="Em desenvolvimento" />
            <ModuleCard icon={Shield} title="Personagens" description="Fichas, aprovação e progressão dos aventureiros." status="Aguardando estrutura de dados" />
          </div>
        </section>

        {isMaster && <div className="rounded-xl border border-primary/20 bg-primary/5 p-5"><div className="flex items-start gap-3"><Crown className="mt-1 size-5 shrink-0 text-primary" /><div><h3 className="font-semibold">Autoridade do Mestre</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">As informações oficiais desta campanha dependem das decisões do Mestre. O controle de participantes, convites e estado da sala permanece disponível no painel principal.</p><Button asChild variant="outline" className="mt-4"><Link to="/painel">Abrir gestão da campanha</Link></Button></div></div></div>}
      </div>
    </main>
  );
}

function formatAuditAction(action: string) {
  const labels: Record<string, string> = {
    room_created: "Campanha criada",
    invite_created: "Convite registrado",
    invite_revoked: "Convite cancelado",
    invite_accepted: "Convite aceito",
    invite_declined: "Convite recusado",
    room_status_updated: "Estado da campanha atualizado",
    member_suspended: "Acesso de participante suspenso",
    member_reactivated: "Acesso de participante reativado",
  };
  return labels[action] ?? action.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

function ModuleCard({ icon: Icon, title, description, status }: { icon: typeof Ship; title: string; description: string; status: string }) {
  return <article className="rounded-xl border border-border bg-card/70 p-5"><div className="mb-3 grid size-9 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-[18px]" /></div><h3 className="font-display font-semibold">{title}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{description}</p><span className="mt-4 inline-flex rounded-full border border-border px-2.5 py-1 text-[10px] text-muted-foreground">{status}</span></article>;
}

function CompassIcon() {
  return <Ship className="size-3.5" />;
}
