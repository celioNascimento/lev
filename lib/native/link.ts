// O link nativo do app Android: levia://app/<caminho do site>. É por ele que o widget abre o módulo certo ao ser tocado.
// Só regras puras. O que chega por aqui é entrada de fora (qualquer app do celular pode disparar um link levia://),
// então só passa caminho DENTRO do próprio site: nada de outro endereço, nada de "..", nada de rota de API.

export const ESQUEMA_DO_APP = 'levia:'
export const HOST_DO_APP = 'app'
const MAX_CAMINHO = 300
const MAX_BUSCA = 200

// "levia://app/contas/pagar?mes=2026-12" -> "/contas/pagar?mes=2026-12". Qualquer outra coisa -> nulo.
export function caminhoDoLinkNativo(link: string): string | null {
  // O leitor de endereços já "resolve" os pontos (/contas/../cofre vira /cofre), então a recusa de ponto-ponto olha o texto como chegou.
  if (/\/(\.|%2e){1,2}(\/|\?|#|$)/i.test(link)) return null
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (url.protocol !== ESQUEMA_DO_APP || url.hostname !== HOST_DO_APP || url.port || url.username || url.password || url.hash) return null
  const caminho = url.pathname
  if (!caminho.startsWith('/') || caminho.length > MAX_CAMINHO || url.search.length > MAX_BUSCA) return null
  // Sem barra dupla (//outro.site), barra invertida e caracteres de controle (o ponto-ponto já foi recusado acima).
  let decodificado: string
  try {
    decodificado = decodeURIComponent(caminho)
  } catch {
    return null
  }
  if (/\/\/|\\|[\u0000-\u001f\u007f]/.test(decodificado) || /\/\/|\\/.test(caminho)) return null
  if (caminho === '/api' || caminho.startsWith('/api/')) return null
  return caminho + url.search
}

// O link que o widget monta para abrir um caminho do app (o inverso de `caminhoDoLinkNativo`). Caminho fora do formato: nulo.
export function linkNativoDoCaminho(caminho: string): string | null {
  const link = `${ESQUEMA_DO_APP}//${HOST_DO_APP}${caminho}`
  return caminhoDoLinkNativo(link) === null ? null : link
}
