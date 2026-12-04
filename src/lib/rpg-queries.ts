import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Shared read queries. All access is enforced by row-level security in the database. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    const user = u.user;
    if (!user) return null;
    const [{ data: roles }, { data: profile }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    ]);
    return {
      id: user.id,
      email: user.email ?? "",
      isMaster: (roles ?? []).some((r) => r.role === "master"),
      profile,
    };
  },
});

export const roomsQuery = queryOptions({
  queryKey: ["rooms"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("rooms")
      .select("*, room_members(count)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const roomQuery = (id: string) =>
  queryOptions({
    queryKey: ["room", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("rooms").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const roomMembersQuery = (id: string) =>
  queryOptions({
    queryKey: ["room", id, "members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("room_members")
        .select("*, profiles(display_name)")
        .eq("room_id", id)
        .order("joined_at");
      if (error) throw error;
      return data;
    },
  });

export const roomInvitesQuery = (id: string) =>
  queryOptions({
    queryKey: ["room", id, "invites"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("room_invites")
        .select("*")
        .eq("room_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const roomAuditQuery = (id: string) =>
  queryOptions({
    queryKey: ["room", id, "audit"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_log")
        .select("*")
        .eq("room_id", id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

export const myInvitesQuery = queryOptions({
  queryKey: ["my-invites"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("room_invites")
      .select("*, rooms(name, description, status)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const ROOM_STATUS_LABEL: Record<string, string> = {
  active: "Ativa",
  paused: "Pausada",
  ended: "Encerrada",
};
export const INVITE_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  accepted: "Aceito",
  declined: "Recusado",
  revoked: "Cancelado",
};
