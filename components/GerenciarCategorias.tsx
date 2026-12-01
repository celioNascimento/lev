'use client'

import { useState } from 'react'
import { apagarCategoriaAcao, criarCategoriaAcao, renomearCategoriaAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { useModoLinha } from '@/hooks/useModoLinha'

type Resposta = { ok: true } | { ok: false; erro: string }
type Acoes = {
  criar: (d: { nome: string }) => Promise<Resposta>
  renomear: (d: { de: string; para: string }) => Promise<Resposta>
  apagar: (d: { nome: string }) => Promise<Resposta>
}
const ACOES_REAIS: Acoes = { criar: criarCategoriaAcao, renomear: renomearCategoriaAcao, apagar: apagarCategoriaAcao }

const botaoTexto = 'min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque'

export function FormNovaCategoria({ acoes = ACOES_REAIS }: { acoes?: Pick<Acoes, 'criar'> }) {
  const [nome, setNome] = useState('')
  const { enviando, erro, salvou, enviar } = useEnvioSaude(acoes.criar)
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await enviar({ nome })) setNome('') }}>
      <label className="block text-base text-zinc-800">
        Nome da nova categoria
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={40} placeholder="Ex.: Academia" className={campo} />
      </label>
      <Mensagem erro={erro} salvou={salvou} />
      <button type="submit" disabled={enviando} className={`mt-3 ${botao}`}>{enviando ? 'Criando…' : 'Criar categoria'}</button>
    </form>
  )
}

export function LinhaCategoria({ nome, compras, acoes = ACOES_REAIS }: { nome: string; compras: number; acoes?: Pick<Acoes, 'renomear' | 'apagar'> }) {
  const { modo, ver, renomear, apagar } = useModoLinha()
  const [novo, setNovo] = useState(nome)
  const troca = useEnvioSaude(acoes.renomear)
  const exclusao = useEnvioSaude(acoes.apagar)
  const resumo = compras === 0 ? 'Nenhuma compra nos últimos meses' : compras === 1 ? '1 compra nos últimos meses' : `${compras} compras nos últimos meses`

  if (modo === 'renomear') {
    return (
      <li className="py-3">
        <form onSubmit={async (e) => { e.preventDefault(); if (await troca.enviar({ de: nome, para: novo })) ver() }}>
          <label className="block text-base text-zinc-800">
            Novo nome de {nome}
            <input value={novo} onChange={(e) => setNovo(e.target.value)} maxLength={40} className={campo} />
          </label>
          <Mensagem erro={troca.erro} salvou={false} />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={troca.enviando} className={botao}>{troca.enviando ? 'Salvando…' : 'Salvar nome'}</button>
            <button type="button" onClick={() => { setNovo(nome); ver() }} className={botaoTexto}>Cancelar</button>
          </div>
        </form>
      </li>
    )
  }

  if (modo === 'apagar') {
    return (
      <li className="py-3">
        <p className="text-base text-zinc-900">Apagar “{nome}”?</p>
        <p className="mt-1 text-sm text-zinc-600">As compras voltam para a categoria automática e o teto desta categoria some.</p>
        {exclusao.erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{exclusao.erro}</p>}
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={exclusao.enviando} onClick={() => void exclusao.enviar({ nome })} className="rounded-full bg-red-700 px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
            {exclusao.enviando ? 'Apagando…' : 'Apagar categoria'}
          </button>
          <button type="button" onClick={ver} className={botaoTexto}>Cancelar</button>
        </div>
      </li>
    )
  }

  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <span className="min-w-0">
        <span className="block truncate text-base text-zinc-900">{nome}</span>
        <span className="block text-sm text-zinc-600">{resumo}</span>
      </span>
      <span className="flex shrink-0 gap-1">
        <button type="button" onClick={renomear} className={botaoTexto}>Renomear<span className="sr-only"> {nome}</span></button>
        <button type="button" onClick={apagar} className={botaoTexto}>Apagar<span className="sr-only"> {nome}</span></button>
      </span>
    </li>
  )
}
