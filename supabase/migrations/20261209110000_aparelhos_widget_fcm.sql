-- PR 6a: token do push (FCM) de cada aparelho do widget.
-- O push é SILENCIOSO e não leva dado nenhum: só manda o widget reler o servidor. O token é do aparelho, por isso mora na mesma
-- linha de `aparelhos_widget` (some junto quando o aparelho é desconectado ou a conta é apagada). Continua sem política para o
-- navegador: só o servidor (chave de serviço) lê e grava. Não altera nenhuma outra tabela.

alter table public.aparelhos_widget
  add column if not exists fcm_token text,
  add column if not exists fcm_token_em timestamptz;

alter table public.aparelhos_widget
  add constraint aparelhos_widget_fcm_token_tamanho check (fcm_token is null or char_length(fcm_token) between 20 and 4096);
