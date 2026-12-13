import { redirect } from 'next/navigation'
import { carregarAvisosDaPessoa } from '@/app/contas/configuracoes/avisos/dados'
import { AvisoNoCelular } from '@/components/AvisoNoCelular'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { chavesDoPapel } from '@/services/avisos-preferencias'

// Configurações › Avisos no celular: o mesmo cartão da aba Contas a pagar, com as três chaves. O tablet (só leitura) não recebe aviso.
export async function AvisosNoCelularServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const { papel, preferencias } = await carregarAvisosDaPessoa(usuario.id)
  const chaves = chavesDoPapel(papel)
  return (
    <>
      <CabecalhoModulo rotulo="Configurações" titulo="Avisos no celular" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-4 px-5 pb-8">
        {chaves.length === 0 ? (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-base text-zinc-800">O tablet da casa só mostra as informações e não recebe avisos.</p>
        ) : (
          <AvisoNoCelular preferencias={preferencias} chaves={chaves} semprePresente />
        )}
      </main>
    </>
  )
}
