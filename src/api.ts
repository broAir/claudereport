import type { Tally, Vote } from './cloud.ts'

const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const SESSION = 'session'
const NONCE = 'sign-in'
const PENDING = 'pending-vote'

export const votingOn = API !== ''

export type Session = { token: string; id: number; login: string }
export type PendingVote = { slug: string; value: 1 | -1 }

export class SignedOut extends Error {}

async function call<T>(path: string, init: RequestInit = {}, session?: Session | null): Promise<T> {
  const headers = new Headers(init.headers)
  if (session) headers.set('authorization', `Bearer ${session.token}`)
  const res = await fetch(API + path, { ...init, headers })
  if (res.status === 401) throw new SignedOut()
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}

export const getTallies = () => call<Record<string, Tally>>('/votes')
export const getMine = (session: Session) => call<Record<string, 1 | -1>>('/votes/mine', {}, session)
export const putVote = (session: Session, slug: string, value: Vote) =>
  call<Tally>(
    `/votes/${slug}`,
    { method: 'PUT', body: JSON.stringify({ value }), headers: { 'content-type': 'application/json' } },
    session,
  )

function readToken(token: string | null): Session | null {
  if (!token) return null
  try {
    const bytes = Uint8Array.from(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    const { id, login, exp } = JSON.parse(new TextDecoder().decode(bytes))
    return exp * 1000 > Date.now() ? { token, id, login } : null
  } catch {
    return null
  }
}

export const signedIn = () => readToken(localStorage.getItem(SESSION))
export const signOut = () => localStorage.removeItem(SESSION)

/** Leaves for GitHub. A vote passed here is cast once the visitor is back. */
export function signIn(pending?: PendingVote) {
  const nonce = crypto.randomUUID()
  sessionStorage.setItem(NONCE, nonce)
  if (pending) sessionStorage.setItem(PENDING, JSON.stringify(pending))
  else sessionStorage.removeItem(PENDING)
  location.assign(`${API}/auth/login?nonce=${nonce}`)
}

/** Picks up the session GitHub sign-in left in the address, if this tab started it. */
export function finishSignIn(): PendingVote | null {
  const params = new URLSearchParams(location.hash.slice(1))
  const nonce = params.get('nonce')
  if (!nonce) return null
  history.replaceState(null, '', location.pathname + location.search)
  const expected = sessionStorage.getItem(NONCE)
  const pending = sessionStorage.getItem(PENDING)
  sessionStorage.removeItem(NONCE)
  sessionStorage.removeItem(PENDING)
  const token = params.get('session')
  if (nonce !== expected || !token || !readToken(token)) return null
  localStorage.setItem(SESSION, token)
  return pending ? JSON.parse(pending) : null
}
