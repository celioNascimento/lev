// Cabeçalhos de segurança da tela do cofre (/cofre). Como as chaves ficam na memória da página, a defesa é não deixar entrar script de
// fora nem sair dado para fora: só o próprio site (`'self'`) pode carregar script e receber conexões. `wasm-unsafe-eval` é o que o
// Argon2id (WebAssembly) precisa. Em desenvolvimento o CSP fica de fora (o recarregamento a quente usa eval e websocket).
// O `'unsafe-inline'` existe porque o Next injeta os scripts de hidratação; mesmo assim nada de outro endereço carrega ou recebe dados.

export type Cabecalho = { key: string; value: string }

export function cabecalhosDoCofre(producao: boolean): Cabecalho[] {
  const base: Cabecalho[] = [
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ]
  if (!producao) return base
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  return [...base, { key: 'Content-Security-Policy', value: csp }]
}
