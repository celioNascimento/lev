'use client'

import { useRouter } from 'next/navigation'
import { salvarMeuNomeAcao } from '@/app/contas/acoes'
import { useNome, type AcaoSalvarNome } from '@/hooks/useNome'
import { NOME_MAX } from '@/lib/perfil'

type Props = {
  nomeAtual: string | null
  rotuloBotao?: string
  // Quando informado, é chamado depois de salvar (além de atualizar a tela).
  aoSalvar?: () => void
  acao?: AcaoSalvarNome
}

// O campo "Como você quer ser chamado(a)?" e o botão de salvar. Serve ao pedido do primeiro acesso e à tela de Configurações.
export function FormNome({ nomeAtual, rotuloBotao = 'Salvar', aoSalvar, acao = salvarMeuNomeAcao }: Props) {
  const router = useRouter()
  const f = useNome(nomeAtual, acao, () => {
    router.refresh()
    aoSalvar?.()
  })
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault()
        void f.salvar()
      }}
      className="flex flex-col gap-3"
    >
      <label className="block text-base font-medium text-zinc-900" htmlFor="nome-pessoa">
        Como você quer ser chamado(a)?
      </label>
      <input
        id="nome-pessoa"
        value={f.nome}
        onChange={(ev) => f.digitar(ev.target.value)}
        maxLength={NOME_MAX + 10}
        autoComplete="given-name"
        autoFocus
        placeholder="Ex.: Célio"
        aria-describedby="nome-ajuda"
        className="block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base"
      />
      <p id="nome-ajuda" className="text-sm text-zinc-600">
        É o nome que as pessoas da sua casa veem no Levia (até {NOME_MAX} letras).
      </p>
      {f.erro ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {f.erro}
        </p>
      ) : null}
      {f.salvo ? (
        <p role="status" className="text-sm font-medium text-lev-destaque">
          Nome salvo.
        </p>
      ) : null}
      <button type="submit" disabled={!f.podeSalvar || (!f.mudou && nomeAtual !== null)} className="rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60">
        {f.salvando ? 'Salvando…' : rotuloBotao}
      </button>
    </form>
  )
}
