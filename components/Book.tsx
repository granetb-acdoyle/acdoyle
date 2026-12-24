"use client";

import { useId, useState } from "react";
import type { Trait } from "@/lib/charter";
import { Glyph, type GlyphName } from "./glyphs";

type BookProps = { trait: Trait; agent: string; glyph: GlyphName };

/**
 * A closed book that opens on click: the cover swings over (sideways on wide
 * screens, upwards on narrow ones) to show the trait on one page and its
 * explanation on the other. A single button covers the whole book, so
 * keyboard focus stays put while it opens and closes.
 */
export default function Book({ trait, agent, glyph }: BookProps) {
  const [open, setOpen] = useState(false);
  const pagesId = useId();

  return (
    <div className="book" data-open={open}>
      <div className="book-block" id={pagesId} aria-hidden={!open}>
        <div className="book-page book-page-right">
          <p>{trait.note}</p>
          <span className="book-hint">Close the book</span>
        </div>
        <div className="book-cover">
          <div className="book-front" aria-hidden="true">
            <div className="book-frame">
              <Glyph name={glyph} className="h-14 w-14" />
              <span className="book-title">{trait.title}</span>
              <span className="book-hint">Open the book</span>
            </div>
          </div>
          <div className="book-page book-page-left">
            <h3>{trait.adjective}</h3>
            <p>{trait.line}</p>
          </div>
        </div>
      </div>
      <button
        type="button"
        className="book-button"
        aria-expanded={open}
        aria-controls={pagesId}
        aria-label={`${agent}, ${trait.title.toLowerCase()}`}
        onClick={() => setOpen(!open)}
      />
    </div>
  );
}
