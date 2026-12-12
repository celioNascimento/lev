'use client'

import Link from 'next/link'
import { atualizarLancamentoAcao, buscarParecidosAcao, criarLancamentoAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormLancamento, type AcoesLancamento, type CamposLancamento } from '@/hooks/useFormLancamento'
import { GRUPO_OUTROS } from '@/lib/financas/categorias'
import { formatarReais } from '@/lib/financas/formatar'
import type { CandidatoBanco } from '@/lib/financas/pares-manual-banco'

export type ContaParaLancar = { id: string; nome: string }
type Props = {
  contas: ContaParaLancar[]
  grupos: string[]
  hoje: string
  // Quando informado, edita este lançamento em vez de criar um novo.
  editando?: { id: string } & CamposLancamento
  aoSalvar?: () => void
  acoes?: AcoesLancamento
}

const ACOES_PADRAO: AcoesLancamento = {
  criar: (c) => criarLancamentoAcao(c),
  atualizar: (c) => atualizarLancamentoAcao(c),
  parecidos: (c) => buscarParecidosAcao(c),
}

const dataCurta = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
const linkDoExtrato = (c: CandidatoBanco) => (c.contaId ? `/contas/extrato?conta=${c.contaId}&mes=${c.dia.slice(0, 7)}` : '/contas')

// Gasto ou entrada lançado à mão (ex.: dinheiro). A categoria e a observação são as mesmas das compras do banco.
export function FormLancamento({ contas, grupos, hoje, editando, aoSalvar, acoes = ACOES_PADRAO }: Props) {
  const inicial: CamposLancamento = editando ?? { contaId: contas[0]?.id ?? '', tipo: 'gasto', valor: '', data: hoje, descricao: '', grupo: GRUPO_OUTROS, nota: '' }
  const { campos, mudar, enviando, erro, salvou, enviar, parecidos, jaNoBanco, ehOMesmo, naoEh, fecharAviso } = useFormLancamento(inicial, acoes, editando?.id, aoSalvar)

  if (contas.length === 0) return <p className="text-base text-zinc-600">Crie uma conta (como Dinheiro) para começar a lançar.</p>
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar() }} className="flex flex-col gap-3">
      <fieldset className="flex gap-2">
        <legend className="sr-only">Tipo</legend>
        {(['gasto', 'entrada'] as const).map((t) => (
          <label key={t} className={`flex min-h-12 flex-1 items-center justify-center rounded-xl border text-base font-semibold ${campos.tipo === t ? 'border-lev-azul bg-lev-azul/10 text-lev-destaque' : 'border-zinc-300 text-zinc-700'}`}>
            <input type="radio" name="tipo" value={t} checked={campos.tipo === t} onChange={() => mudar('tipo', t)} className="sr-only" />
            {t === 'gasto' ? 'Gasto' : 'Entrada'}
          </label>
        ))}
      </fieldset>
      <label className="block text-base text-zinc-800">
        Conta
        <select value={campos.contaId} onChange={(e) => mudar('contaId', e.target.value)} disabled={Boolean(editando)} className={campo}>
          {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <label className="block text-base text-zinc-800">
        Valor (R$)
        <input inputMode="decimal" value={campos.valor} onChange={(e) => mudar('valor', e.target.value)} placeholder="0,00" className={campo} />
      </label>
      <label className="block text-base text-zinc-800">
        Descrição
        <input value={campos.descricao} onChange={(e) => mudar('descricao', e.target.value)} maxLength={80} placeholder="Ex.: Padaria" className={campo} />
      </label>
      <label className="block text-base text-zinc-800">
        Data
        <input type="date" value={campos.data} max={hoje} onChange={(e) => mudar('data', e.target.value)} className={campo} />
      </label>
      <label className="block text-base text-zinc-800">
        Categoria
        <select value={campos.grupo} onChange={(e) => mudar('grupo', e.target.value)} className={campo}>
          {grupos.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label className="block text-base text-zinc-800">
        Observação (opcional)
        <textarea value={campos.nota} onChange={(e) => mudar('nota', e.target.value)} maxLength={200} rows={2} className={campo} />
      </label>
      <Mensagem erro={erro} salvou={salvou} />
      {jaNoBanco && (
        <p role="status" className="text-base text-zinc-800">
          Certo, não lancei de novo. O gasto já está no banco ({dataCurta(jaNoBanco.dia)}, {formatarReais(jaNoBanco.valor)}). <Link href={linkDoExtrato(jaNoBanco)} className="font-medium text-lev-destaque underline">Ver no extrato</Link>
        </p>
      )}
      {parecidos && parecidos.length > 0 ? (
        <div role="group" aria-label="O banco já trouxe um gasto parecido" className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
          <p className="text-base font-medium text-amber-900">O banco já trouxe {parecidos.length === 1 ? 'este gasto' : 'gastos parecidos'}. É o mesmo?</p>
          <ul className="mt-2 space-y-3">
            {parecidos.map((c) => (
              <li key={c.id}>
                <p className="text-base text-zinc-900">{c.descricao} · {dataCurta(c.dia)} · {formatarReais(c.valor)}{c.mesmaConta ? ' · mesma conta' : ''}</p>
                <button type="button" onClick={() => ehOMesmo(c)} className="mt-1 min-h-12 rounded-xl bg-lev-verde px-4 text-base font-medium text-white">É esse: não lançar</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={enviando} onClick={naoEh} className="min-h-12 rounded-xl px-4 text-base text-zinc-800 ring-1 ring-zinc-300 disabled:opacity-60">{enviando ? 'Salvando…' : 'Não, é outro: lançar'}</button>
            <button type="button" onClick={fecharAviso} className="min-h-12 rounded-xl px-4 text-base text-zinc-700">Voltar</button>
          </div>
        </div>
      ) : (
        <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Lançar'}</button>
      )}
    </form>
  )
}
