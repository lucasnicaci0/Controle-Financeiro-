# Rumi — agente virtual do Rumo

Assistente pessoal e financeiro embutido no app (aba **Rumi**) e disponível no **WhatsApp**. Funciona sem serviço pago: o entendimento é feito por regras e dicionários em português, sobre os dados reais do usuário.

## Como é organizado

| Camada | Arquivo | O que faz |
|---|---|---|
| Núcleo de conversa (fonte única) | `apps-script/agente_core.js` | Interpreta a frase (valor, data, categoria, conta, tipo), conduz o diálogo (perguntas, confirmações), faz o Modo Contador. Funções puras: não acessam rede nem planilha. |
| Servidor | `apps-script/agente_servidor.js` | Executa o que o núcleo decidiu: valida, aplica permissões, grava com idempotência, audita, desfaz, guarda memória, recebe o webhook do WhatsApp. |
| Montagem | `apps-script/montar.js` | Copia o núcleo e o servidor para o `Code.gs` (entre `// <<NLU`…`// NLU>>` e `// <<AGENTE`…`// AGENTE>>`) e gera `js/servicos/agente-core.js` (modo demonstração). **Edite os dois arquivos-fonte e rode `node apps-script/montar.js`.** O teste `teste_agente_core.js` falha se algum espelho estiver diferente. |
| Interface | `js/agente/` + `css/agente.css` | Mascote (`mascote.js`), voz (`voz.js`), tela (`tela.js`), demo (`demo.js`). |

O mesmo núcleo atende o app e o WhatsApp, então os dois entendem as mesmas frases.

## Tabelas novas (Google Planilhas)
`AgenteMemoria` (o que aprendeu e as permissões), `AgenteHistorico` (conversa), `AgenteAuditoria` (cada criação/alteração/exclusão, com antes e depois), `AgentePendentes` (confirmação ou pergunta em andamento) e `ZapVinculos` (telefone ↔ conta). Todas têm a coluna `Email`: cada conta só enxerga as próprias linhas, e **Apagar conta** remove tudo.

## Regras de segurança
- Criar, alterar e excluir seguem as permissões que o usuário liga/desliga em *Permissões e privacidade*.
- **Alterar e excluir sempre pedem confirmação** (“sim/não”). Nada é inventado: sem valor ou sem categoria, o Rumi pergunta.
- Cada mensagem tem um `msgId`; repetir o mesmo id devolve a resposta anterior e **não duplica** (no WhatsApp o id é o `wamid` da Meta).
- Tudo ou nada: se uma etapa falhar, as anteriores da mesma mensagem são desfeitas.
- **Desfazer** reverte o grupo de ações de uma mensagem (criação, alteração e exclusão).
- Limite de 60 mensagens/hora por usuário; memória até 300 itens; histórico 200 mensagens.

## Personagem flutuante (v1.8)
- O Rumi **não tem aba nem menu**: é um personagem fixo no canto da tela (arrastável; a posição fica salva no aparelho). Tocar nele abre a conversa como diálogo (cartão no desktop, folha inferior no celular); fechar (✕, Esc ou fora do painel) volta à mesma tela, sem recarregar. No celular ele fica acima da barra de navegação, esmaece ao rolar e some enquanto você digita em outro campo.
- Ajustes do Rumi (memória, ações permitidas, registro, WhatsApp) ficam em **Opções › Rumi**.
- Arquivos: `js/agente/flutuante.js` (personagem + painel), `tela.js` (chat e ajustes), `permissoes.js`, `tutorial.js`.

## Valores em dinheiro (correção do "R$ 1,00")
Um único interpretador (`agParseValorTexto`/`AgenteCore.parseValor`, o mesmo no app, no servidor e nos formulários) entende: `R$ 3.000,00`, `R$ 3000`, `3000`, `3.000`, `3k`, `3 mil`, `3 mil reais`, `2,5k`, `2.500,50`, `1500 reais`, `1 milhão`, `1,5 milhão`. Não existe valor padrão: se não entender, não grava. Formatos ambíguos (`3,000`, `12.5`) geram pergunta de confirmação antes de gravar. Depois de gravar, o servidor confere que o valor persistido é igual ao interpretado; se divergir, desfaz. Testes: `teste_valores.js`.

