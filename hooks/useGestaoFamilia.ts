'use client'

import { definirPermissaoAcao, passarParaAdultoAcao, removerPessoaAcao } from '@/app/familia/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'

type Retorno = { ok: true } | { ok: false; erro: string }

export type AcoesGestao = {
  remover: typeof removerPessoaAcao
  passarParaAdulto: typeof passarParaAdultoAcao
  definirPermissao: typeof definirPermissaoAcao
}

export const ACOES_GESTAO: AcoesGestao = { remover: removerPessoaAcao, passarParaAdulto: passarParaAdultoAcao, definirPermissao: definirPermissaoAcao }

// Estado da tela de gestão: um toque por vez, com o erro à vista.
export function useGestaoFamilia(acoes: AcoesGestao) {
  const { rodar, erro, ocupado } = useRodarAcao()
  return {
    erro,
    ocupado,
    remover: (id: string) => rodar(() => acoes.remover(id) as Promise<Retorno>),
    passarParaAdulto: (id: string) => rodar(() => acoes.passarParaAdulto(id) as Promise<Retorno>),
    darPermissao: (id: string) => rodar(() => acoes.definirPermissao({ alvoId: id, valor: true }) as Promise<Retorno>),
    tirarPermissao: (id: string) => rodar(() => acoes.definirPermissao({ alvoId: id, valor: false }) as Promise<Retorno>),
  }
}
