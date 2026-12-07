'use client'

import { atualizarAgoraAcao } from '@/app/contas/acoes'
import { CartaoDaLista, LinhaBotao } from '@/components/ListaDeCards'
import { useAtualizarAgora, type AcaoAtualizar } from '@/hooks/useAtualizarAgora'
import { linhaAtualizarSaldos } from '@/lib/atualizar-saldos'

type Props = { acao?: AcaoAtualizar } // gancho para teste

// A linha "Atualizar saldos" do ⋮: pede a leitura dos bancos (que roda em segundo plano no servidor) e a tela se recarrega sozinha.
// O menu fica aberto para mostrar o resultado; quem decide se a linha aparece é o servidor (`AtualizarSaldosNaBarra`).
export function LinhaAtualizarSaldos({ acao = atualizarAgoraAcao }: Props) {
  const { fase, erro, ocupado, atualizar } = useAtualizarAgora(acao)
  return (
    <>
      <CartaoDaLista titulo={null} variante="folha">
        <LinhaBotao item={linhaAtualizarSaldos(fase)} aoTocar={() => { if (!ocupado) void atualizar() }} />
      </CartaoDaLista>
      {erro && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
    </>
  )
}
