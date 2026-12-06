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
| Critico | Subagente **Fable 5.2** (`model: fable`) | **So a jornada**: relatorio de etapas + prints. Nada de codigo, PR, diff ou suas conclusoes |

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

Para **cada etapa** registre uma linha e um print:

```
| # | Acao (o que fiz) | Cliques | Teclas/texto | Espera (s) | Esperado | Observado | Print |
```

- Print **antes e depois** de toda acao que muda estado: `cases/<id>/NN-<slug>.png`.
- Conte cliques reais, incluindo abrir menus, fechar modais e rolar para achar algo.
- Anote espera percebida (spinner, agente pensando) e qualquer hesitacao: "procurei o botao em X, estava em Y".
- Se travar, tente como um usuario tentaria (no maximo 3 caminhos), registre cada tentativa e marque o caso como `bloqueado` com o print do ponto de parada.
- Muitos prints? Mande lotes de um caso para um subagente Haiku com perguntas objetivas ("o que mudou entre 04 e 05?", "ha mensagem de erro?", "o objeto aparece na lista?") e cole as respostas no log. Nao peca opiniao de UX ao Haiku.
- Use dados de teste identificaveis (prefixo `qa-<data>-`) e limpe no fim. Nunca rode em producao nem com dados de cliente sem o Alan pedir.

### Fase 3 - Relatorio da jornada

Gere `report.md` com, para cada caso:

- Status: `ok`, `ok com atrito`, `falhou`, `bloqueado`.
- Totais: etapas, cliques, campos digitados, tempo total, tempo esperando agente.
- A tabela de etapas da Fase 2 com links para os prints.
- Atritos (o que confundiu, o que exigiu adivinhar, mensagens ruins) e bugs (com passo de reproducao).

No topo, um resumo comparando casos irmaos: agente vs manual para o mesmo objetivo (qual e mais curto e mais confiavel?), criar vs iterar (iterar custa quase o mesmo que recriar? entao a iteracao esta ruim).

### Fase 4 - Critica independente (Fable 5.2)

Chame um subagente `model: fable` passando **somente** `journey-map.md`, `report.md` e os prints. Use este prompt base:

```
Voce e um critico de produto senior. Abaixo esta a jornada real de um usuario
construindo <entidades> em <produto>: o objetivo de cada caso, cada etapa
executada, cliques, esperas e os prints. Voce nao tem acesso ao codigo.

Para cada caso: APROVADO ou MELHORAR. Para MELHORAR, liste mudancas concretas
(o que mudar, onde, efeito esperado em cliques/clareza), priorizadas por impacto
no usuario. Aponte tambem inconsistencias entre casos (agente vs manual,
criar vs editar vs iterar). Nao proponha nada que os prints nao sustentem.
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
| "Prints de toda etapa e exagero" | Sem print o critico julga sua descricao, nao o produto. |
| "Um ciclo basta" | A melhoria do ciclo 1 cria atrito novo. Reexecute e recritique. |

## Red Flags

- Caso marcado `ok` sem print do resultado final.
- Contagem de cliques estimada em vez de contada.
- Critico recebendo diff, codigo ou "o que eu acho".
- Iterar nunca testado, ou testado so com uma rodada.
- Objetos `qa-` deixados para tras depois do teste.

## Verification

- [ ] `journey-map.md` cobre entidade x modo x operacao, e os cortes estao justificados.
- [ ] Todo caso tem tabela de etapas, cliques, tempo e prints antes/depois.
- [ ] `report.md` compara agente vs manual e criar vs iterar.
- [ ] Cada ciclo tem `critique-cycle-N.md` vindo de um critico Fable 5.2 com so a jornada.
- [ ] Casos afetados foram reexecutados apos as melhorias, com antes -> depois.
- [ ] `summary.md` entregue ao Alan com veredito, pendencias e bugs.
- [ ] Dados de teste removidos.
