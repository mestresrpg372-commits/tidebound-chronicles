import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Grand Line RPG" },
      { name: "description", content: "Entre ou crie sua conta no Grand Line RPG." },
      { property: "og:title", content: "Entrar — Grand Line RPG" },
      { property: "og:description", content: "Entre ou crie sua conta no Grand Line RPG." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const navigate = useNavigate();

  async function signInWithGoogle() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/painel` },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível entrar com Google.");
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/painel", replace: true });
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name } },
        });
        if (error) throw error;
        setSent("Enviamos um link de confirmação para o seu e-mail. Confirme para entrar.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Se o e-mail existir, você receberá um link para redefinir a senha.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível concluir.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-sea px-4 py-10">
      <Link to="/" className="mb-8"><Logo /></Link>
      <div className="w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-brass">
        <h1 className="text-2xl font-bold">
          {mode === "signin" ? "Entrar" : mode === "signup" ? "Criar conta" : "Recuperar senha"}
        </h1>
        {sent ? (
          <p className="mt-4 text-sm text-muted-foreground">{sent}</p>
        ) : (
          <>
          {mode !== "forgot" && !sent && (
            <>
              <Button type="button" variant="outline" className="mt-6 w-full" onClick={signInWithGoogle} disabled={busy}>
                <svg aria-hidden="true" viewBox="0 0 48 48" className="mr-2 size-4"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 3.03 13.22l7.98 6.19C12.9 13.72 18.05 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.91c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.38 37.97 46.98 31.8 46.98 24.55Z"/><path fill="#FBBC05" d="M10.99 28.59A14.4 14.4 0 0 1 10.22 24c0-1.59.27-3.13.76-4.59L3 13.22A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.57 10.78l8.42-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.17 2.3-5.95 0-11.1-4.22-12.99-9.91l-8.42 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
                Continuar com Google
              </Button>
              <div className="relative my-4 flex items-center"><div className="grow border-t border-border" /><span className="px-3 text-xs text-muted-foreground">ou continue com e-mail</span><div className="grow border-t border-border" /></div>
            </>
          )}
          <form onSubmit={submit} className={mode === "forgot" ? "mt-6 space-y-4" : "space-y-4"}>
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="name">Nome de exibição</Label>
                <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" && (
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "signin" ? "Entrar" : mode === "signup" ? "Cadastrar" : "Enviar link"}
            </Button>
          </form>
          </>
        )}
        <div className="mt-6 flex flex-col gap-2 text-sm">
          {mode !== "signin" && <button type="button" className="text-primary hover:underline" onClick={() => { setMode("signin"); setSent(null); }}>Já tenho conta</button>}
          {mode !== "signup" && <button type="button" className="text-primary hover:underline" onClick={() => { setMode("signup"); setSent(null); }}>Criar uma conta</button>}
          {mode === "signin" && <button type="button" className="text-muted-foreground hover:underline" onClick={() => { setMode("forgot"); setSent(null); }}>Esqueci minha senha</button>}
        </div>
      </div>
    </div>
  );
}
