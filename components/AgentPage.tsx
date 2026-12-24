import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AGENT_IDS, AGENTS } from "@/lib/agents";
import { CHARTER, type AgentId } from "@/lib/charter";
import Book from "./Book";
import PageShell from "./PageShell";

type AgentPageProps = {
  id: AgentId;
  intro: string;
  /** Body of the "How it works" panel. */
  children: ReactNode;
  finePrint: string;
};

export default function AgentPage({ id, intro, children, finePrint }: AgentPageProps) {
  const agent = AGENTS[id];
  const others = AGENT_IDS.filter((other) => other !== id);

  return (
    <PageShell>
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8 sm:py-16">
        <section className="panel grid items-center gap-6 sm:grid-cols-2 sm:gap-10">
          <Image
            src={agent.image}
            alt={agent.alt}
            priority
            sizes="(min-width: 640px) 440px, 90vw"
            className="mx-auto w-full max-w-md"
          />
          <div>
            <h1 className="font-serif text-5xl leading-none text-parchment sm:text-7xl">
              {agent.name}
            </h1>
            <p className="mt-3 font-serif text-2xl italic text-brass">{agent.role}</p>
            <p className="mt-6 text-lg leading-relaxed text-parchment/90">{intro}</p>
            <Link href={`/demo?for=${id}`} className="button-primary mt-8">
              Put a question to {agent.name}
            </Link>
          </div>
        </section>

        <section className={`cloth-${id} mt-16 sm:mt-24`}>
          <div className="mx-auto max-w-xl text-center">
            <h2 className="font-serif text-4xl text-parchment">
              In character, by charter
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-parchment">
              {agent.name} works under a written charter that holds him to the
              Conan Doyle original, flaws included. Open a book to see how that
              shapes his answers.
            </p>
          </div>
          <div className="mt-12 flex flex-col items-center gap-12">
            {CHARTER[id].traits.map((trait) => (
              <Book
                key={trait.title}
                trait={trait}
                agent={agent.name}
                glyph={agent.glyph}
              />
            ))}
          </div>
        </section>

        <section className="panel mt-16 sm:mt-24">
          <h2 className="font-serif text-3xl text-parchment">How it works</h2>
          <div className="mt-4 flex max-w-prose flex-col gap-4 text-base leading-relaxed text-parchment/90">
            {children}
          </div>
          <p className="mt-10 max-w-prose border-t border-sage/20 pt-6 text-sm leading-relaxed text-sage">
            {finePrint}
          </p>
        </section>

        <nav aria-label="Other consultants" className="mt-8 grid gap-8 sm:grid-cols-2">
          {others.map((other) => (
            <Link key={other} href={`/${other}`} className="panel panel-link flex items-center gap-5">
              <Image src={AGENTS[other].image} alt="" sizes="96px" className="h-24 w-24 object-contain shrink-0" />
              <span>
                <span className="block font-serif text-2xl text-parchment">{AGENTS[other].name}</span>
                <span className="mt-1 block text-sage">{AGENTS[other].role}</span>
              </span>
            </Link>
          ))}
        </nav>
      </main>
    </PageShell>
  );
}
