'use client'

import { useState } from 'react'
import { cadastrarFilhoAcao, redefinirAcessoAcao } from '@/app/familia/acoes'
import { useRodarAcao } from '@/hooks/useRodarAcao'
import { ERRO_RESPONSAVEL_SEM_MARCAR } from '@/lib/legal/aceite'

export type AcoesFilhos = { cadastrar: typeof cadastrarFilhoAcao; redefinir: typeof redefinirAcessoAcao }
export const ACOES_FILHOS: AcoesFilhos = { cadastrar: cadastrarFilhoAcao, redefinir: redefinirAcessoAcao }

export type AcessoMostrado = { nome: string; login: string; senha: string; redefinido: boolean }

// Cadastrar um filho (ou redefinir o acesso dele): o login e a senha provisória aparecem UMA vez, para o adulto passar ao filho.
export function useFilhos(acoes: AcoesFilhos) {
  const { rodar, erro, setErro, ocupado } = useRodarAcao()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [aceiteResponsavel, setAceiteResponsavel] = useState(false)
  const [acesso, setAcesso] = useState<AcessoMostrado | null>(null)
  const [copiado, setCopiado] = useState(false)

  function abrir() {
    setErro(null); setNome(''); setAceiteResponsavel(false); setAcesso(null); setCopiado(false); setAberto(true)
  }
  function fechar() {
    setErro(null); setAberto(false); setAcesso(null)
  }

  async function cadastrar() {
    if (!aceiteResponsavel) {
      setErro(ERRO_RESPONSAVEL_SEM_MARCAR)
      return
    }
    const ok = await rodar(async () => {
      const r = await acoes.cadastrar({ nome, aceiteResponsavel })
      if (!r.ok) return r
      setAcesso({ nome: r.nome, login: r.login, senha: r.senha, redefinido: false })
      return { ok: true as const }
    })
    if (ok) setAberto(false)
  }

  async function redefinir(id: string) {
    setCopiado(false)
    await rodar(async () => {
      const r = await acoes.redefinir(id)
      if (!r.ok) return r
      setAcesso({ nome: r.nome, login: r.login, senha: r.senha, redefinido: true })
      return { ok: true as const }
    })
  }

  async function copiar() {
    if (!acesso) return
    try {
      await navigator.clipboard.writeText(`Login: ${acesso.login}\nSenha provisória: ${acesso.senha}`)
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar. Anote o login e a senha à mão.')
    }
  }

  return { aberto, nome, setNome, aceiteResponsavel, setAceiteResponsavel, acesso, copiado, erro, ocupado, abrir, fechar, cadastrar, redefinir, copiar }
}
