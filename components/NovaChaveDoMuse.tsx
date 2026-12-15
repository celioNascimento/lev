'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ACOES_DAS_CHAVES, useChavesDoMuse, type AcoesDasChaves } from '@/hooks/useChavesDoMuse'
import { ESCOPOS } from '@/lib/muse/agenda-pedidos'
import { LIMITE_DE_CHAVES_ATIVAS, MAX_NOME, VALIDADE_DIAS } from '@/lib/muse/chave'
import { ROTA_CHAVES_DO_MUSE } from '@/lib/muse/rotas'
import { ESCOPO_NA_TELA } from '@/lib/muse/textos'

type Props = { ativas: number; acoes?: AcoesDasChaves } // `acoes`: gancho para teste

const classeBotao = 'min-h-12 rounded-xl px-5 text-base font-medium disabled:opacity-60'

// Gerar uma chave do Muse. A chave aparece UMA vez, ao ser gerada: enquanto ela está na tela, só ela aparece (copiar e "Já guardei a chave", que leva a Minhas chaves).
export function NovaChaveDoMuse({ ativas, acoes = ACOES_DAS_CHAVES }: Props) {
  const f = useChavesDoMuse(acoes)
  const router = useRouter()
  const [copiou, setCopiou] = useState(false)

  async function copiar() {
    if (!f.chaveNova) return
    try {
      await navigator.clipboard.writeText(f.chaveNova)
      setCopiou(true)
    } catch {
      setCopiou(false)
    }
  }

  if (f.chaveNova) {
    return (
      <section aria-label="Chave nova" className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4">
        <h2 className="text-base font-semibold text-zinc-900">Sua chave nova</h2>
        <p className="text-base text-zinc-800">Ela aparece só agora. Copie e cole direto no cofre de credenciais do Muse. Não cole em conversa nem em código.</p>
        <code data-testid="chave-nova" className="break-all rounded-xl bg-lev-card p-3 text-sm text-zinc-900">
          {f.chaveNova}
        </code>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void copiar()} className={`${classeBotao} bg-lev-azul text-white`}>
            {copiou ? 'Copiada' : 'Copiar chave'}
          </button>
          <button
            type="button"
            onClick={() => {
              setCopiou(false)
              f.esquecerChave()
              router.push(ROTA_CHAVES_DO_MUSE)
            }}
            className={`${classeBotao} border border-zinc-300 text-zinc-900`}
          >
            Já guardei a chave
          </button>
        </div>
      </section>
    )
  }

  const noLimite = ativas >= LIMITE_DE_CHAVES_ATIVAS
  return (
    <section aria-label="Gerar chave" className="flex flex-col gap-3">
      {f.erro && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">
          {f.erro}
        </p>
      )}
      <p className="text-sm text-zinc-600">
        Vale {VALIDADE_DIAS} dias e você pode ter até {LIMITE_DE_CHAVES_ATIVAS} ativas ({ativas} agora).
      </p>
      <label className="flex flex-col gap-1 text-base text-zinc-900">
        Nome da chave
        <input value={f.nome} onChange={(e) => f.setNome(e.target.value)} maxLength={MAX_NOME} placeholder="Ex.: Muse do Célio" className="min-h-12 rounded-xl border border-zinc-300 px-3" />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-base text-zinc-900">O que o Muse pode fazer</legend>
        {ESCOPOS.map((e) => (
          <label key={e} className="flex items-start gap-3 rounded-xl border border-zinc-300 p-3 text-base text-zinc-900">
            <input type="radio" name="escopo-da-chave" value={e} checked={f.escopo === e} onChange={() => f.setEscopo(e)} className="mt-1 size-5" />
            <span className="flex flex-col">
              <span className="font-medium">{ESCOPO_NA_TELA[e].rotulo}</span>
              <span className="text-sm text-zinc-700">{ESCOPO_NA_TELA[e].descricao}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {noLimite && (
        <p className="text-base text-zinc-800">
          Você já tem {LIMITE_DE_CHAVES_ATIVAS} chaves ativas. Revogue uma em{' '}
          <Link href={ROTA_CHAVES_DO_MUSE} className="font-medium text-lev-destaque">
            Minhas chaves
          </Link>{' '}
          para gerar outra.
        </p>
      )}
      <button type="button" disabled={f.ocupado || f.nome.trim() === '' || noLimite} onClick={() => void f.criar()} className={`${classeBotao} self-start bg-lev-azul text-white`}>
        {f.ocupado ? 'Gerando…' : 'Gerar chave'}
      </button>
    </section>
  )
}
