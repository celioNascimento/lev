'use client'

import { useState } from 'react'
import { botao, campo } from '@/components/camposForm'
import { Folha } from '@/components/Folha'
import { ACOES_CONTA_DA_SAIDA, useContaDaSaida, type AcoesContaDaSaida } from '@/hooks/useContaDaSaida'
import { contasParecidas, explicacaoDoModo, modoDaConta, rascunhoDaConta, recorrenciasDoModo, type DadosDaSaida, type LancamentoDaConta } from '@/lib/financas/contas-a-pagar-da-saida'
import type { Recorrencia } from '@/lib/financas/contas-a-pagar'
import { diaMes } from '@/lib/financas/fatura'
import { formatarReais } from '@/lib/financas/formatar'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const ROTULOS: Record<Recorrencia, string> = { mensal: 'Todo mês', anual: 'Todo ano', avulsa: 'Uma vez' }

type Props = { lancamento: LancamentoDaConta; dados: DadosDaSaida; grupos: string[]; acoes?: AcoesContaDaSaida }

function Formulario({ lancamento: l, dados, grupos, acoes, fechar }: Required<Props> & { fechar: () => void }) {
  const modo = modoDaConta(l, dados.hoje)
  const { campos, mudar, enviando, erro, criar, vincular } = useContaDaSaida(l, rascunhoDaConta(l, grupos), acoes, fechar)
  const parecidas = contasParecidas(l, dados.abertas)
  // Na conta que já nasce paga, o mês do vencimento é o do lançamento: não há o que escolher.
  const mesFixo = modo === 'paga'

  return (
    <Folha titulo="É uma conta a pagar?" fechar={fechar}>
      <p className="mt-1 truncate text-base text-zinc-600">{l.descricao}</p>
      <p className="text-sm text-zinc-600">{formatarReais(l.valor)} em {diaMes(l.dia)}</p>

      {parecidas.length > 0 && (
        <section aria-label="Contas parecidas" className="mt-4">
          <h3 className="text-base font-semibold text-zinc-900">Já está cadastrada?</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {parecidas.map((c) => (
              <li key={c.contaId}>
                <button
                  type="button"
                  disabled={enviando}
                  onClick={() => void vincular(c.contaId, c.competencia)}
                  className="min-h-14 w-full rounded-xl px-4 py-2 text-left ring-1 ring-lev-azul disabled:opacity-60"
                >
                  <span className="block text-base font-semibold text-lev-destaque">Vincular à conta {c.nome}</span>
                  <span className="block text-sm text-zinc-600">Vence {diaMes(c.vencimento)} · estimada em {formatarReais(c.valorEstimado)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-base font-semibold text-zinc-900">Ou crie uma conta nova</p>
        </section>
      )}

      <form onSubmit={(e) => { e.preventDefault(); void criar() }} className="mt-3 flex flex-col gap-3">
        <p className="rounded-xl bg-zinc-50 px-3 py-2 text-base text-zinc-700">{explicacaoDoModo(modo, l.dia)}</p>
        <label className="block text-base text-zinc-800">
          Nome
          <input value={campos.nome} onChange={(e) => mudar('nome', e.target.value)} maxLength={40} className={campo} />
        </label>
        <fieldset className="flex gap-2">
          <legend className="sr-only">Quando vence</legend>
          {recorrenciasDoModo(modo).map((r) => (
            <label key={r} className={`flex min-h-12 flex-1 items-center justify-center rounded-xl border text-base font-semibold ${campos.recorrencia === r ? 'border-lev-azul bg-lev-azul/10 text-lev-destaque' : 'border-zinc-300 text-zinc-700'}`}>
              <input type="radio" name="recorrencia" value={r} checked={campos.recorrencia === r} onChange={() => mudar('recorrencia', r)} className="sr-only" />
              {ROTULOS[r]}
            </label>
          ))}
        </fieldset>
        {campos.recorrencia === 'avulsa' ? (
          <p className="text-base text-zinc-700">Vence em {diaMes(l.dia)}, o dia do lançamento.</p>
        ) : (
          <div className="flex gap-3">
            {campos.recorrencia === 'anual' && !mesFixo && (
              <label className="block flex-1 text-base text-zinc-800">
                Mês
                <select value={campos.mes} onChange={(e) => mudar('mes', e.target.value)} className={campo}>
                  {MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
            )}
            <label className="block flex-1 text-base text-zinc-800">
              Dia do vencimento
              <input inputMode="numeric" value={campos.dia} onChange={(e) => mudar('dia', e.target.value)} placeholder="1 a 31" className={campo} />
            </label>
          </div>
        )}
        <label className="block text-base text-zinc-800">
          Valor estimado (R$)
          <input inputMode="decimal" value={campos.valor} onChange={(e) => mudar('valor', e.target.value)} className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Categoria
          <select value={campos.grupo} onChange={(e) => mudar('grupo', e.target.value)} className={campo}>
            {campos.grupo === '' && <option value="">Escolha a categoria</option>}
            {grupos.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
        <label className="block text-base text-zinc-800">
          Subcategoria (opcional)
          <input value={campos.sub} onChange={(e) => mudar('sub', e.target.value)} maxLength={40} className={campo} />
        </label>
        {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
        <button type="submit" disabled={enviando || campos.grupo === ''} className={botao}>{enviando ? 'Criando…' : 'Criar conta'}</button>
      </form>
    </Folha>
  )
}

// "É uma conta a pagar?": transforma esta saída (ou compra do cartão) numa conta a pagar, ou liga-a a uma conta que já existe.
// Some quando o lançamento já pertence a um pagamento ou já originou uma conta.
export function MarcarContaAPagar({ lancamento, dados, grupos, acoes = ACOES_CONTA_DA_SAIDA }: Props) {
  const [aberto, setAberto] = useState(false)
  if (dados.ligadas.includes(lancamento.id)) return null
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="min-h-9 rounded-lg text-sm text-lev-destaque underline decoration-lev-azul/30 underline-offset-4">
        É uma conta a pagar?
        <span className="sr-only"> em {lancamento.descricao}</span>
      </button>
      {aberto && <Formulario lancamento={lancamento} dados={dados} grupos={grupos} acoes={acoes} fechar={() => setAberto(false)} />}
    </>
  )
}
