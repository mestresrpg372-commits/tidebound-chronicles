import { createFileRoute, Link } from "@tanstack/react-router";
import { Anchor, Compass, Map, ScrollText, Shield, Users } from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Grand Line RPG — A Nova Era" },
      { name: "description", content: "Campanhas marítimas persistentes, guiadas pela autoridade do Mestre." },
      { property: "og:title", content: "Grand Line RPG — A Nova Era" },
      { property: "og:description", content: "Campanhas marítimas persistentes, guiadas pela autoridade do Mestre." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: Users, t: "Salas de campanha", d: "O Mestre cria campanhas privadas e convida a tripulação por e-mail." },
  { icon: ScrollText, t: "Fichas vivas", d: "Personagens que envelhecem com o relógio do mundo e evoluem com aprovação." },
  { icon: Map, t: "Mares inexplorados", d: "Arquipélagos, rotas e territórios de um mundo totalmente original." },
  { icon: Shield, t: "Autoridade do Mestre", d: "Nada se torna oficial sem a palavra final de quem conduz a história." },
];

function Index() {
  return (
    <div className="min-h-screen bg-sea">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <Button asChild variant="outline"><Link to="/auth">Entrar</Link></Button>
      </header>
      <main className="mx-auto max-w-6xl px-4">
        <section className="py-16 text-center md:py-28">
          <p className="mb-4 inline-flex items-center gap-2 text-sm uppercase tracking-[0.3em] text-accent">
            <Compass className="size-4" /> A Nova Era
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight md:text-6xl">
            Içe as velas. O oceano espera a sua lenda.
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            Uma plataforma de RPG persistente onde cada decisão do Mestre molda ilhas, facções e destinos.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="shadow-brass"><Link to="/auth">Começar a jornada</Link></Button>
          </div>
        </section>
        <section className="grid gap-4 pb-24 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.t} className="rounded-lg border border-border bg-card/70 p-6">
              <f.icon className="size-6 text-primary" />
              <h3 className="mt-4 text-lg font-semibold">{f.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
        <Anchor className="mr-1 inline size-4" /> Grand Line RPG — universo original
      </footer>
    </div>
  );
}
