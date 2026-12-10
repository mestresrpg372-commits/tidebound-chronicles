import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  Anchor, Bell, BookOpen, Compass, Crown, DoorOpen, Globe2, LogOut,
  Menu, Plus, Search, Shield, Ship, Sparkles, Users, X, Waves,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { meQuery, myInvitesQuery, roomsQuery, roomQuery, roomMembersQuery, roomInvitesQuery, ROOM_STATUS_LABEL, INVITE_STATUS_LABEL } from "@/lib/rpg-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/painel")({
  head: () => ({
    meta: [
      { title: "Painel — Grand Line RPG" },
      { name: "description", content: "Centro de comando das campanhas do Grand Line RPG." },
    ],
  }),
  component: Dashboard,
});

type Section = "overview" | "campaigns" | "invites" | "players" | "world";

const statusStyle: Record<string, string> = {
  active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  paused: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  ended: "border-border bg-muted text-muted-foreground",
};

function Dashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState("");
  const [manageRoomId, setManageRoomId] = useState("");
  const [roomName, setRoomName] = useState("");
  const [roomDescription, setRoomDescription] = useState("");
  const [roomRules, setRoomRules] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [search, setSearch] = useState("");

  const me = useQuery(meQuery);
  const isMaster = !!me.data?.isMaster;
  const rooms = useQuery({ ...roomsQuery, enabled: !!me.data });
  const invites = useQuery({ ...myInvitesQuery, enabled: !!me.data && !isMaster });
  const managedRoom = useQuery({ ...roomQuery(manageRoomId), enabled: !!manageRoomId && isMaster });
  const managedMembers = useQuery({ ...roomMembersQuery(manageRoomId), enabled: !!manageRoomId && isMaster });
  const managedInvites = useQuery({ ...roomInvitesQuery(manageRoomId), enabled: !!manageRoomId && isMaster });
  const roomList = rooms.data ?? [];
  const pendingInvites = (invites.data ?? []).filter((invite) => invite.status === "pending");
  const visibleRooms = useMemo(
    () => roomList.filter((room) => room.name.toLowerCase().includes(search.toLowerCase())),
    [roomList, search],
  );

  const createRoom = useMutation({
    mutationFn: async () => {
      if (!me.data?.id) throw new Error("Sua sessão não foi encontrada.");
      const { error } = await supabase.from("rooms").insert({
        name: roomName.trim(),
        description: roomDescription.trim(),
        rules: roomRules.trim(),
        master_id: me.data.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Campanha criada.");
      setRoomName(""); setRoomDescription(""); setRoomRules(""); setShowCreate(false);
      await queryClient.invalidateQueries({ queryKey: ["rooms"] });
    },
    onError: (error) => toast.error(error.message || "Não foi possível criar a campanha."),
  });

  const createInvite = useMutation({
    mutationFn: async () => {
      if (!me.data?.id || !selectedRoom) throw new Error("Selecione uma campanha.");
      const { error } = await supabase.from("room_invites").insert({
        room_id: selectedRoom,
        email: inviteEmail.trim().toLowerCase(),
        invited_by: me.data.id,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Convite registrado na campanha.");
      setInviteEmail(""); setShowInvite(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["room", selectedRoom, "invites"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Não foi possível registrar o convite."),
  });

  const updateRoomStatus = useMutation({
    mutationFn: async (status: "active" | "paused" | "ended") => {
      if (!manageRoomId) throw new Error("Selecione uma campanha.");
      const { error } = await supabase.from("rooms").update({ status }).eq("id", manageRoomId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Estado da campanha atualizado.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
        queryClient.invalidateQueries({ queryKey: ["room", manageRoomId] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Não foi possível atualizar a campanha."),
  });

  const revokeInvite = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.from("room_invites").update({ status: "revoked" }).eq("id", inviteId).eq("room_id", manageRoomId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Convite cancelado.");
      await queryClient.invalidateQueries({ queryKey: ["room", manageRoomId, "invites"] });
    },
    onError: (error) => toast.error(error.message || "Não foi possível cancelar o convite."),
  });

  const respondInvite = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      const { error } = await supabase.rpc("respond_invite", { _invite: id, _accept: accept });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Resposta ao convite salva.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["my-invites"] }),
        queryClient.invalidateQueries({ queryKey: ["rooms"] }),
      ]);
    },
    onError: (error) => toast.error(error.message || "Não foi possível responder ao convite."),
  });

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) { toast.error(error.message); return; }
    await queryClient.clear();
    navigate({ to: "/auth", replace: true });
  }

  useEffect(() => {
    if (!me.isLoading && !me.data) navigate({ to: "/auth", replace: true });
  }, [me.isLoading, me.data, navigate]);

  if (me.isLoading || !me.data) return <div className="grid min-h-screen place-items-center bg-background text-muted-foreground"><div className="text-center"><Waves className="mx-auto mb-3 size-8 animate-pulse text-primary" /><p>Preparando sua jornada...</p></div></div>;

  const navItems = isMaster
    ? [
        { id: "overview" as const, label: "Visão geral", icon: Compass },
        { id: "campaigns" as const, label: "Campanhas", icon: Ship },
        { id: "players" as const, label: "Jogadores", icon: Users },
        { id: "world" as const, label: "Mundo", icon: Globe2 },
      ]
    : [
        { id: "overview" as const, label: "Minha jornada", icon: Compass },
        { id: "campaigns" as const, label: "Minhas campanhas", icon: Ship },
        { id: "invites" as const, label: "Convites para sala", icon: Bell },
      ];

  const displayName = me.data.profile?.display_name || me.data.email.split("@")[0];

  return (
    <div className="min-h-screen bg-sea text-foreground">
      <div className="flex min-h-screen">
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-[oklch(0.13_0.03_246)] transition-transform duration-200 lg:static lg:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-20 items-center gap-3 border-b border-border px-6">
            <div className="grid size-10 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-primary"><Anchor className="size-5" /></div>
            <div><p className="font-display text-base font-bold tracking-wide">TIDEBOUND</p><p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">Chronicles</p></div>
            <button className="ml-auto rounded-lg p-2 text-muted-foreground lg:hidden" onClick={() => setMobileNav(false)} aria-label="Fechar menu"><X className="size-5" /></button>
          </div>
          <div className="px-5 py-6">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="mb-2 flex items-center gap-2 text-primary">{isMaster ? <Crown className="size-4" /> : <Compass className="size-4" />}<span className="text-[10px] font-semibold uppercase tracking-[0.2em]">{isMaster ? "Comando do Mestre" : "Área do aventureiro"}</span></div>
              <p className="truncate text-sm font-semibold">{displayName}</p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{me.data.email}</p>
            </div>
          </div>
          <nav className="flex-1 space-y-1 px-3">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Navegação</p>
            {navItems.map((item) => (
              <button key={item.id} onClick={() => { setSection(item.id); setMobileNav(false); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm transition-colors ${section === item.id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"}`}>
                <item.icon className="size-[18px]" />{item.label}
                {item.id === "invites" && pendingInvites.length > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">{pendingInvites.length}</span>}
              </button>
            ))}
            {isMaster && <button onClick={() => { setShowCreate(true); setMobileNav(false); }} className="mt-3 flex w-full items-center gap-3 rounded-lg border border-dashed border-primary/30 px-3 py-3 text-left text-sm text-primary transition-colors hover:bg-primary/10"><Plus className="size-[18px]" />Criar nova sala</button>}
          </nav>
          <div className="border-t border-border p-4">
            <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"><LogOut className="size-[18px]" />Sair da conta</button>
            <p className="px-3 pt-3 text-[10px] text-muted-foreground/60">GRAND LINE RPG · NOVA ERA</p>
          </div>
        </aside>

        {mobileNav && <button aria-label="Fechar menu" className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileNav(false)} />}
        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-8">
            <div className="flex items-center gap-3">
              <button className="rounded-lg border border-border p-2 lg:hidden" onClick={() => setMobileNav(true)} aria-label="Abrir menu"><Menu className="size-5" /></button>
              <div><p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">Grand Line RPG</p><h1 className="font-display text-lg font-bold sm:text-xl">{navItems.find((item) => item.id === section)?.label ?? "Painel"}</h1></div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground sm:inline-flex"><span className="mr-2 size-2 self-center rounded-full bg-emerald-400" />Sessão ativa</span>
              <div className="grid size-9 place-items-center rounded-full border border-primary/30 bg-primary/10 text-sm font-bold text-primary">{(displayName ?? "?").slice(0, 1).toUpperCase()}</div>
            </div>
          </header>

          <div className="mx-auto max-w-7xl space-y-8 px-4 py-7 sm:px-8 sm:py-10">
            {section === "overview" && (
              <>
                <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-[oklch(0.25_0.06_230)] via-card to-[oklch(0.18_0.04_250)] p-6 sm:p-9">
                  <div className="pointer-events-none absolute -right-12 -top-20 size-72 rounded-full border border-primary/10" /><div className="pointer-events-none absolute -right-2 -top-10 size-52 rounded-full border border-primary/10" />
                  <div className="relative max-w-2xl"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary"><Sparkles className="size-3" />{isMaster ? "O mundo aguarda suas decisões" : "Sua próxima aventura começa aqui"}</div>
                    <h2 className="font-display text-2xl font-bold leading-tight sm:text-4xl">{isMaster ? "O leme está em suas mãos." : "O horizonte está aberto."}</h2>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">{isMaster ? "Organize suas campanhas, reúna jogadores e conduza a evolução de um mundo que responde às suas escolhas." : "Acompanhe suas campanhas, aceite convites e prepare seu personagem para histórias que ainda serão escritas."}</p>
                    <div className="mt-6 flex flex-wrap gap-3">{isMaster ? <Button onClick={() => setShowCreate(true)} className="gap-2"><Plus className="size-4" />Criar campanha</Button> : <Button onClick={() => setSection("invites")} className="gap-2">Ver convites <Bell className="size-4" /></Button>}<Button variant="outline" onClick={() => setSection("campaigns")} className="gap-2">Explorar campanhas <Compass className="size-4" /></Button></div>
                  </div>
                </section>
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <StatCard icon={Ship} label={isMaster ? "Campanhas criadas" : "Campanhas disponíveis"} value={roomList.length} detail="Salas visíveis para sua conta" />
                  <StatCard icon={Bell} label="Convites pendentes" value={isMaster ? "—" : pendingInvites.length} detail={isMaster ? "Convites aguardando resposta dos jogadores" : "Convites aguardando sua resposta"} />
                  <StatCard icon={Shield} label="Seu acesso" value={isMaster ? "Mestre" : "Jogador"} detail={isMaster ? "Autoridade administrativa" : "Acesso de participante"} />
                </section>
                <section><SectionHeading title={isMaster ? "Suas campanhas" : "Continue sua jornada"} subtitle={isMaster ? "Acesse rapidamente as salas sob sua condução." : "As campanhas das quais você participa."} action={<Button variant="ghost" size="sm" onClick={() => setSection("campaigns")}>Ver todas</Button>} /><RoomGrid rooms={roomList.slice(0, 3)} emptyTitle="O mar ainda está vazio" emptyText={isMaster ? "Crie sua primeira campanha e convide jogadores para começar." : "Quando você aceitar um convite, suas campanhas aparecerão aqui."} /></section>
              </>
            )}

            {section === "campaigns" && (
              <section className="space-y-5">
                <SectionHeading title={isMaster ? "Gerenciar campanhas" : "Minhas campanhas"} subtitle={isMaster ? "Cada sala é um mundo sob sua autoridade narrativa." : "Entre nas salas e acompanhe o estado de cada campanha."} action={isMaster ? <Button onClick={() => setShowCreate(true)} className="gap-2"><Plus className="size-4" />Nova campanha</Button> : undefined} />
                <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar campanha..." className="pl-9" /></div>
                <RoomGrid rooms={visibleRooms} emptyTitle="Nenhuma campanha encontrada" emptyText={isMaster ? "Crie uma sala para dar início a uma nova história." : "Você ainda não participa de nenhuma campanha."} />
                {isMaster && roomList.length > 0 && (
                  <div className="space-y-5 rounded-2xl border border-primary/20 bg-card/70 p-5 sm:p-6">
                    <div>
                      <h3 className="font-display text-lg font-bold">Central de gestão da campanha</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Selecione uma sala para consultar participantes, convites e controlar seu estado.</p>
                    </div>
                    <div className="max-w-md space-y-2">
                      <Label htmlFor="manage-room">Campanha selecionada</Label>
                      <select id="manage-room" value={manageRoomId} onChange={(e) => setManageRoomId(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                        <option value="">Escolha uma campanha...</option>
                        {roomList.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
                      </select>
                    </div>
                    {manageRoomId && (
                      <>
                        {managedRoom.isLoading ? <LoadingLine /> : managedRoom.data && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-4">
                            <div>
                              <p className="font-semibold">{managedRoom.data.name}</p>
                              <p className="mt-1 text-xs text-muted-foreground">Estado atual: {ROOM_STATUS_LABEL[managedRoom.data.status] ?? managedRoom.data.status}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {managedRoom.data.status !== "active" && <Button size="sm" variant="outline" disabled={updateRoomStatus.isPending} onClick={() => updateRoomStatus.mutate("active")}>Ativar</Button>}
                              {managedRoom.data.status === "active" && <Button size="sm" variant="outline" disabled={updateRoomStatus.isPending} onClick={() => updateRoomStatus.mutate("paused")}>Pausar</Button>}
                              {managedRoom.data.status !== "ended" && <Button size="sm" variant="destructive" disabled={updateRoomStatus.isPending} onClick={() => updateRoomStatus.mutate("ended")}>Encerrar</Button>}
                            </div>
                          </div>
                        )}
                        <div className="grid gap-5 xl:grid-cols-2">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between"><h4 className="font-display font-semibold">Participantes</h4><span className="text-xs text-muted-foreground">{managedMembers.data?.length ?? 0} registro(s)</span></div>
                            {managedMembers.isLoading ? <LoadingLine /> : (managedMembers.data ?? []).length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Ainda não há jogadores nesta campanha.</p> : (
                              <div className="space-y-2">{managedMembers.data!.map((member) => <div key={member.user_id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/50 px-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{member.profiles?.display_name || "Aventureiro"}</p><p className="text-xs text-muted-foreground">Entrou em {new Date(member.joined_at).toLocaleDateString("pt-BR")}</p></div><span className={`rounded-full border px-2 py-1 text-[10px] ${member.status === "active" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300"}`}>{member.status === "active" ? "Ativo" : "Suspenso"}</span></div>)}</div>
                            )}
                          </div>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between"><h4 className="font-display font-semibold">Convites enviados</h4><Button size="sm" variant="outline" onClick={() => { setSelectedRoom(manageRoomId); setShowInvite(true); }}>Novo convite</Button></div>
                            {managedInvites.isLoading ? <LoadingLine /> : (managedInvites.data ?? []).length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Nenhum convite registrado nesta campanha.</p> : (
                              <div className="space-y-2">{managedInvites.data!.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{invite.email}</p><p className="text-xs text-muted-foreground">{INVITE_STATUS_LABEL[invite.status] ?? invite.status} · {new Date(invite.created_at).toLocaleDateString("pt-BR")}</p></div>{invite.status === "pending" && <Button size="sm" variant="ghost" disabled={revokeInvite.isPending} onClick={() => revokeInvite.mutate(invite.id)}>Cancelar</Button>}</div>)}</div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </section>
            )}

            {section === "invites" && !isMaster && (
              <section className="space-y-5">
                <SectionHeading title="Convites para sala" subtitle="Convites enviados ao e-mail da sua conta. Você decide de quais campanhas participar." />
                {invites.isLoading ? <LoadingLine /> : pendingInvites.length === 0 ? <EmptyState icon={Bell} title="Nenhum convite pendente" text="Quando um Mestre convidar você para uma campanha, o convite aparecerá aqui." /> : (
                  <div className="grid gap-4 lg:grid-cols-2">{pendingInvites.map((invite) => <div key={invite.id} className="rounded-xl border border-primary/20 bg-card p-5"><div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-bold">{invite.rooms?.name ?? "Campanha"}</p><p className="mt-1 text-sm text-muted-foreground">{invite.rooms?.description || "Uma nova aventura espera por você."}</p></div><span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] uppercase tracking-wider text-primary">Convite</span></div><p className="mt-4 text-xs text-muted-foreground">Recebido em {new Date(invite.created_at).toLocaleDateString("pt-BR")}</p><div className="mt-5 flex gap-2"><Button className="flex-1" disabled={respondInvite.isPending} onClick={() => respondInvite.mutate({ id: invite.id, accept: true })}>Aceitar convite</Button><Button variant="outline" className="flex-1" disabled={respondInvite.isPending} onClick={() => respondInvite.mutate({ id: invite.id, accept: false })}>Recusar</Button></div></div>)}</div>
                )}
                {(invites.data ?? []).some((invite) => invite.status !== "pending") && <div className="space-y-3 pt-4"><h3 className="font-display text-lg font-semibold">Histórico de convites</h3>{(invites.data ?? []).filter((invite) => invite.status !== "pending").map((invite) => <div key={invite.id} className="flex items-center justify-between rounded-lg border border-border bg-card/60 px-4 py-3"><span className="text-sm">{invite.rooms?.name ?? "Campanha"}</span><span className="text-xs text-muted-foreground">{INVITE_STATUS_LABEL[invite.status] ?? invite.status}</span></div>)}</div>}
              </section>
            )}

            {section === "players" && isMaster && (
              <section className="space-y-5"><SectionHeading title="Jogadores" subtitle="Convide participantes para suas campanhas e acompanhe os acessos." action={<Button onClick={() => { setSelectedRoom(roomList[0]?.id ?? ""); setShowInvite(true); }} disabled={roomList.length === 0} className="gap-2"><Plus className="size-4" />Convidar jogador</Button>} />
                <div className="rounded-xl border border-border bg-card p-5"><div className="flex items-start gap-3"><Users className="mt-1 size-5 text-primary" /><div><h3 className="font-semibold">Convites vinculados ao e-mail</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">O convite fica associado ao endereço informado e à campanha selecionada. O envio de e-mail automático depende de um serviço de notificações configurado no backend; esta tela não afirma que um e-mail foi enviado.</p></div></div></div>
                <RoomGrid rooms={roomList} emptyTitle="Nenhuma sala criada" emptyText="Crie uma campanha antes de convidar jogadores." />
              </section>
            )}

            {section === "world" && isMaster && (
              <section className="space-y-5"><SectionHeading title="Controle do mundo" subtitle="O Mestre define o que é oficial. Os sistemas do mundo serão conectados às campanhas por etapas." /><div className="grid gap-4 md:grid-cols-2"><FeatureTile icon={Globe2} title="Geografia e exploração" text="Estrutura preparada para ilhas, arquipélagos, portos e rotas marítimas." /><FeatureTile icon={BookOpen} title="Crônicas e acontecimentos" text="O histórico oficial deverá registrar decisões e mudanças aprovadas pelo Mestre." /></div><div className="rounded-xl border border-primary/20 bg-primary/5 p-5 text-sm leading-6 text-muted-foreground">Nesta primeira entrega, o painel central prioriza campanhas, permissões e convites. Não há ainda ferramentas de edição de mapa, missões ou fichas conectadas a esta tela.</div></section>
            )}
          </div>
        </main>
      </div>

      {showCreate && <Modal title="Criar nova campanha" onClose={() => setShowCreate(false)}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); createRoom.mutate(); }}><div className="space-y-2"><Label htmlFor="room-name">Nome da campanha</Label><Input id="room-name" required maxLength={80} value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Ex.: Os Ecos do Mar Antigo" /></div><div className="space-y-2"><Label htmlFor="room-description">Descrição</Label><Textarea id="room-description" value={roomDescription} onChange={(e) => setRoomDescription(e.target.value)} placeholder="Apresente o cenário e a proposta da campanha..." rows={3} /></div><div className="space-y-2"><Label htmlFor="room-rules">Regras específicas (opcional)</Label><Textarea id="room-rules" value={roomRules} onChange={(e) => setRoomRules(e.target.value)} placeholder="Regras definidas por você para esta sala..." rows={3} /></div><div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button><Button type="submit" disabled={createRoom.isPending || !roomName.trim()}>{createRoom.isPending ? "Criando..." : "Criar campanha"}</Button></div></form></Modal>}

      {showInvite && <Modal title="Convidar jogador" onClose={() => setShowInvite(false)}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); createInvite.mutate(); }}><div className="space-y-2"><Label htmlFor="invite-room">Campanha</Label><select id="invite-room" value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{roomList.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select></div><div className="space-y-2"><Label htmlFor="invite-email">E-mail do jogador</Label><Input id="invite-email" type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="jogador@email.com" /></div><p className="text-xs leading-5 text-muted-foreground">O registro será criado no sistema de convites. A entrega de e-mail exige configuração de notificação no backend.</p><div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={() => setShowInvite(false)}>Cancelar</Button><Button type="submit" disabled={createInvite.isPending || !selectedRoom}>{createInvite.isPending ? "Registrando..." : "Registrar convite"}</Button></div></form></Modal>}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, detail }: { icon: typeof Ship; label: string; value: string | number; detail: string }) {
  return <div className="rounded-xl border border-border bg-card/80 p-5"><div className="flex items-center justify-between"><span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</span><div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-[18px]" /></div></div><p className="mt-4 font-display text-3xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>;
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-bold sm:text-2xl">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{subtitle}</p></div>{action}</div>;
}

function RoomGrid({ rooms, emptyTitle, emptyText }: { rooms: Array<{ id: string; name: string; description: string; status: string; created_at: string; cover_url: string | null }>; emptyTitle: string; emptyText: string }) {
  if (rooms.length === 0) return <EmptyState icon={Ship} title={emptyTitle} text={emptyText} />;
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rooms.map((room) => <Link key={room.id} to="/sala/$roomId" params={{ roomId: room.id }} className="group block overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><div className="relative h-28 overflow-hidden bg-gradient-to-br from-[oklch(0.3_0.07_220)] to-[oklch(0.17_0.04_250)]">{room.cover_url ? <img src={room.cover_url} alt="" className="size-full object-cover opacity-70" /> : <div className="absolute -right-2 -top-12 size-40 rounded-full border border-white/10" />}<div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" /><div className="absolute bottom-3 left-4 flex items-center gap-2"><Anchor className="size-4 text-primary" /><span className="text-[10px] uppercase tracking-[0.2em] text-white/80">Campanha</span></div></div><div className="p-5"><div className="flex items-start justify-between gap-2"><h3 className="font-display text-lg font-bold">{room.name}</h3><span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] ${statusStyle[room.status] ?? statusStyle["ended"]}`}>{ROOM_STATUS_LABEL[room.status] ?? room.status}</span></div><p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">{room.description || "Uma história ainda por começar."}</p><div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground"><span>Criada em {new Date(room.created_at).toLocaleDateString("pt-BR")}</span><span className="inline-flex items-center gap-1 text-primary"><DoorOpen className="size-3.5" />Sala</span></div></div></Link>)}</div>;
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof Ship; title: string; text: string }) {
  return <div className="grid min-h-56 place-items-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-10 text-center"><div><div className="mx-auto grid size-12 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></div><h3 className="mt-4 font-display text-lg font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{text}</p></div></div>;
}

function FeatureTile({ icon: Icon, title, text }: { icon: typeof Globe2; title: string; text: string }) {
  return <div className="rounded-xl border border-border bg-card p-5"><div className="mb-4 grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-5" /></div><h3 className="font-display font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p></div>;
}

function LoadingLine() { return <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">Carregando informações...</div>; }

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" aria-labelledby="modal-title" className="my-auto w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between gap-3"><h2 id="modal-title" className="font-display text-xl font-bold">{title}</h2><button onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X className="size-4" /></button></div>{children}</div></div>;
}
