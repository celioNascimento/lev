// Gera o par de chaves (VAPID) do aviso no celular. Rode UMA vez, no SEU computador, e guarde o resultado direto
// na Vercel (Settings > Environment Variables) e no .env.local. NUNCA cole a chave privada no chat nem no código.
//
// Como rodar (na pasta do projeto):
//   node scripts/gerar-chaves-push.mjs
//
// Não grava nada em arquivo: só mostra as três linhas no terminal.

import webpush from 'web-push'

const { publicKey, privateKey } = webpush.generateVAPIDKeys()

console.log('Cadastre estas 3 variáveis na Vercel (Production, Preview e Development) e no seu .env.local:\n')
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}`)
console.log(`VAPID_PRIVATE_KEY=${privateKey}`)
console.log('VAPID_SUBJECT=mailto:SEU-EMAIL-AQUI\n')
console.log('Troque SEU-EMAIL-AQUI pelo seu e-mail (o serviço de push usa só para contato).')
console.log('A chave PRIVADA é segredo: só na Vercel e no .env.local. Gere de novo só se precisar trocar; todo mundo terá que religar o aviso.')
