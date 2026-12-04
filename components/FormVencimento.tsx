'use client'

import { adicionarVencimentoAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { useFormVencimento, type AcoesFormVencimento } from '@/hooks/useFormVencimento'
import { ROTULO_VENCIMENTO, type TipoVencimento } from '@/lib/veiculos/vencimentos'

const ACOES_REAIS: AcoesFormVencimento = { adicionar: adicionarVencimentoAcao }

// Novo vencimento do veículo: escolhe o que é (IPVA, licenciamento, seguro, ou outro com nome) e a data.
export function FormVencimento({ veiculoId, faltam, aoSalvar, acoes = ACOES_REAIS }: { veiculoId: string; faltam: TipoVencimento[]; aoSalvar?: () => void; acoes?: AcoesFormVencimento }) {
  const opcoes: TipoVencimento[] = [...faltam, 'outro']
  const f = useFormVencimento({ veiculoId, tipoInicial: opcoes[0], acoes, aoSalvar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        O que vence?
        <select value={f.tipo} onChange={(e) => f.setTipo(e.target.value as TipoVencimento)} className={campo}>
          {opcoes.map((t) => <option key={t} value={t}>{ROTULO_VENCIMENTO[t]}</option>)}
        </select>
      </label>
      {f.tipo === 'outro' && (
        <label className="block text-base text-zinc-800">
          Nome (ex.: Vistoria)
          <input value={f.nome} onChange={(e) => f.setNome(e.target.value)} maxLength={60} className={campo} />
        </label>
      )}
      <label className="block text-base text-zinc-800">
        Vence em
        <input type="date" value={f.data} onChange={(e) => f.setData(e.target.value)} className={campo} />
      </label>
      {f.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{f.erro}</p>}
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Salvar vencimento'}</button>
    </form>
  )
}
