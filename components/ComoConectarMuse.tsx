// Como ligar o Muse ao Levia: o passo a passo e o endereço do documento (OpenAPI) que o Muse lê.
export function ComoConectarMuse({ urlDoDocumento }: { urlDoDocumento: string }) {
  return (
    <section aria-label="Como conectar" className="flex flex-col gap-3">
      <ol className="list-decimal pl-5 text-base text-zinc-800">
        <li>Gere uma chave em “Gerar nova chave” e cole só no cofre de credenciais do Muse.</li>
        <li>Peça ao Muse para criar uma integração com o Levia, com o acesso que a chave permite, usando o documento OpenAPI deste endereço:</li>
      </ol>
      <code className="break-all rounded-xl bg-lev-card p-3 text-sm text-zinc-900">{urlDoDocumento}</code>
    </section>
  )
}
