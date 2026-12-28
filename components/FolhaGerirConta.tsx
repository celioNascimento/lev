'use client'

import { useState } from 'react'
import { Folha } from '@/components/Folha'
import { FormContaAPagar } from '@/components/FormContaAPagar'
import { ValorDoMesConta } from '@/components/ValorDoMesConta'
import { campo } from '@/components/camposForm'
import { ACOES_CONTAS_A_PAGAR, useGerirConta, type AcoesContasAPagar } from '@/hooks/useContasAPagar'
import type { OcorrenciaConta } from '@/lib/financas/contas-a-pagar'
import { deslocarMes } from '@/lib/financas/periodo'

// aoVincular só vem quando há como vincular esta conta ao extrato (aberta, ou paga pelo banco sem ligação).
type Props = { conta: OcorrenciaConta; grupos: string[]; fechar: () => void; aoVincular?: () => void; acoes?: AcoesContasAPagar }

const botaoSecundario = 'min-h-12 w-full rounded-full border border-zinc-300 px-5 text-base font-semibold text-zinc-800 disabled:opacity-60'

// As opções de uma conta: desmarcar como paga, valor deste mês, editar, encerrar a partir de um mês e excluir.
export function FolhaGerirConta({ conta, grupos, fechar, aoVincular, acoes = ACOES_CONTAS_A_PAGAR }: Props) {
  const { enviando, erro, desmarcar, encerrar, excluir } = useGerirConta(acoes, fechar)
  const [mesFim, setMesFim] = useState(deslocarMes(conta.competencia, 1))
  const [confirmaExcluir, setConfirmaExcluir] = useState(false)
  const paga = conta.pagamento !== null

  return (
    <Folha titulo={conta.nome} fechar={fechar}>
      {aoVincular && (
        <div className="mt-3">
          <button type="button" disabled={enviando} onClick={aoVincular} className={botaoSecundario}>
            {paga ? 'Vincular ao extrato' : 'Vincular a um lançamento'}
          </button>
          <p className="mt-1 px-1 text-sm text-zinc-600">{paga ? 'Liga esta conta paga a uma saída do extrato.' : 'Escolha a saída do extrato que é desta conta.'}</p>
        </div>
      )}
      {paga && conta.pagamento && (
        <div className="mt-3">
          <button type="button" disabled={enviando} onClick={() => void desmarcar(conta.contaId, conta.competencia)} className={botaoSecundario}>
            Desmarcar como paga
          </button>
          {conta.pagamento.forma === 'dinheiro' && <p className="mt-1 px-1 text-sm text-zinc-600">O gasto em dinheiro que o Levia lançou também será apagado.</p>}
        </div>
      )}
      {!paga && conta.recorrencia !== 'avulsa' && <ValorDoMesConta conta={conta} fechar={fechar} acoes={acoes} />}
      <h3 className="mt-5 text-base font-medium text-zinc-900">Editar conta</h3>
      {conta.recorrencia !== 'avulsa' && <p className="mt-1 text-sm text-zinc-600">O valor estimado vale para todos os meses sem valor próprio.</p>}
      <FormContaAPagar
        grupos={grupos.includes(conta.grupo) ? grupos : [conta.grupo, ...grupos]}
        editando={{ id: conta.contaId, nome: conta.nome, grupo: conta.grupo, sub: conta.sub, valorEstimado: conta.valorDaConta }}
        aoConcluir={fechar}
        acoes={acoes}
      />
      {conta.recorrencia !== 'avulsa' && (
        <div className="mt-5">
          <h3 className="text-base font-medium text-zinc-900">Encerrar a conta</h3>
          <p className="mt-1 text-sm text-zinc-600">Os meses anteriores continuam no histórico. Dali em diante a conta não aparece mais.</p>
          <label className="mt-2 block text-base text-zinc-800">
            A partir de
            <input type="month" value={mesFim} onChange={(e) => setMesFim(e.target.value)} className={campo} />
          </label>
          <button type="button" disabled={enviando} onClick={() => void encerrar(conta.contaId, mesFim)} className={`${botaoSecundario} mt-2`}>
            Encerrar a partir deste mês
          </button>
        </div>
      )}
      <div className="mt-5">
        {confirmaExcluir ? (
          <div className="flex flex-col gap-2">
            <p className="text-base text-zinc-800">Excluir {conta.nome} apaga a conta e o histórico de pagamentos dela. Os gastos já lançados ficam. Confirma?</p>
            <button type="button" disabled={enviando} onClick={() => void excluir(conta.contaId)} className="min-h-12 w-full rounded-full bg-red-700 px-5 text-base font-semibold text-white disabled:opacity-60">
              Sim, excluir a conta
            </button>
            <button type="button" onClick={() => setConfirmaExcluir(false)} className={botaoSecundario}>Não excluir</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmaExcluir(true)} className={`${botaoSecundario} text-red-700`}>Excluir conta</button>
        )}
      </div>
      {erro && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </Folha>
  )
}
