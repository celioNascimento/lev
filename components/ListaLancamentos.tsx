'use client'

import { useState } from 'react'
import { apagarLancamentoAcao } from '@/app/contas/acoes'
import { FormLancamento, type ContaParaLancar } from '@/components/FormLancamento'
import { MarcarContaAPagar } from '@/components/MarcarContaAPagar'
import { useAlternar } from '@/hooks/useAlternar'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import type { DadosDaSaida } from '@/lib/financas/contas-a-pagar-da-saida'
import { formatarReais } from '@/lib/financas/formatar'
import type { AcoesLancamento } from '@/hooks/useFormLancamento'
import type { LancamentoManual } from '@/services/financas-repo'

type Apagar = (id: string) => Promise<{ ok: true } | { ok: false; erro: string }>
type Props = { lancamentos: LancamentoManual[]; contas: ContaParaLancar[]; grupos: string[]; hoje: string; apagar?: Apagar; acoes?: AcoesLancamento; contaDaSaida?: DadosDaSaida }

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`

function Linha({ l, contas, grupos, hoje, apagar, acoes, contaDaSaida }: { l: LancamentoManual } & Omit<Props, 'lancamentos'> & { apagar: Apagar }) {
  const edicao = useAlternar()
  const [confirmando, setConfirmando] = useState(false)
  const { enviando, erro, enviar } = useEnvioSaude(apagar)
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-base text-zinc-900">
          {l.descricao}
          <span className="block text-sm text-zinc-600">{dataCurta(l.dia)} · {l.conta} · {l.grupo}</span>
          {l.nota && <span className="block text-sm text-zinc-600">{l.nota}</span>}
        </span>
        <span className={`whitespace-nowrap text-base font-semibold tabular-nums ${l.tipo === 'gasto' ? 'text-lev-vermelho' : 'text-lev-verde'}`}>
          {l.tipo === 'gasto' ? '−' : '+'}{formatarReais(l.valor)}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-1">
        <button type="button" onClick={edicao.abrir} aria-label={`Editar ${l.descricao}`} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">Editar</button>
        {confirmando ? (
          <>
            <button type="button" disabled={enviando} onClick={() => void enviar(l.id)} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-vermelho disabled:opacity-60">Sim, apagar</button>
            <button type="button" onClick={() => setConfirmando(false)} className="min-h-11 rounded-full px-3 text-base text-zinc-700">Não</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} aria-label={`Apagar ${l.descricao}`} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-vermelho">Apagar</button>
        )}
        {l.tipo === 'gasto' && contaDaSaida && (
          <MarcarContaAPagar lancamento={{ id: l.id, descricao: l.descricao, valor: l.valor, dia: l.dia, tipo: l.contaTipo === 'CREDIT' ? 'cartao' : 'manual', grupo: l.grupo }} dados={contaDaSaida} grupos={grupos} />
        )}
      </div>
      {erro && <p role="alert" className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {edicao.aberto && (
        <div className="fixed inset-0 z-20 flex items-end bg-black/40 sm:items-center sm:justify-center" onKeyDown={(e) => e.key === 'Escape' && edicao.fechar()}>
          <div role="dialog" aria-modal="true" aria-label="Editar lançamento" className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-lev-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-medium text-zinc-900">Editar lançamento</h2>
              <button type="button" onClick={edicao.fechar} className="-mr-2 min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque">Fechar</button>
            </div>
            <FormLancamento
              contas={contas}
              grupos={grupos}
              hoje={hoje}
              aoSalvar={edicao.fechar}
              acoes={acoes}
              editando={{ id: l.id, contaId: l.contaId, tipo: l.tipo, valor: String(l.valor).replace('.', ','), data: l.dia, descricao: l.descricao, grupo: l.grupo, nota: l.nota }}
            />
          </div>
        </div>
      )}
    </li>
  )
}

export function ListaLancamentos({ lancamentos, contas, grupos, hoje, apagar = apagarLancamentoAcao, acoes, contaDaSaida }: Props) {
  if (lancamentos.length === 0) return <p className="text-base text-zinc-600">Nada lançado à mão ainda.</p>
  return (
    <ul className="divide-y divide-zinc-100">
      {lancamentos.map((l) => <Linha key={l.id} l={l} contas={contas} grupos={grupos} hoje={hoje} apagar={apagar} acoes={acoes} contaDaSaida={contaDaSaida} />)}
    </ul>
  )
}