## Permissões e privacidade
Primeiro acesso: uma etapa única com 4 permissões (privacidade/dados, memória, WhatsApp, voz), todas **desligadas** por padrão, cada uma com a finalidade e o que acontece se negar. "Decidir depois" mantém como não concedida e volta a perguntar no próximo acesso; o que já foi respondido não é perguntado de novo. O estado fica na aba `Permissoes` (por conta, com data e versão do termo) e é conferido **no servidor** em cada ação. Alteração em Opções › Permissões e privacidade. Sem a permissão de privacidade o Rumi não lê nem grava dados (o resto do app funciona normalmente).

## Copiloto
Além de lançar/consultar/alterar: abrir telas por comando ("abrir metas"), explicar a tela atual e indicadores ("o que é taxa de poupança"), guia passo a passo de cada módulo, consultar metas/limites/contas/categorias/agenda, criar meta e categoria (validadas, com auditoria e desfazer), verificar inconsistências (duplicados, sem categoria, datas futuras, R$ 1,00, valores muito altos, saldo negativo) e acompanhar o contexto da conversa ("e no mês passado?"). Toda alteração passa por ferramentas validadas no servidor (`criar_meta`, `criar_categoria`, `lancar`, `alterar`, `excluir`); o Rumi nunca acessa a planilha diretamente.

## Tutorial de primeiro acesso
10 passos (visão geral, navegação, painel, receitas/despesas, categorias, metas/planejamento, relatórios, configurações, WhatsApp — só se estiver disponível — e o Rumi), com destaque do elemento real, exemplo curto, barra de progresso, voltar/próximo/pausar/pular e botão "Perguntar ao Rumi". O progresso fica na aba `Onboarding`; quem concluiu ou pulou não vê de novo sozinho. Quem já tem 5 ou mais lançamentos não recebe o tutorial automático; pode iniciá-lo em Opções ou dizendo "iniciar tutorial".

## Parcelamento
Mensagens com `4x de 350`, `4 parcelas de 350`, `1.400 em 4x`, `parcelado em 3x`, `10x sem juros`, `350 por mês durante 4 meses` geram **uma ação de lançamento por parcela** (todas ou nenhuma), nunca um lançamento único.
- **Valor:** "N x de V" = V é a parcela (total N×V); "V em N x" = V é o total, dividido em N; a sobra de centavos vai para a 1ª parcela (1.000 em 3x → 333,34 + 333,33 + 333,33). `350 4x` (sem "de"/"em") assume parcela e avisa.
- **Datas:** parcela 1 na data informada (ou hoje; também `começando em março`, `a partir de 15/12`, `mês que vem`); as seguintes mês a mês no mesmo dia, usando o último dia quando o mês é menor (31/01 → 28/02 → 31/03) e virando o ano corretamente. No cartão, a fatura de cada parcela é a do ciclo da sua data.
- **Série:** descrição `Geladeira (1/4)…(4/4)`, colunas novas `Serie` e `Parcela` em `Lancamentos`. Parcelas com data futura contam nos totais do mês delas, mas **não reduzem o saldo atual das contas** (são "previstas").
- **Desfazer/excluir:** "desfazer" remove a série inteira; "excluir parcelas da geladeira" pede confirmação e apaga todas (também desfazível). Limite de 48 parcelas; 1x é à vista.
- Testes: `teste_parcelas.js` (núcleo) e `teste_gs9.js` (persistência/saldo/desfazer).

## Interpretador v2.0 (fail-closed)
Regra: na dúvida, **perguntar ou não fazer**; o Rumi nunca lança por "achismo".
- **Vetos:** negação ("não/nunca/jamais gastei…"), verbo no futuro ("vou/preciso pagar…", "vence", "amanhã") e recorrência ("todo mês…", "mensal") **nunca** viram lançamento realizado. Futuro e recorrência oferecem abrir a Agenda.
- **Valores:** `50.00` e `12.5` são decimais; `3,000` pede confirmação; `1,250.90`, `2 mi`, `meio mil`, `rs3`, `1,5 mil` são lidos. Valores em centavos inteiros nas somas e parcelas; parcela menor que R$ 0,01 é recusada.
- **Datas:** `30/02`, `31/04`, `15/13` são recusadas ("essa data não existe"); `dia 5` quando o dia ainda não chegou neste mês pergunta se é do mês anterior.
- **Intenções:** "como estou/tô" → panorama; "quanto falta pra meta" → progresso (não cria meta); "exclui o último" → desfaz o último grupo do estado (nunca por busca solta); "paguei a fatura" e "transferi X da A pra B" **não** viram despesa/receita (evita dupla contagem) e explicam que ainda não são registradas pelo chat.
- **Versão:** `INTERPRETADOR_VERSION` em `agente_core.js`. Testes: `teste_nlu_golden.js` (golden + propriedades: determinismo, soma das parcelas em centavos, negação/futuro nunca lançam).

