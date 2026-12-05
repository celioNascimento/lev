// Service worker do Levia: só recebe os avisos (Web Push) e abre a tela certa ao tocar. Não guarda nada em cache.

// Só abre caminhos DO PRÓPRIO site ("/contas/pagar"), nunca outro endereço.
function caminhoSeguro(url) {
  return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : '/contas/pagar'
}

self.addEventListener('push', (evento) => {
  let dados = {}
  try {
    dados = evento.data ? evento.data.json() : {}
  } catch {
    dados = {}
  }
  const titulo = typeof dados.titulo === 'string' && dados.titulo ? dados.titulo : 'Contas a pagar'
  const corpo = typeof dados.corpo === 'string' ? dados.corpo : ''
  // O navegador exige mostrar SEMPRE um aviso quando chega um push; por isso há texto padrão mesmo se vier vazio.
  evento.waitUntil(
    self.registration.showNotification(titulo, {
      body: corpo,
      tag: typeof dados.tag === 'string' ? dados.tag : 'contas-a-pagar',
      renotify: true,
      icon: '/icons/icon-192.png',
      data: { url: caminhoSeguro(dados.url) },
    }),
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  const destino = caminhoSeguro(evento.notification.data && evento.notification.data.url)
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const aberta = janelas.find((j) => 'focus' in j)
      if (aberta) return aberta.navigate(destino).then((j) => (j || aberta).focus())
      return self.clients.openWindow(destino)
    }),
  )
})
