// Compact signed tokens: base64url(JSON).base64url(HMAC-SHA256). The purpose is
// part of the signed text, so a sign-in token can't be replayed as a session.
type Purpose = 'session' | 'sign-in'

const encoder = new TextEncoder()
const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromBase64Url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

const key = (secret: string) =>
  crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])

export async function sign(secret: string, purpose: Purpose, claims: object, seconds: number) {
  const body = toBase64Url(encoder.encode(JSON.stringify({ ...claims, exp: Math.floor(Date.now() / 1000) + seconds })))
  const mac = await crypto.subtle.sign('HMAC', await key(secret), encoder.encode(`${purpose}.${body}`))
  return `${body}.${toBase64Url(new Uint8Array(mac))}`
}

export async function verify<T>(secret: string, purpose: Purpose, token: string): Promise<T | null> {
  try {
    const [body, mac] = token.split('.')
    const valid = await crypto.subtle.verify('HMAC', await key(secret), fromBase64Url(mac), encoder.encode(`${purpose}.${body}`))
    if (!valid) return null
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(body)))
    return claims.exp > Date.now() / 1000 ? claims : null
  } catch {
    return null
  }
}