## Memória e aprendizado (sem treinar modelo)
O Rumi guarda, por usuário: como você chama cada gasto (“mercadinho” → Mercado), conta padrão, apelido. Aprende ao registrar, ao ser corrigido (“não, é lazer”) e ao ser ensinado (“quando eu disser pastelaria, é Restaurantes”). Tudo pode ser editado ou apagado em *O que o Rumi aprendeu*, e a memória pode ser desligada.

## Voz
- **Entrada:** reconhecimento de fala do navegador (Web Speech API, pt-BR). A frase falada vira texto e segue o mesmo caminho do chat. Funciona no Chrome/Edge/Safari recentes; sem suporte, o botão fica desativado e o ditado do teclado do celular serve.
- **Saída:** síntese de voz do navegador, opcional (*Responder também em áudio*).
- Privacidade: no Chrome o áudio pode ser processado pelo serviço de voz do próprio navegador (Google). O Rumo não grava nem guarda áudio, só o texto transcrito.

## Modo Contador
Botão e frases como “como está minha situação financeira?”, “estou gastando mais do que ganho?”, “quanto posso gastar até o fim do mês?”, “onde estou gastando mais?”, “consigo comprar algo de R$ 500?”, “quais minhas despesas fixas?”, “onde posso economizar?”. Usa só lançamentos reais; projeções, “disponível” e possíveis desperdícios são apresentados como **estimativas**, com aviso. Não é recomendação de investimento.

## WhatsApp (API oficial da Meta — WhatsApp Cloud API)
1. Crie um app em developers.facebook.com com o produto **WhatsApp** e um número de teste/real.
2. Em *Propriedades do script* do Apps Script, crie: `WHATSAPP_TOKEN` (token permanente), `WHATSAPP_NUMERO_ID` (ID do número), `WHATSAPP_VERIFY_TOKEN` (texto que você inventar), `WHATSAPP_WEBHOOK_SECRET` (outro texto longo e aleatório) e, opcional, `WHATSAPP_NUMERO_EXIBICAO` (o número como o usuário deve digitar).
3. No painel da Meta, configure o webhook: **URL** = `URL_DO_APP_DA_WEB?s=SEU_WHATSAPP_WEBHOOK_SECRET`, **Verify token** = `WHATSAPP_VERIFY_TOKEN`, e assine o campo `messages`.
4. No app: **Rumi › Ajustes › WhatsApp › Gerar código** e envie o código pelo WhatsApp para o número. O telefone fica vinculado à conta.
5. Depois: “gastei 30 no almoço”, “quanto gastei este mês?”, e mensagens **encaminhadas** (ex.: “Compra aprovada R$ 89,90 em Loja X”) viram uma proposta que você confirma com “sim”.

Limites honestos: o Apps Script não expõe o cabeçalho de assinatura da Meta (`X-Hub-Signature-256`), por isso a autenticidade do webhook é garantida por um segredo na URL; o Rumi lê **só texto** (áudio e imagem do WhatsApp precisariam de transcrição/OCR no servidor, o que exige serviço externo); respostas só podem ser enviadas dentro da janela de 24 h após a última mensagem do usuário; a Meta exige conta Business e pode cobrar conversas iniciadas pela empresa.

## Como a identidade visual é usada
Nome **Rumi**, mascote em SVG com sombreamento (aparência 3D) e 7 estados: espera, processando, analisando, executando, confirmando, problema e apresentando análise. Aparece no cabeçalho da tela (64 px) e em miniatura nas respostas (28 px), sem ocupar espaço extra; respeita “reduzir movimento”.
