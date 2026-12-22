// Hash PGN asíncrono con Web Crypto (navegador y Node ≥ 18): el MISMO código
// produce el MISMO sha256 en ambos entornos. Sin node:crypto.

/** Normaliza un PGN y devuelve el hash sha256 hexadecimal (anti-duplicados). */
export async function pgnHash(pgn: string): Promise<string> {
  const normalized = pgn.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim().toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
