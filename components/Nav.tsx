"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/sherlock", label: "Sherlock" },
  { href: "/watson", label: "Watson" },
  { href: "/moriarty", label: "Moriarty" },
  { href: "/demo", label: "Demo" },
  { href: "/tech", label: "Tech" },
  { href: "/payments", label: "Payments" },
  { href: "/endpoints", label: "Endpoints" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-brass/40 bg-ink-deep">
      <Link
        href="/"
        className="block px-4 pt-5 text-center font-serif text-lg leading-snug text-parchment sm:text-2xl"
      >
        <span className="sr-only">Agentic Consultants by Doyle, home</span>
        <span aria-hidden="true">
          <span className="struck">Arthur</span>{" "}
          <span className="struck">Conan</span> Agentic Consultants by Doyle
        </span>
      </Link>
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-1 px-4 pb-3 pt-2 text-sm sm:gap-x-8"
      >
        {LINKS.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              className={`border-b py-1 transition-colors ${
                isActive
                  ? "border-brass text-brass"
                  : "border-transparent text-sage hover:text-parchment"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
