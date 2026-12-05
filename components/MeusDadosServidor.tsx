import { redirect } from 'next/navigation'
import { CabecalhoModulo } from '@/components/CabecalhoModulo'
import { MeusDados } from '@/components/MeusDados'
import { obterUsuarioAtual } from '@/lib/auth/sessao'
import { criarClienteAdmin } from '@/lib/supabase/admin'
import { reunirMeusDados, resumirPorGrupo } from '@/services/meus-dados'
import { criarMeusDadosRepo } from '@/services/meus-dados-repo'

// Lê a sessão no servidor e monta o resumo do que o Levia guarda sobre a pessoa.
export async function MeusDadosServidor() {
  const usuario = await obterUsuarioAtual()
  if (!usuario) redirect('/entrar')
  const arquivo = await reunirMeusDados(criarMeusDadosRepo(criarClienteAdmin()), usuario.id, new Date())
  return (
    <>
      <CabecalhoModulo rotulo="Privacidade" titulo="Meus dados" voltar={{ href: '/contas/configuracoes', rotulo: 'Configurações' }} />
      <main className="mx-auto mt-4 flex w-full max-w-2xl flex-col gap-6 px-5 pb-8">
        <p className="text-base text-zinc-700">Aqui você vê o que o Levia guarda sobre você e baixa uma cópia em um arquivo que outros programas conseguem ler.</p>
        <MeusDados resumo={resumirPorGrupo(arquivo)} avisos={arquivo.avisos} />
      </main>
    </>
  )
}
