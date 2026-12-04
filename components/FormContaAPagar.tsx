'use client'

import { botao, campo } from '@/components/camposForm'
import { ACOES_CONTAS_A_PAGAR, useFormContaAPagar, type AcoesContasAPagar, type CamposConta } from '@/hooks/useContasAPagar'
import type { Recorrencia } from '@/lib/financas/contas-a-pagar'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const TIPOS: { valor: Recorrencia; rotulo: string }[] = [
  { valor: 'mensal', rotulo: 'Todo mês' },
  { valor: 'anual', rotulo: 'Todo ano' },
  { valor: 'avulsa', rotulo: 'Uma vez' },
]

type Props = {
  grupos: string[]
  // Quando informado, edita esta conta (nome, categoria e valor estimado) em vez de criar uma nova.
  editando?: { id: string; nome: string; grupo: string; sub: string | null; valorEstimado: number }
  aoConcluir: () => void
  acoes?: AcoesContasAPagar
}

// Cadastro de uma conta a pagar: fixa (todo mês), anual ou avulsa. Categoria obrigatória; subcategoria opcional.
export function FormContaAPagar({ grupos, editando, aoConcluir, acoes = ACOES_CONTAS_A_PAGAR }: Props) {
  const inicial: CamposConta = {
    nome: editando?.nome ?? '', grupo: editando?.grupo ?? grupos[0] ?? '', sub: editando?.sub ?? '',
    valor: editando ? String(editando.valorEstimado).replace('.', ',') : '', recorrencia: 'mensal', dia: '', mes: '1', data: '',
  }
  const { campos, mudar, enviando, erro, enviar } = useFormContaAPagar(inicial, acoes, editando?.id, aoConcluir)
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar() }} className="mt-3 flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        Nome
        <input value={campos.nome} onChange={(e) => mudar('nome', e.target.value)} maxLength={30} placeholder="Ex.: Luz" className={campo} />
      </label>
      {!editando && (
        <fieldset className="flex gap-2">
          <legend className="sr-only">Quando vence</legend>
          {TIPOS.map((t) => (
            <label key={t.valor} className={`flex min-h-12 flex-1 items-center justify-center rounded-xl border text-base font-semibold ${campos.recorrencia === t.valor ? 'border-lev-azul bg-lev-azul/10 text-lev-destaque' : 'border-zinc-300 text-zinc-700'}`}>
              <input type="radio" name="recorrencia" value={t.valor} checked={campos.recorrencia === t.valor} onChange={() => mudar('recorrencia', t.valor)} className="sr-only" />
              {t.rotulo}
            </label>
          ))}
        </fieldset>
      )}
      {!editando && campos.recorrencia === 'avulsa' && (
        <label className="block text-base text-zinc-800">
          Vence em
          <input type="date" value={campos.data} onChange={(e) => mudar('data', e.target.value)} className={campo} />
        </label>
      )}
      {!editando && campos.recorrencia !== 'avulsa' && (
        <div className="flex gap-3">
          {campos.recorrencia === 'anual' && (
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
        <input inputMode="decimal" value={campos.valor} onChange={(e) => mudar('valor', e.target.value)} placeholder="0,00" className={campo} />
      </label>
      <label className="block text-base text-zinc-800">
        Categoria
        <select value={campos.grupo} onChange={(e) => mudar('grupo', e.target.value)} className={campo}>
          {grupos.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label className="block text-base text-zinc-800">
        Subcategoria (opcional)
        <input value={campos.sub} onChange={(e) => mudar('sub', e.target.value)} maxLength={40} className={campo} />
      </label>
      {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Adicionar conta'}</button>
    </form>
  )
}
