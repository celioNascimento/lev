'use client'

import { registrarKmAcao } from '@/app/veiculos/acoes'
import { botao, campo, Mensagem } from '@/components/camposForm'
import { useFormKm, type AcaoKm } from '@/hooks/useFormKm'

// "Atualizar km": a pessoa olha o painel e digita. O km só pode crescer com o tempo (o servidor confere).
export function FormLeituraKm({ veiculoId, hoje, registrar = registrarKmAcao, aoSalvar }: { veiculoId: string; hoje: string; registrar?: AcaoKm; aoSalvar?: () => void }) {
  const f = useFormKm({ veiculoId, hoje, registrar, aoSalvar })
  return (
    <form onSubmit={(e) => { e.preventDefault(); void f.enviar() }} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-zinc-800">
          Km do painel
          <input value={f.km} onChange={(e) => f.setKm(e.target.value)} inputMode="numeric" placeholder="45.320" className={campo} />
        </label>
        <label className="block text-base text-zinc-800">
          Data
          <input type="date" value={f.data} max={hoje} onChange={(e) => f.setData(e.target.value)} className={campo} />
        </label>
      </div>
      <Mensagem erro={f.erro} salvou={false} />
      <button type="submit" disabled={f.enviando} className={botao}>
        {f.enviando ? 'Salvando…' : 'Salvar km'}
      </button>
    </form>
  )
}
