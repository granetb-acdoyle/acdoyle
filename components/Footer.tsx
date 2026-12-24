"use client";

import Link from "next/link";
import { useState } from "react";

export default function Footer() {
  const [paused, setPaused] = useState(false);

  function toggleWallpaper() {
    const next = !paused;
    setPaused(next);
    document.documentElement.toggleAttribute("data-wallpaper-paused", next);
  }

  return (
    <footer className="mt-auto border-t border-brass/40 bg-ink-deep text-sm text-sage">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p>
          acdoyle.dev, a{" "}
          <span className="text-parchment">Granet Labs</span> product. Live on
          Base mainnet, paid in USDC.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/llms.txt" prefetch={false} className="hover:text-parchment">
            For agents: llms.txt
          </Link>
          <a
            href="https://github.com/granetb-acdoyle/acdoyle"
            className="hover:text-parchment"
          >
            Source code
          </a>
          <button
            type="button"
            onClick={toggleWallpaper}
            className="cursor-pointer hover:text-parchment"
          >
            {paused ? "Resume wallpaper" : "Pause wallpaper"}
          </button>
        </div>
      </div>
    </footer>
  );
}
