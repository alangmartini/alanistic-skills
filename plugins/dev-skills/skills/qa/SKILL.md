---
name: qa
description: Faz QA de jornada do usuario em ciclos - mapeia cada jornada (criar, editar, excluir, iterar; por agente e na mao), executa cada caso na UI real com print de cada etapa, relata etapas e cliques e submete a jornada a um critico independente (Fable 5.2) que aprova ou pede melhorias. Use quando o Alan pedir "QA", "QA thorough", "testa a jornada", "mapeia a jornada do usuario", "critica a UX" ou quiser validar ponta a ponta uma feature de construir coisas (marketplace, skills, agentes, workflow builder, low-code).
---

# QA de jornada

## Overview

Teste unitario diz se o codigo funciona; esta skill diz se a **pessoa consegue construir o que veio construir**, e quanto isso custa em cliques, espera e confusao. Ela mapeia as jornadas, executa cada uma de verdade na UI com prints, mede, e entrega a jornada a um critico que nao viu o codigo. O ciclo se repete ate o critico aprovar.

## When to Use

- Feature nova ou grande em que o usuario cria, edita, exclui e itera objetos (marketplace, skills, agentes, workflows, formularios, builders low-code).
- Antes de publicar uma feature, ou quando o feedback e "esta confuso" sem bug claro.
- Quando o Alan pede QA, QA thorough, teste de jornada ou critica de UX.

**NAO use para:** mudanca so de backend, bug pontual com reproducao clara (use `debugging-and-error-recovery`), ou verificacao rapida de uma tela (use `browser-testing-with-devtools`).

## Papeis e modelos

| Papel | Quem | Contexto que recebe |
|---|---|---|
| Executor | Voce (sessao principal) | Tudo: codigo, ambiente, credenciais de teste |
| Leitor de prints | Subagente **Haiku** (`model: haiku`) | So os prints de um caso e a pergunta sobre eles |
| Critico | Subagente **Fable 5.2** (`model: fable`) | **So a jornada em texto**, numa copia sem nenhum veredito seu. Nada de codigo, PR, diff, status de caso ou conclusoes |

Sem subagentes com modelo escolhivel (ex.: Codex), rode o critico numa sessao nova e limpa, passando so os arquivos da jornada. Nunca critique a jornada no mesmo contexto que a executou: voce ja sabe onde fica cada botao e vai achar tudo obvio.

## Processo

### Fase 1 - Mapear as jornadas (matriz de casos)

1. Liste as **entidades** que o usuario constroi (ex.: marketplace, skill, agente; ou workflow, no, conexao).
2. Liste os **modos**: `agente` (o usuario pede no chat e o agente constroi - foco principal) e `manual` (pela UI, sem agente). Se houver outro modo (importar, template), inclua.
3. Liste as **operacoes**: `criar`, `editar`, `excluir`, `iterar` (varias rodadas de ajuste no mesmo objeto **antes de publicar**) e, se existir, `publicar`.
4. Gere a matriz entidade x modo x operacao. Exemplo: 3 entidades x 2 modos x 4 operacoes = 24 casos. Corte so o que nao existe no produto e diga por que.
5. Para cada caso escreva em `journey-map.md`: id (`MKT-AG-CRIAR`), objetivo do usuario em uma frase, pre-condicao, resultado esperado, criterio de sucesso observavel.
6. Ordene por dependencia (criar antes de editar; excluir por ultimo) e reaproveite objetos entre casos.

No modo agente, escreva o pedido como um usuario real escreveria (curto, ambiguo as vezes), nao como um prompt otimizado. Registre o texto exato enviado.

### Fase 2 - Executar cada caso na mao, com prints

Use o meio mais real disponivel: o app de verdade (runner de validacao do projeto, computer use, Playwright, Claude in Chrome). Nada de chamar API por baixo para "economizar" etapa: o objetivo e medir a UI.

**Apps Electron/Chromium:** abra o app com `--remote-debugging-port=9222` e use `scripts/cdp.mjs` (Node 22+, sem dependencias). Ele clica com mouse real, tira print da tela ou de um seletor, clica por texto visivel e grava cada acao com o id do caso em `.jsonl`, que vira a base da contagem de cliques:

```
export QA_CASE=AG-AG-CRIAR QA_LOG=qa/<feature>/<data>/actions.jsonl
node scripts/cdp.mjs ui                       # titulos e controles visiveis, com centro (x,y)
node scripts/cdp.mjs dialogs on               # responde confirm/alert/prompt e guarda o texto
node scripts/cdp.mjs shot cases/$QA_CASE/01-antes.png
node scripts/cdp.mjs ctext "Novo agente"      # clica pelo texto visivel
node scripts/cdp.mjs type "qa-0612-agente"
node scripts/cdp.mjs wait "Parar" 30 && node scripts/cdp.mjs gone "Parar" 300   # agente comecou / terminou
node scripts/cdp.mjs dialogs read             # textos dos dialogos que apareceram
node scripts/cdp.mjs fold                     # campos e botoes de paineis/popovers/dialogos a vista sem rolar em 911x459
```

