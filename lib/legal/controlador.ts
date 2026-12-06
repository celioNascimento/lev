// Dados do controlador de dados pessoais (LGPD, art. 5º, VI e art. 9º, III) e do canal de privacidade.
// Fonte única: a Política de Privacidade e os Termos leem daqui.
//
// QUANDO O LEV TIVER CNPJ: preencher `razaoSocial` e `cnpj`; os textos passam a exibir a empresa sozinhos.
// O e-mail do canal de privacidade e de suporte é provisório (05/12/2026; mantido em 06/12): trocar por um endereço dedicado ao Levia
// (ou do domínio, quando existir) e aumentar VERSAO_DOCUMENTOS junto. Ele aparece em público na política, nos termos e em /como-excluir-conta.

export type Controlador = {
  // Pessoa física responsável pelo Levia até a abertura da empresa.
  nome: string
  razaoSocial: string | null
  cnpj: string | null
  // Canal de privacidade (encarregado) e de pedidos dos titulares. Nulo = ainda não definido.
  emailPrivacidade: string | null
  // Prazo para responder pedidos dos titulares (LGPD, art. 19, II).
  prazoRespostaDias: number
}

export const CONTROLADOR: Controlador = {
  nome: 'Célio Roberto Ramos do Nascimento',
  razaoSocial: null,
  cnpj: null,
  emailPrivacidade: 'celio.gih@gmail.com',
  prazoRespostaDias: 15,
}

// Quem aparece como controlador nos textos: a empresa, se houver; senão a pessoa física.
export function nomeDoControlador(c: Controlador): string {
  if (c.razaoSocial) return c.cnpj ? `${c.razaoSocial} (CNPJ ${c.cnpj})` : c.razaoSocial
  return c.nome
}

// A frase do canal de privacidade, sem prometer um e-mail que ainda não existe.
export function fraseDoCanal(c: Controlador): string {
  if (c.emailPrivacidade) {
    return `Fale com o canal de privacidade pelo e-mail ${c.emailPrivacidade}. Respondemos em até ${c.prazoRespostaDias} dias.`
  }
  return 'O e-mail do canal de privacidade será publicado aqui antes do lançamento público do Levia.'
}
