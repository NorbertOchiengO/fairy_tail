// Booking reference generator: FT-XXXXXXXX using an unambiguous alphabet (no 0/O/1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function generateReference(randomBytes?: (n: number) => Uint8Array): string {
  const bytes =
    randomBytes?.(8) ??
    (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(new Uint8Array(8)) : null)
  if (!bytes) throw new Error('No secure random source available')
  let out = ''
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % ALPHABET.length]
  return `FT-${out}`
}

export const REFERENCE_RE = /^FT-[A-HJKMNP-Z2-9]{8}$/
