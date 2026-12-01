import { COOKIE_ESPACO, ESPACO_PADRAO, espacoValido, type Espaco } from './espaco'

// Lê e grava a escolha de espaço no navegador. O servidor lê o mesmo cookie em cada pedido.

export function lerEspacoDoNavegador(): Espaco {
  if (typeof document === 'undefined') return ESPACO_PADRAO
  const par = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE_ESPACO}=`))
  return espacoValido(par?.slice(COOKIE_ESPACO.length + 1))
}

export function gravarEspacoNoNavegador(espaco: Espaco): void {
  const seguro = typeof location !== 'undefined' && location.protocol === 'https:' ? '; secure' : ''
  document.cookie = `${COOKIE_ESPACO}=${espaco}; path=/; max-age=31536000; samesite=lax${seguro}`
}
