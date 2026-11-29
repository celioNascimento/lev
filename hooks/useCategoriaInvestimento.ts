'use client'

import { useState, useTransition } from 'react'
import { definirCategoriaInvestimentoAcao, tirarCategoriaInvestimentoAcao } from '@/app/contas/acoes'

// Dá (ou tira) a categoria de uma aplicação, e opcionalmente das outras do mesmo tipo que ainda não têm. Só estado e chamada; nada de tela.
export function useCategoriaInvestimento(inicial: string | null, id: string, outrasDoMesmoTipo: string[]) {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState(inicial ?? '')
  const [paraTodas, setParaTodas] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()

  const abrir = () => {
    setNome(inicial ?? '')
    setParaTodas(false)
    setErro(null)
    setAberto(true)
  }
  const fechar = () => setAberto(false)

  const salvar = () =>
    iniciar(async () => {
      const ids = paraTodas ? [id, ...outrasDoMesmoTipo] : [id]
      const r = await definirCategoriaInvestimentoAcao({ investimentoIds: ids, categoria: nome })
      if (r.ok) setAberto(false)
      else setErro(r.erro)
    })

  const tirar = () =>
    iniciar(async () => {
      const r = await tirarCategoriaInvestimentoAcao({ investimentoIds: [id] })
      if (r.ok) setAberto(false)
      else setErro(r.erro)
    })

  return { aberto, nome, setNome, paraTodas, setParaTodas, erro, pendente, abrir, fechar, salvar, tirar }
}
