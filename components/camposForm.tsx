// Peças visuais compartilhadas pelos formulários (Saúde e Configurações).
export const campo = 'mt-1 block w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-base'
export const botao = 'rounded-full bg-lev-azul px-5 py-3 text-base font-semibold text-white disabled:opacity-60'

export function Mensagem({ erro, salvou }: { erro: string | null; salvou: boolean }) {
  return (
    <>
      {erro && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-base text-red-800">{erro}</p>}
      {salvou && <p role="status" className="mt-2 text-base text-lev-verde">Salvo.</p>}
    </>
  )
}
