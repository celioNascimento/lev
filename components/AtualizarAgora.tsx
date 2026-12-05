'use client'

import { atualizarAgoraAcao } from '@/app/contas/acoes'
import { botao } from '@/components/camposForm'
import { useAtualizarAgora, type AcaoAtualizar } from '@/hooks/useAtualizarAgora'

type Props = { acao?: AcaoAtualizar } // gancho para teste

// Lê os bancos conectados agora, sem esperar o dia seguinte. A leitura roda em segundo plano.
export function AtualizarAgora({ acao = atualizarAgoraAcao }: Props) {
  const { fase, erro, ocupado, atualizar } = useAtualizarAgora(acao)
  return (
    <div>
      <button type="button" onClick={() => void atualizar()} disabled={ocupado} className={botao}>
        {ocupado ? 'Pedindo…' : 'Atualizar agora'}
      </button>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {fase === 'pronto' && (
        <p role="status" className="mt-2 text-base text-lev-verde">
          Pedido enviado. O Levia está lendo os bancos e a lista acima se atualiza sozinha. Você pode fechar a tela.
        </p>
      )}
    </div>
  )
}