`CDP_TARGET` escolhe a janela (trecho do titulo ou url) quando ha mais de uma.

Para **cada etapa** registre uma linha e um print:

```
| # | Acao (o que fiz) | Cliques | Teclas/texto | Espera (s) | Esperado | Observado | Print |
```

- Print **antes e depois** de toda acao que muda estado: `cases/<id>/NN-<slug>.png`.
- Conte cliques reais, incluindo abrir menus, fechar modais e rolar para achar algo.
- Anote espera percebida (spinner, agente pensando) e qualquer hesitacao: "procurei o botao em X, estava em Y".
- Se travar, tente como um usuario tentaria (no maximo 3 caminhos), registre cada tentativa e marque o caso como `bloqueado` com o print do ponto de parada.
- Muitos prints? Mande lotes de um caso para um subagente Haiku com perguntas objetivas ("o que mudou entre 04 e 05?", "ha mensagem de erro?", "o objeto aparece na lista?"). Nao peca opiniao de UX ao Haiku. Exija este formato e cole no log:

  ```
  04-salvar.png: texto cortado no botao "Publ..."; toast de erro "falha ao salvar" no canto
  05-lista.png: objeto qa-0612-skill nao aparece na lista
  Sem problema: 11 de 13 imagens
  ```

  Um achado concreto por linha, sempre com o nome da imagem; nada de "parece ok" generico.
- Use dados de teste identificaveis (prefixo `qa-<data>-`) e limpe no fim. Nunca rode em producao nem com dados de cliente sem o Alan pedir.

#### Pegadinhas conhecidas

- **Dialogos nativos** (`window.confirm`/`alert`) travam a automacao. Ative `dialogs on` antes de clicar em excluir/sair e registre o texto do dialogo no log: a mensagem tambem e UX.
- **Esperar o agente olhando a tela**, nao com `sleep`: espere o botao Parar aparecer e sumir, ou um cartao de permissao/aprovacao, sempre com timeout. Timeout estourado e achado (espera longa demais), nao motivo para repetir em silencio.
- **O agente trocar de tela no meio** (abrir outra aba, navegar sozinho, fechar o painel) e achado de QA. Registre com print; nao "conserte" voltando sem anotar.
- **Clique pelo seletor rola sozinho.** Automacao (CDP, Playwright, chrome-devtools-mcp) rola ate o elemento antes de clicar, e a janela do teste costuma ser grande. Um Enviar que a pessoa so ve rolando passa batido nos prints. Em toda tela com painel ao lado, popover ou dialogo, rode `fold` (pior caso comum: notebook 1366x768 com zoom de 150%, 911x459 de CSS) antes de agir. Campo ou acao principal fora da tela e achado de QA, com o elemento no log.
- **Escala de tela (DPR):** coordenadas de print estao em pixels fisicos; clique usa pixels CSS. Divida pelo `dpr` que o `ui` mostra antes de clicar numa posicao tirada de um print.
- **Escolhas automaticas do app** (modelo, pasta, conector, nome gerado) so aparecem lendo a saida. Leia o texto da resposta e registre o que o app escolheu sem perguntar.

### Fase 3 - Relatorio da jornada

Gere `report.md` com, para cada caso:

- Status: `ok`, `ok com atrito`, `falhou`, `bloqueado`.
- Totais: etapas, cliques, campos digitados, tempo total, tempo esperando agente.
- A tabela de etapas da Fase 2 com links para os prints.
- Atritos (o que confundiu, o que exigiu adivinhar, mensagens ruins) e bugs (com passo de reproducao).

No topo, um resumo comparando casos irmaos: agente vs manual para o mesmo objetivo (qual e mais curto e mais confiavel?), criar vs iterar (iterar custa quase o mesmo que recriar? entao a iteracao esta ruim).

### Fase 4 - Critica independente (Fable 5.2)

Monte uma **copia limpa** da jornada para o critico, `critic-input-cycle-N.md`: objetivo de cada caso, etapas, cliques, esperas, textos de dialogos e as descricoes de tela (dos achados do Haiku e do log). Tire tudo que for veredito seu: status `ok`/`falhou`, "atritos", "bugs", comparacoes e opinioes. O critico recebe so essa jornada em texto e julga sozinho. Chame um subagente `model: fable` com ela e este prompt base:

