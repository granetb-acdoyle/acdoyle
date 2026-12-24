import type { StaticImageData } from "next/image";
import type { GlyphName } from "@/components/glyphs";
import moriarty from "@/public/agents/moriarty.webp";
import sherlock from "@/public/agents/sherlock.webp";
import watson from "@/public/agents/watson.webp";
import type { AgentId } from "./charter";

/** How each agent looks on the site. Its character lives in lib/charter.ts. */
export const AGENTS: Record<
  AgentId,
  { name: string; role: string; summary: string; image: StaticImageData; alt: string; glyph: GlyphName }
> = {
  sherlock: {
    name: "Sherlock",
    role: "Solves the problem",
    summary:
      "Research and recommendations for any well-defined question. You get one answer and the reasoning behind it.",
    image: sherlock,
    alt: "A brass magnifying glass behind a briar pipe",
    glyph: "magnifier",
  },
  watson: {
    name: "Watson",
    role: "Plans the spending",
    summary:
      "Splits a budget into named payments, then finds the cheapest way to make each one. He never holds the money.",
    image: watson,
    alt: "A bowler hat with a gold pocket watch on its chain",
    glyph: "bowler",
  },
  moriarty: {
    name: "Moriarty",
    role: "Finds the money",
    summary:
      "Business and pricing strategy from the best criminal mind in fiction, on the right side of the law.",
    image: moriarty,
    alt: "A leather purse, stacks of gold coins and a black chess king",
    glyph: "purse",
  },
};

export const AGENT_IDS: AgentId[] = ["sherlock", "watson", "moriarty"];
