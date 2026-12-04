import { ehEmProcessamento } from './categorias'
import { sugerirTeto, type MediaDoGrupo, type MediasPorSub } from './saude'

// Monta as linhas da tela de Orçamentos: cada categoria com a média dos meses anteriores, o teto sugerido (média arredondada),
// o teto já salvo e as subcategorias. Função pura: a tela só desenha o que sai daqui.

export type LinhaSubOrcamento = {
  sub: string
  media: number | null
  sugerido: number | null
  salvo: number | null
}

export type LinhaGrupoOrcamento = {
  grupo: string
  media: number | null
  mesesUsados: number
  sugerido: number | null
  salvo: number | null
  // Tem média nos meses anteriores: a linha vem aberta e pré-preenchida. Sem média, fica recolhida.
  aberto: boolean
  subs: LinhaSubOrcamento[]
}

// Linhas que a pessoa excluiu da tela: categorias inteiras e subcategorias avulsas (grupo -> subs).
export type ExcluidosOrcamento = { grupos: string[]; subs: Record<string, string[]> }

type Entrada = {
  grupos: string[]
  medias: Record<string, MediaDoGrupo>
  mediasSub: MediasPorSub
  orcamentos: Record<string, number>
  orcamentosSub: Record<string, Record<string, number>>
  excluidos?: ExcluidosOrcamento
}

const porNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR')

function montarSubs(grupo: string, e: Entrada): LinhaSubOrcamento[] {
  const medias = e.mediasSub[grupo] ?? {}
  const salvos = e.orcamentosSub[grupo] ?? {}
  const fora = new Set(e.excluidos?.subs[grupo] ?? [])
  const nomes = [...new Set([...Object.keys(medias), ...Object.keys(salvos)])].filter((sub) => !fora.has(sub))
  return nomes
    .map((sub) => {
      const media = medias[sub]?.media ?? null
      return { sub, media, sugerido: media !== null ? sugerirTeto(media) : null, salvo: salvos[sub] ?? null }
    })
    .sort((a, b) => (b.media ?? -1) - (a.media ?? -1) || porNome(a.sub, b.sub))
}

export function montarOrcamentos(e: Entrada): LinhaGrupoOrcamento[] {
  // "Em processamento" nunca é uma categoria orçável; as excluídas pela pessoa também não aparecem.
  const categoriasFora = new Set(e.excluidos?.grupos ?? [])
  const nomes = [...new Set([...e.grupos, ...Object.keys(e.medias), ...Object.keys(e.orcamentos), ...Object.keys(e.mediasSub), ...Object.keys(e.orcamentosSub)])].filter((g) => !ehEmProcessamento(g) && !categoriasFora.has(g))
  return nomes
    .map((grupo) => {
      const m = e.medias[grupo]
      const media = m && m.media > 0 ? m.media : null
      return {
        grupo,
        media,
        mesesUsados: media !== null ? m.mesesUsados : 0,
        sugerido: media !== null ? sugerirTeto(media) : null,
        salvo: e.orcamentos[grupo] ?? null,
        aberto: media !== null,
        subs: montarSubs(grupo, e),
      }
    })
    .sort((a, b) => Number(b.aberto) - Number(a.aberto) || (b.media ?? 0) - (a.media ?? 0) || (b.salvo ?? 0) - (a.salvo ?? 0) || porNome(a.grupo, b.grupo))
}

// Chave de um campo da tela: o grupo, ou grupo + subcategoria.
export const chaveOrcamento = (grupo: string, sub?: string | null) => (sub ? `${grupo}\u0000${sub}` : grupo)
