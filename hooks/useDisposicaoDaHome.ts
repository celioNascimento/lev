'use client'

import { useState } from 'react'
import { alternarBloco, moverBloco, type BlocoId, type EscolhaBloco } from '@/lib/home/blocos'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesDaDisposicao = {
  salvar: (escolhas: EscolhaBloco[]) => Promise<Resposta>
  restaurar: () => Promise<Resposta>
}

// O estado da tela "Personalizar a tela inicial": cada toque já salva. Se o servidor recusar, a lista volta ao que era e a pessoa vê o motivo.
// Enquanto uma gravação não termina, novos toques esperam (`pendente`), para a ordem salva nunca sair trocada.
export function useDisposicaoDaHome(inicial: EscolhaBloco[], padrao: EscolhaBloco[], acoes: AcoesDaDisposicao) {
  const [escolhas, setEscolhas] = useState(inicial)
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function aplicar(proximas: EscolhaBloco[], gravar: () => Promise<Resposta>) {
    if (pendente) return
    const antes = escolhas
    setEscolhas(proximas)
    setErro(null)
    setPendente(true)
    try {
      const r = await gravar()
      if (!r.ok) {
        setEscolhas(antes)
        setErro(r.erro)
      }
    } catch {
      setEscolhas(antes)
      setErro('Não foi possível salvar agora. Tente de novo em instantes.')
    } finally {
      setPendente(false)
    }
  }

  return {
    escolhas,
    pendente,
    erro,
    alternar: (id: BlocoId) => {
      const proximas = alternarBloco(escolhas, id)
      return aplicar(proximas, () => acoes.salvar(proximas))
    },
    mover: (id: BlocoId, delta: -1 | 1) => {
      const proximas = moverBloco(escolhas, id, delta)
      return aplicar(proximas, () => acoes.salvar(proximas))
    },
    restaurar: () => aplicar(padrao, () => acoes.restaurar()),
    ehPadrao: JSON.stringify(escolhas) === JSON.stringify(padrao),
  }
}
