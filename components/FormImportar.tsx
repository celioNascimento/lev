'use client'

import { confirmarImportacaoAcao, previaImportacaoAcao } from '@/app/contas/importar/acoes'
import { botao, campo } from '@/components/camposForm'
import { PreviaImportacao } from '@/components/PreviaImportacao'
import { useImportar, type AcoesImportar } from '@/hooks/useImportar'

export type DestinoImportacao = { id: string; nome: string; tipo: 'BANK' | 'CREDIT' }
type Props = { destinos: DestinoImportacao[]; acoes?: AcoesImportar }

const ACOES_PADRAO: AcoesImportar = {
  previa: (e) => previaImportacaoAcao(e),
  confirmar: (e) => confirmarImportacaoAcao(e),
}

// Escolher a conta e os arquivos, conferir a prévia e confirmar. Nada é gravado antes do botão "Importar".
export function FormImportar({ destinos, acoes = ACOES_PADRAO }: Props) {
  const i = useImportar(destinos[0]?.id ?? '', acoes)
  if (destinos.length === 0) return <p className="text-base text-zinc-600">Conecte um banco primeiro: a importação entra numa conta que já existe.</p>
  const ocupado = i.fase === 'lendo' || i.fase === 'gravando'

  if (i.fase === 'feito') {
    const total = i.resultado.reduce((s, r) => s + r.gravadas, 0)
    return (
      <div>
        <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-base text-lev-verde">
          Pronto: {total} lançamentos importados de {i.resultado.length} {i.resultado.length === 1 ? 'arquivo' : 'arquivos'}.
        </p>
        <p className="mt-2 text-base text-zinc-600">Se algo não ficou certo, use &ldquo;Desfazer&rdquo; na lista abaixo.</p>
        <button type="button" onClick={i.recomecar} className={`${botao} mt-3`}>Importar mais arquivos</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="block text-base text-zinc-800">
        Conta que vai receber
        <select value={i.contaId} onChange={(e) => i.mudarConta(e.target.value)} disabled={ocupado} className={campo}>
          {destinos.map((d) => <option key={d.id} value={d.id}>{d.nome}</option>)}
        </select>
      </label>
      <label className="block text-base text-zinc-800">
        Arquivos do Nubank (CSV ou OFX)
        <input
          key={`${i.contaId}-${i.fase === 'escolher'}`}
          type="file"
          multiple
          accept=".csv,.ofx,text/csv"
          disabled={ocupado}
          onChange={(e) => void i.escolher(Array.from(e.target.files ?? []))}
          className={campo}
        />
      </label>
      {i.fase === 'lendo' && <p role="status" className="text-base text-zinc-600">Lendo os arquivos…</p>}
      {i.erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{i.erro}</p>}
      {i.previa && (i.fase === 'previa' || i.fase === 'gravando') && (
        <>
          <p className="text-base text-zinc-700">Conferido contra o que já está em <strong>{i.previa.contaNome}</strong>. Nada foi gravado ainda.</p>
          <PreviaImportacao arquivos={i.previa.arquivos} contaTipo={i.previa.contaTipo} meses={i.meses} aoMudarMes={i.mudarMes} />
          <button type="button" onClick={() => void i.confirmar()} disabled={!i.podeConfirmar || ocupado} className={botao}>
            {i.fase === 'gravando' ? 'Importando…' : 'Importar'}
          </button>
          {!i.podeConfirmar && i.fase === 'previa' && <p className="text-base text-zinc-600">Não há nada novo para importar, ou falta o mês da fatura de algum arquivo.</p>}
        </>
      )}
    </div>
  )
}
