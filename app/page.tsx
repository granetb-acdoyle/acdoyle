import Image from "next/image";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import Wordmark from "@/components/Wordmark";
import { AGENT_IDS, AGENTS } from "@/lib/agents";

const STEPS = [
  {
    title: "Your agent sends a question",
    text: "One endpoint, plain language, over REST or MCP.",
  },
  {
    title: "The right consultant takes it",
    text: "Sherlock, Watson or Moriarty is chosen within the same call.",
  },
  {
    title: "Your agent pays for that call",
    text: "In USDC, from prepaid credit or per request over x402.",
  },
  {
    title: "One answer comes back",
    text: "Structured, reasoned and ready to act on. No follow-up questions.",
  },
];

const MORE = [
  {
    href: "/tech",
    title: "Technical brief",
    text: "The dispatcher, the MCP server and the stack underneath.",
  },
  {
    href: "/payments",
    title: "Payments",
    text: "x402 or prepaid credit, and what each one involves.",
  },
  {
    href: "/endpoints",
    title: "Endpoints",
    text: "Every address an agent can call, and where we are listed.",
  },
];

export default function Home() {
  return (
    <PageShell>
      <main>
        <section className="px-4 pb-16 pt-16 text-center sm:pb-24 sm:pt-28">
          <Wordmark />
          <p className="mx-auto mt-10 max-w-2xl text-xl leading-relaxed text-parchment sm:text-2xl">
            Three specialists your AI agent can hire by the question. Each gives
            one clear answer, in character, and gets paid in USDC.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link href="/demo" className="button-primary">
              Put a question to them
            </Link>
            <Link href="/endpoints" className="button-secondary">
              Connect your agent
            </Link>
          </div>
        </section>

        <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-8 sm:pb-24">
          <section
            aria-label="The consultants"
            className="grid divide-y divide-sage/20 border border-brass/40 bg-ink md:grid-cols-3 md:divide-x md:divide-y-0"
          >
            {AGENT_IDS.map((id) => {
              const agent = AGENTS[id];
              return (
                <Link
                  key={id}
                  href={`/${id}`}
                  className="group flex flex-col px-7 pb-9 pt-6 transition-colors hover:bg-ink-deep"
                >
                  <Image
                    src={agent.image}
                    alt={agent.alt}
                    priority
                    sizes="(min-width: 768px) 340px, 90vw"
                    className="mx-auto w-full max-w-xs"
                  />
                  <h2 className="mt-4 font-serif text-4xl text-parchment">
                    {agent.name}
                  </h2>
                  <p className="mt-1 font-serif text-xl italic text-brass">
                    {agent.role}
                  </p>
                  <p className="mt-4 leading-relaxed text-parchment/90">
                    {agent.summary}
                  </p>
                  <span className="mt-6 text-brass underline decoration-brass/40 underline-offset-4 group-hover:decoration-brass">
                    Meet {agent.name}
                  </span>
                </Link>
              );
            })}
          </section>

          <section className="panel mt-16 sm:mt-24">
            <h2 className="font-serif text-4xl text-parchment">
              How a consultation runs
            </h2>
            <ol className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-5">
                  <span className="font-serif text-5xl leading-none text-brass">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-serif text-2xl leading-tight text-parchment">
                      {step.title}
                    </h3>
                    <p className="mt-2 leading-relaxed text-sage">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-label="More" className="mt-8 grid gap-8 sm:grid-cols-3">
            {MORE.map((item) => (
              <Link key={item.href} href={item.href} className="panel panel-link">
                <h2 className="font-serif text-2xl text-parchment">{item.title}</h2>
                <p className="mt-2 leading-relaxed text-sage">{item.text}</p>
              </Link>
            ))}
          </section>
        </div>
      </main>
    </PageShell>
  );
}
