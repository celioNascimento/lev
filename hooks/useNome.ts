'use client'

import { useState } from 'react'
import { NOME_MAX, validarNomePessoa } from '@/lib/perfil'

export type AcaoSalvarNome = (e: { nome: string }) => Promise<{ ok: true } | { ok: false; erro: string }>

// Estado do formulário do nome: o que a pessoa digita, o aviso de erro e o salvar.
export function useNome(nomeAtual: string | null, acao: AcaoSalvarNome, aoSalvar: () => void) {
  const [nome, setNome] = useState(nomeAtual ?? '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)

  const valido = validarNomePessoa(nome)
  const mudou = valido.ok && valido.nome !== (nomeAtual ?? '')

  function digitar(texto: string) {
    setNome(texto.slice(0, NOME_MAX + 10))
    setErro(null)
    setSalvo(false)
  }

  async function salvar() {
    if (salvando) return
    const v = validarNomePessoa(nome)
    if (!v.ok) {
      setErro(v.erro)
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      const r = await acao({ nome: v.nome })
      if (!r.ok) {
        setErro(r.erro)
        return
      }
      setNome(v.nome)
      setSalvo(true)
      aoSalvar()
    } catch {
      setErro('Não foi possível salvar agora. Tente de novo em instantes.')
    } finally {
      setSalvando(false)
    }
  }

  return { nome, digitar, salvando, erro, salvo, mudou, podeSalvar: valido.ok && !salvando, salvar }
}
