/**
 * The model occasionally closes a string field with a literal XML tag and
 * writes the remaining fields inside it, e.g. a rationale that ends in
 * `</rationale>\n<risk_level>low</risk_level>`. The caller then gets markup in
 * the text and loses the fields. This cuts the text at the stray tag and puts
 * the fields back where they belong.
 */
export function repairLeakedFields(
  input: Record<string, unknown>,
  fields: string[]
): Record<string, unknown> {
  const repaired = { ...input };

  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== "string") continue;
    const cut = [`</${key}>`, "</parameter>"]
      .map((tag) => value.indexOf(tag))
      .filter((index) => index !== -1);
    if (cut.length === 0) continue;

    const start = Math.min(...cut);
    repaired[key] = value.slice(0, start).trimEnd();

    const leaked =
      /<(?:parameter name="(\w+)"|(\w+))>([\s\S]*?)(?:<\/(?:parameter|\1|\2)>|$)/g;
    for (const match of value.slice(start).matchAll(leaked)) {
      const field = match[1] ?? match[2];
      if (fields.includes(field) && repaired[field] === undefined) {
        repaired[field] = match[3].trim();
      }
    }
  }

  return repaired;
}
