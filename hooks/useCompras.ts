'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { adicionarCompraAcao, apagarCompraAcao, limparCompradosAcao, marcarCompraAcao } from '@/app/quadro/acoes'
import { comLimite, mensagemDeFalha } from '@/lib/com-limite'

type Resposta = { ok: true } | { ok: false; erro: string }

export type AcoesCompras = {
  adicionar: typeof adicionarCompraAcao
  marcar: typeof marcarCompraAcao
  apagar: typeof apagarCompraAcao
  limpar: typeof limparCompradosAcao
}

export const ACOES_COMPRAS: AcoesCompras = { adicionar: adicionarCompraAcao, marcar: marcarCompraAcao, apagar: apagarCompraAcao, limpar: limparCompradosAcao }

// Estado da lista de compras: o formulário de adicionar e os toques de marcar, apagar e limpar.
// Cada toque recarrega os dados no sucesso; se falhar (ou a conexão cair), mostra o aviso e libera a tela.
export function useCompras(acoes: AcoesCompras) {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [loja, setLoja] = useState('')
  const [quantidade, setQuantidade] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [, iniciar] = useTransition()

  async function rodar(f: () => Promise<Resposta>): Promise<boolean> {
    if (ocupado) return false
    setOcupado(true)
    setErro(null)
    try {
      const r = await comLimite(f())
      if (!r.ok) {
        setErro(r.erro)
        return false
      }
      iniciar(() => router.refresh())
      return true
    } catch (e) {
      setErro(mensagemDeFalha(e))
      return false
    } finally {
      setOcupado(false)
    }
  }

  async function adicionar() {
    // A loja fica preenchida de um item para o outro: quem faz a lista do mercado digita várias coisas seguidas.
    if (await rodar(() => acoes.adicionar({ nome, loja, quantidade }) as Promise<Resposta>)) {
      setNome('')
      setQuantidade('')
    }
  }

  return {
    nome, setNome, loja, setLoja, quantidade, setQuantidade, erro, ocupado, adicionar,
    marcar: (id: string, comprado: boolean) => rodar(() => acoes.marcar({ id, comprado }) as Promise<Resposta>),
    apagar: (id: string) => rodar(() => acoes.apagar(id) as Promise<Resposta>),
    limpar: () => rodar(() => acoes.limpar() as Promise<Resposta>),
  }
}
