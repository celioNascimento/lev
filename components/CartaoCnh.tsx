'use client'

import { adicionarCnhAcao } from '@/app/veiculos/acoes'
import { botao, campo } from '@/components/camposForm'
import { LinhaVencimento } from '@/components/LinhaVencimento'
import { useAlternar } from '@/hooks/useAlternar'
import { useFormCnh, type AcoesCnh } from '@/hooks/useFormCnh'
import type { VencimentoVisto } from '@/lib/veiculos/vencimentos-tela'

const cartao = 'rounded-2xl bg-lev-card p-5 shadow-sm ring-1 ring-zinc-200'
const ACOES_REAIS: AcoesCnh = { adicionar: adicionarCnhAcao }

function Cadastro({ fechar, acoes }: { fechar: () => void; acoes: AcoesCnh }) {
  const f = useFormCnh({ acoes, aoSalvar: fechar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="mt-2 flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        Validade da CNH
        <input type="date" value={f.data} onChange={(e) => f.setData(e.target.value)} className={campo} />
      </label>
      {f.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{f.erro}</p>}
      <button type="submit" disabled={f.enviando} className={botao}>{f.enviando ? 'Salvando…' : 'Salvar CNH'}</button>
    </form>
  )
}

// A CNH da pessoa (só ela vê; fica no espaço Meu). Sem CNH cadastrada, pede a validade; com ela, mostra o vencimento e as ações.
export function CartaoCnh({ cnh, acoes = ACOES_REAIS }: { cnh: VencimentoVisto | null; acoes?: AcoesCnh }) {
  const novo = useAlternar()
  return (
    <section aria-label="CNH" className={cartao}>
      <h2 className="text-xl font-medium text-zinc-900">Minha CNH</h2>
      {cnh ? (
        <ul><LinhaVencimento vencimento={cnh} /></ul>
      ) : novo.aberto ? (
        <Cadastro fechar={novo.fechar} acoes={acoes} />
      ) : (
        <div className="mt-2">
          <p className="text-base text-zinc-600">Cadastre a validade da sua CNH para o Levia mostrar quando estiver perto de vencer. Só você vê.</p>
          <button type="button" onClick={novo.abrir} className="mt-2 min-h-11 rounded-full bg-lev-azul px-4 text-base font-semibold text-white">Cadastrar CNH</button>
        </div>
      )}
    </section>
  )
}
