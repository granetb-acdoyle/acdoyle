/**
 * "Arthur Conan" struck out and corrected, as on a marked-up proof:
 * "Agentic" goes in under "Arthur", "Consultants by" under "Conan", and
 * "Doyle" stands as tall as both lines.
 */
export default function Wordmark() {
  return (
    <h1 className="wordmark">
      <span className="sr-only">Agentic Consultants by Doyle</span>
      <span className="wordmark-grid" aria-hidden="true">
        <span className="struck">Arthur</span>
        <span className="struck struck-late">Conan</span>
        <span className="wordmark-new">Agentic</span>
        <span className="wordmark-new">Consultants by</span>
        <span className="wordmark-doyle">Doyle</span>
      </span>
    </h1>
  );
}
