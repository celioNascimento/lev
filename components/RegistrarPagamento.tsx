'use client'

import { useState } from 'react'
import { desmarcarFaturaPagaAcao, marcarFaturaPagaAcao } from '@/app/contas/acoes'
import { campo, Mensagem } from '@/components/camposForm'
import { useEnvioSaude } from '@/hooks/useEnvioSaude'
import { diaMes } from '@/lib/financas/fatura'

type Resposta = { ok: true } | { ok: false; erro: string }
export type AcoesPagamento = {
  marcar: (d: { contaId: string; mes: string; pagoEm: string }) => Promise<Resposta>
  desmarcar: (d: { contaId: string; mes: string }) => Promise<Resposta>
}
type Props = {
  contaId: string
  mes: string // mês do vencimento da fatura
  hoje: string // AAAA-MM-DD, já vem do servidor
  // Dia do pagamento marcado à mão, quando houver.
  pagaEm: string | null
  // Já paga pela conta conectada: não há o que registrar.
  pagaNoBanco?: boolean
  acoes?: AcoesPagamento
}

const ACOES_REAIS: AcoesPagamento = { marcar: marcarFaturaPagaAcao, desmarcar: desmarcarFaturaPagaAcao }

// "Registrar pagamento": marca a fatura como paga quando o pagamento foi feito fora da conta conectada.
// Não cria saída na conta; só guarda o dia. Dá para desfazer.
export function RegistrarPagamento({ contaId, mes, hoje, pagaEm, pagaNoBanco = false, acoes = ACOES_REAIS }: Props) {
  const [aberto, setAberto] = useState(false)
  const [dia, setDia] = useState(hoje)
  const marcar = useEnvioSaude(acoes.marcar)
  const desmarcar = useEnvioSaude(acoes.desmarcar)

  if (pagaNoBanco && !pagaEm) return null

  if (pagaEm) {
    return (
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <span className="text-sm text-zinc-600">Paga em {diaMes(pagaEm)}</span>
        <button type="button" disabled={desmarcar.enviando} onClick={() => void desmarcar.enviar({ contaId, mes })} className="min-h-11 rounded-full px-3 text-base font-semibold text-lev-destaque disabled:opacity-60">
          Desfazer
        </button>
        {desmarcar.erro && <p role="alert" className="basis-full rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{desmarcar.erro}</p>}
      </div>
    )
  }

  return (
    <>
      <button type="button" aria-expanded={aberto} onClick={() => setAberto((v) => !v)} className="ml-auto min-h-10 rounded-full bg-lev-azul px-4 text-sm font-semibold text-white">
        Registrar pagamento
      </button>
      {aberto && (
        <form
          className="basis-full rounded-xl bg-zinc-50 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            void marcar.enviar({ contaId, mes, pagoEm: dia }).then((ok) => ok && setAberto(false))
          }}
        >
          <label className="block text-base text-zinc-800">
            Dia em que a fatura foi paga
            <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className={campo} />
          </label>
          <p className="mt-1 text-sm text-zinc-600">Use quando o pagamento saiu de outra conta. O Levia só marca a fatura como paga; nada é lançado na conta.</p>
          <button type="submit" disabled={marcar.enviando} className="mt-3 min-h-11 rounded-full bg-lev-azul px-5 text-base font-semibold text-white disabled:opacity-60">
            Confirmar pagamento
          </button>
          <Mensagem erro={marcar.erro} salvou={false} />
        </form>
      )}
    </>
  )
}
