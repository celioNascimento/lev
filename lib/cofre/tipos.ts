// Tipos e regras puras dos itens do cofre. Tudo aqui roda no aparelho: o servidor só enxerga o bloco cifrado (docs/passagem-cofre-de-senhas.md).

export const CATEGORIAS = ['Banco', 'Streaming', 'Casa', 'Trabalho', 'Compras', 'Outros'] as const
export type TipoItem = 'senha' | 'nota'

export const LIMITES = { titulo: 80, site: 200, usuario: 200, senha: 500, nota: 5000 } as const
export const MAX_HISTORICO = 5

export type SenhaAntiga = { senha: string; em: string }

// O que vai DENTRO do bloco cifrado.
export type ConteudoItem = {
  tipo: TipoItem
  titulo: string
  site: string
  usuario: string
  senha: string
  nota: string
  categoria: string
  favorito: boolean
  historico: SenhaAntiga[]
  criadoEm: string
  atualizadoEm: string
}

// O que a pessoa preenche (sem o que o Levia controla sozinho).
export type EntradaItem = Pick<ConteudoItem, 'tipo' | 'titulo' | 'site' | 'usuario' | 'senha' | 'nota' | 'categoria' | 'favorito'>

// Um item já aberto na tela: o conteúdo decifrado mais o que o banco informa em claro.
export type ItemAberto = { id: string; casaId: string; versao: number; apagadoEm: string | null; conteudo: ConteudoItem }

type Validacao = { ok: true; item: EntradaItem } | { ok: false; erro: string }

const texto = (v: unknown) => (typeof v === 'string' ? v : '')

export function validarEntradaItem(e: unknown): Validacao {
  const r = (e ?? {}) as Record<string, unknown>
  const tipo: TipoItem = r.tipo === 'nota' ? 'nota' : 'senha'
  const titulo = texto(r.titulo).trim()
  const site = texto(r.site).trim()
  const usuario = texto(r.usuario).trim()
  const senha = texto(r.senha)
  const nota = texto(r.nota)
  const categoria = texto(r.categoria).trim()
  if (!titulo) return { ok: false, erro: 'Dê um nome ao item (ex.: Netflix).' }
  if (titulo.length > LIMITES.titulo) return { ok: false, erro: `O nome pode ter até ${LIMITES.titulo} letras.` }
  if (site.length > LIMITES.site) return { ok: false, erro: `O site pode ter até ${LIMITES.site} letras.` }
  if (usuario.length > LIMITES.usuario) return { ok: false, erro: `O usuário pode ter até ${LIMITES.usuario} letras.` }
  if (senha.length > LIMITES.senha) return { ok: false, erro: `A senha pode ter até ${LIMITES.senha} caracteres.` }
  if (nota.length > LIMITES.nota) return { ok: false, erro: `A nota pode ter até ${LIMITES.nota} letras.` }
  if (tipo === 'senha' && !senha) return { ok: false, erro: 'Informe a senha (ou gere uma).' }
  if (tipo === 'nota' && !nota.trim()) return { ok: false, erro: 'Escreva a nota.' }
  if (categoria && !(CATEGORIAS as readonly string[]).includes(categoria)) return { ok: false, erro: 'Escolha uma categoria da lista.' }
  return { ok: true, item: { tipo, titulo, site, usuario, senha: tipo === 'senha' ? senha : '', nota, categoria, favorito: r.favorito === true } }
}

// Monta o conteúdo a gravar. Se a senha mudou, a anterior vai para o histórico (as últimas 5).
export function montarConteudo(entrada: EntradaItem, anterior: ConteudoItem | null, agora: string): ConteudoItem {
  let historico = anterior?.historico ?? []
  if (anterior && anterior.senha !== '' && anterior.senha !== entrada.senha) {
    historico = [{ senha: anterior.senha, em: agora }, ...historico].slice(0, MAX_HISTORICO)
  }
  return { ...entrada, historico, criadoEm: anterior?.criadoEm ?? agora, atualizadoEm: agora }
}

// Endereço seguro para abrir o site do item: só http/https (sem esquema vira https). Qualquer outro esquema (javascript:, data:) é recusado.
export function enderecoDoSite(site: string): string | null {
  const s = site.trim()
  if (!s) return null
  const comEsquema = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/\s]+:\d+(\/|$)/.test(s)
  const candidato = comEsquema ? s : `https://${s}`
  try {
    const u = new URL(candidato)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}
