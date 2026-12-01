'use client'

import { atualizarLancamentoAcao, criarLancamentoAcao } from '@/app/contas/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormLancamento, type AcoesLancamento, type CamposLancamento } from '@/hooks/useFormLancamento'
import { GRUPO_OUTROS } from '@/lib/financas/categorias'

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
}

// Gasto ou entrada lançado à mão (ex.: dinheiro). A categoria e a observação são as mesmas das compras do banco.
export function FormLancamento({ contas, grupos, hoje, editando, aoSalvar, acoes = ACOES_PADRAO }: Props) {
  const inicial: CamposLancamento = editando ?? { contaId: contas[0]?.id ?? '', tipo: 'gasto', valor: '', data: hoje, descricao: '', grupo: GRUPO_OUTROS, nota: '' }
  const { campos, mudar, enviando, erro, salvou, enviar } = useFormLancamento(inicial, acoes, editando?.id, aoSalvar)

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
      <button type="submit" disabled={enviando} className={botao}>{enviando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Lançar'}</button>
    </form>
  )
}
