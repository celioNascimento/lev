// A ponte com o app Android (Capacitor). Só faz algo quando o site está rodando DENTRO do app; no navegador comum é um "não faz nada".
// Os pacotes do Capacitor são carregados na hora, para não pesar no site de quem usa só o navegador.

export type PararDeOuvir = () => void

// Avisa `aoAbrir` com cada link levia://... que abrir o app (inclusive o que o abriu agora, com o app fechado).
export async function ouvirLinksDoApp(aoAbrir: (link: string) => void): Promise<PararDeOuvir> {
  const { Capacitor } = await import('@capacitor/core')
  if (!Capacitor.isNativePlatform()) return () => {}
  const { App } = await import('@capacitor/app')
  const lancamento = await App.getLaunchUrl()
  if (lancamento?.url) aoAbrir(lancamento.url)
  const ouvinte = await App.addListener('appUrlOpen', (evento) => aoAbrir(evento.url))
  return () => {
    void ouvinte.remove()
  }
}
