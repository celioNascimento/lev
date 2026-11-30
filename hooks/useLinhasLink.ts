'use client'

import { useState } from 'react'
import { LINK_VAZIO, MAX_LINKS_POR_ENVIO, linhaVazia, type LinhaLinkEntrada } from '@/lib/projetos/links'

// Estado das linhas de link que a pessoa está preenchendo: começa com uma linha pronta, "+ Adicionar link"
// abre outra embaixo e cada linha pode ser tirada (sobra sempre ao menos uma).
export function useLinhasLink() {
  const [linhas, setLinhas] = useState<LinhaLinkEntrada[]>([{ ...LINK_VAZIO }])

  const atualizar = (indice: number, campo: keyof LinhaLinkEntrada, valor: string) =>
    setLinhas((atuais) => atuais.map((l, i) => (i === indice ? { ...l, [campo]: valor } : l)))
  const adicionar = () => setLinhas((atuais) => (atuais.length >= MAX_LINKS_POR_ENVIO ? atuais : [...atuais, { ...LINK_VAZIO }]))
  const tirar = (indice: number) => setLinhas((atuais) => (atuais.length <= 1 ? [{ ...LINK_VAZIO }] : atuais.filter((_, i) => i !== indice)))
  const limpar = () => setLinhas([{ ...LINK_VAZIO }])

  return {
    linhas,
    // O que realmente vai ao servidor: linhas em branco ficam de fora.
    preenchidas: linhas.filter((l) => !linhaVazia(l)),
    podeAdicionar: linhas.length < MAX_LINKS_POR_ENVIO,
    atualizar,
    adicionar,
    tirar,
    limpar,
  }
}
