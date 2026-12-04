import type { ItemAberto } from './tipos'

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Busca no nome, site, usuário e categoria (nunca na senha). Sem texto, devolve tudo. A nota só entra se a pessoa digitar 3+ letras.
export function filtrarItens(itens: ItemAberto[], consulta: string, categoria = ''): ItemAberto[] {
  const q = normalizar(consulta)
  return itens.filter((i) => {
    const c = i.conteudo
    if (categoria && c.categoria !== categoria) return false
    if (!q) return true
    const campos = [c.titulo, c.site, c.usuario, c.categoria]
    if (q.length >= 3) campos.push(c.nota)
    return campos.some((campo) => normalizar(campo).includes(q))
  })
}

// Favoritos primeiro; depois por nome.
export function ordenarItens(itens: ItemAberto[]): ItemAberto[] {
  return [...itens].sort((a, b) => Number(b.conteudo.favorito) - Number(a.conteudo.favorito) || a.conteudo.titulo.localeCompare(b.conteudo.titulo, 'pt-BR', { sensitivity: 'base' }))
}