```
Voce e um critico de produto senior. Abaixo esta a jornada real de um usuario
construindo <entidades> em <produto>: o objetivo de cada caso, cada etapa
executada, cliques, esperas e o que apareceu na tela. Voce nao tem acesso ao
codigo nem a opiniao de quem executou.

Para cada caso: APROVADO ou MELHORAR. Para MELHORAR, liste mudancas concretas
(o que mudar, onde, efeito esperado em cliques/clareza), priorizadas por impacto
no usuario. Aponte tambem inconsistencias entre casos (agente vs manual,
criar vs editar vs iterar). Nao proponha nada que a jornada nao sustente.
Termine com um veredito geral: APROVADO ou MELHORAR, e as 5 mudancas mais
importantes.
```

Salve a resposta em `critique-cycle-N.md` sem editar. Se discordar de um ponto, registre a discordancia ao lado, com evidencia, em vez de apagar.

### Fase 5 - Ciclar

1. Transforme os itens `MELHORAR` em tarefas pequenas. Implemente as que estiverem no escopo do pedido (com o fluxo de PR e validacao do repositorio); o resto vira lista para o Alan.
2. Reexecute **so os casos afetados** (Fase 2) e regenere o relatorio com a coluna "antes -> depois" de cliques, tempo e status.
3. Mande ao critico de novo, em contexto limpo, a jornada nova. Nao diga a ele o que mudou: ele julga a jornada como esta.
4. Pare quando o veredito geral for `APROVADO`, ou apos 3 ciclos (ou o limite que o Alan der), entregando o que ficou pendente.

## Estrutura de saida

```
qa/<feature>/<AAAA-MM-DD>/
  journey-map.md
  report.md              # ciclo atual, com antes -> depois
  actions.jsonl          # log do cdp.mjs, uma linha por acao, com o caso
  critic-input-cycle-1.md
  critique-cycle-1.md
  critique-cycle-2.md
  cases/<id>/NN-<slug>.png
  summary.md             # o que vai para o Alan
```

`summary.md`: veredito final, tabela de casos (status, cliques, tempo, ciclo 1 -> final), melhorias feitas (com links de PR), melhorias pendentes priorizadas, bugs abertos. Coloque-a onde o Alan le (arquivo do projeto, doc ou PR), nao so no repositorio local.

## Common Rationalizations

| Racionalizacao | Realidade |
|---|---|
| "Editar e igual a criar, nao preciso testar" | Edicao e onde estado velho, validacao e salvar sem querer quebram. Teste. |
| "O agente criou, entao o modo agente funciona" | Funciona se o objeto ficou certo e o usuario entendeu o que aconteceu. Verifique o resultado na UI. |
| "Vou testar pela API, e mais rapido" | A skill mede a UI. API so para preparar ou limpar dados. |
| "Eu mesmo critico, ja vi tudo" | Quem executou ja aprendeu a UI. O critico precisa de contexto limpo. |
| "Prints de toda etapa e exagero" | Sem print nao ha como descrever a tela para o critico nem provar o achado. |
| "Mando o relatorio inteiro ao critico, e mais facil" | O relatorio tem seus vereditos; o critico so concorda com voce. Mande a copia limpa. |
| "Um ciclo basta" | A melhoria do ciclo 1 cria atrito novo. Reexecute e recritique. |

## Red Flags

- Caso marcado `ok` sem print do resultado final.
- Painel, popover ou dialogo aprovado sem `fold`; achar o botao so depois de rolar e nao anotar.
- Contagem de cliques estimada em vez de contada.
- Critico recebendo diff, codigo, status de caso ou "o que eu acho".
- `sleep` fixo esperando o agente em vez de esperar algo na tela.
- Iterar nunca testado, ou testado so com uma rodada.
- Objetos `qa-` deixados para tras depois do teste.

## Verification

- [ ] `journey-map.md` cobre entidade x modo x operacao, e os cortes estao justificados.
- [ ] Todo caso tem tabela de etapas, cliques, tempo e prints antes/depois.
- [ ] Toda tela com painel, popover ou dialogo passou no `fold` (campos e acoes principais a vista sem rolar em 911x459).
- [ ] `report.md` compara agente vs manual e criar vs iterar.
- [ ] Cada ciclo tem `critic-input-cycle-N.md` sem vereditos do executor e `critique-cycle-N.md` vindo de um critico Fable 5.2 so com essa entrada.
- [ ] Casos afetados foram reexecutados apos as melhorias, com antes -> depois.
- [ ] `summary.md` entregue ao Alan com veredito, pendencias e bugs.
- [ ] Dados de teste removidos.
