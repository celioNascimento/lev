# Passagem: salário espelhado entre bancos

## O problema
O salário entra no Santander ("Salary") e chega ao Nubank como "Same person transfer". Quando essa transferência tinha a marca "É renda" (de quando só o Nubank estava conectado), setembro, outubro e novembro contavam o salário duas vezes.

## Regra (código)
- `lib/financas/salario-espelhado.ts`: uma entrada "mesma pessoa" é espelho do salário quando, em outra conta, há crédito(s) "Salary" cuja soma é igual ao valor dela (salário + 13º no mesmo dia entram na soma), de 1 dia antes a 5 dias depois. Cada crédito de salário só justifica uma transferência.
- `services/financas-repo.ts` (`listarTransacoes`): o espelho vem como `espelhoSalario`, com categoria "Same person transfer" e sem divisão.
- `lib/financas/classificar.ts`: `espelhoSalario` vence a marca "É renda", a divisão e as regras de renda; a natureza fica `transferencia_propria`.
- Sem migration.

## Dados (homologação, aplicado com "pode aplicar" em 20/12)
Saíram 3 marcas "É renda" do Nubank (30/09, 30/10 e 29/11). Ficaram as marcas de antes do Santander (agosto para trás).

## Não pareia (de propósito)
Transferência sem salário igual no outro banco (ex.: 271,92 em 01/10) fica como está.
