---
name: ui-ux
description: Regras de UI/UX do Alan para desenhar, implementar ou revisar qualquer tela - tiers de importancia da informacao (nivel 1 a 4) que decidem onde cada coisa fica, hierarquia e composicao, navegacao, chats de criacao ao lado da tela, interacao em canvas e textos curtos. Use sempre que for criar ou mudar uma tela, layout, componente, fluxo ou texto de interface, revisar UX, ou quando o Alan reclamar que uma UI esta feia, confusa ou mal organizada.
---

# UI/UX (regras do Alan)

## Overview

Esta skill junta o feedback real de UI/UX que o Alan deu ao longo de projetos. Ela vale **antes** de escrever codigo de tela (para decidir o layout) e **depois** (como checklist de revisao). A regra central: cada coisa na tela tem um nivel de importancia, e a posicao, o tamanho e a visibilidade dela seguem esse nivel. Uma tela feia quase sempre e uma tela sem hierarquia, nao uma tela com a cor errada.

Combine com `frontend-ui-engineering` (qualidade de componente, acessibilidade) e `qa` (jornada com prints e critico). Esta skill decide **o que vai onde**; as outras dizem como construir e como testar.

## When to Use

- Antes de desenhar ou implementar qualquer tela, painel, modal, lista, formulario ou fluxo novo.
- Ao mudar uma tela existente (mesmo "so mover um botao").
- Ao revisar um PR com mudanca visivel, ou um print de UI.
- Quando o feedback for "ta feio", "ta confuso", "ninguem usa isso", "isso nao fica bom no meio da tela".

**NAO use para:** mudanca so de backend sem efeito na tela.

## 1. Tiers de informacao (regra central)

Antes de posicionar qualquer coisa, monte a tabela de tiers da tela. Nivel 1 e o mais importante.

| Nivel | O que e | Onde fica | Como aparece |
|---|---|---|---|
| **1** | O motivo de a pessoa estar na tela: o objeto principal e a acao principal (ex.: a lista de itens, o canvas do editor, o campo do pedido) | Centro/topo da area de conteudo, primeiro na leitura | Maior, com o unico botao primario da area |
| **2** | O que se usa a cada visita, junto do nivel 1: busca, filtros, acoes secundarias do objeto, estado atual | Colado no nivel 1 (mesma linha ou logo abaixo/ao lado) | Tamanho normal, botoes secundarios |
| **3** | O que se usa as vezes: configuracao, importar/exportar, ajuda, detalhes | Recolhido: menu "...", popover, painel lateral, "Opcoes avancadas" | Escondido ate pedir |
| **4** | Historico, registros, conversas antigas com o agente, metadados, avisos informativos | Outra aba/tela, ou um link discreto | Fora da area principal |

Como aplicar:

1. Liste todos os elementos da tela e atribua um nivel a cada um, por escrito, antes de codar. Na duvida entre dois niveis, escolha o menos importante.
2. A ordem visual (de cima para baixo, de esquerda para direita) segue os niveis. Nada de nivel 3 ou 4 acima ou no meio do nivel 1.
3. Exemplo real: a lista "Conversas com o agente" de uma pagina de criacao e **nivel 4**. Ela nao fica no meio da tela entre os botoes e a lista principal; vai para outra aba horizontal ou para um link "Conversas anteriores".
4. Avisos informativos (ex.: "Experimental") sao nivel 4: selo pequeno ou linha discreta, nunca uma caixa larga que empurra o conteudo.
5. Quando falta espaco (janela baixa, zoom alto), esconda primeiro o nivel 4, depois o 3. O nivel 1 nunca some nem rola para fora.
6. **Nada repetido embaixo de cada item de lista ou conversa.** Metadados do objeto (skills, conectores, modelo, pasta) sao nivel 3: ficam num icone "i" dentro de um circulo, um por objeto, que abre um balao com tudo. Atalho que ja existe no topo da tela nao se repete em cada item. Avisos informativos que nao pedem acao agora (ex.: "conector X indisponivel, o chat segue sem ele") tambem vao para esse "i", numa secao Avisos, e o icone ganha um ponto discreto quando ha aviso; nunca caixa amarela no fluxo.
7. **Sugestao ou dica e nivel 4.** Nunca um cartao no meio do fluxo. Vira uma dica flutuante discreta num canto que nao cobre o campo nem a acao principal, com X (fecha so ali) e "Nao mostrar mais" (persistido; Configuracoes religa). A acao sugerida continua disponivel num menu.

## 2. Hierarquia e composicao

- **Um so botao primario por area.** Nunca dois botoes pretos/cheios lado a lado. O destaque segue a proxima acao esperada; quando a acao ja foi feita (ex.: ja esta logado), o botao dela perde o destaque.
- **Um so Cancelar por tela/etapa.**
- O problema de uma tela feia costuma ser composicao, nao tokens: titulo de pagina grande de verdade, menos caixas com borda, menos texto pequeno, espaco separando grupos. Um teste com gerador de frontend mostrou isso: com as mesmas cores e fonte, so a hierarquia nova ja deixou a tela boa.
- Agrupe por proximidade: acoes que agem sobre o mesmo objeto ficam juntas no cabecalho dele, nao espalhadas pela pagina.
- **Espacamento vertical uniforme** (erro comum). Use uma escala fixa de espacos e aplique sempre a mesma: o espaco entre rotulo e campo e igual em todos os campos; o espaco entre um campo (com sua ajuda) e o rotulo do proximo e igual em todo o formulario e claramente maior que o rotulo-campo, para o rotulo ficar perto do que ele nomeia. Nenhum rotulo colado no campo ou na ajuda de cima; texto de ajuda fica colado no seu campo; toggles, selects e campos de texto seguem o mesmo ritmo; uma secao recolhivel (ex.: "Opcoes avancadas") nao cria buraco maior que os outros. Vale tambem dentro de secoes recolhidas e blocos condicionais. O espaco vem de um token/componente compartilhado, nunca de gap avulso por tela. Cuidado com `<details>`: gap nele nao chega aos filhos; ponha os campos num conteiner proprio. Confira no print medindo os vaos, nao a olho.
- Alinhamento e obrigatorio: botoes de uma barra na mesma linha de base e altura. Desalinhamento de poucos pixels e notado. **Meca num teste, nao a olho:** topo e altura de cada controle, em cada pagina, visao e largura em que ele aparece. A altura vem de um token do proprio componente, para o CSS geral de uma pagina nao mudar o mesmo botao de tamanho.
- Nada "flutuando no meio do nada": todo controle pertence visualmente a algo (o "+" de adicionar etapa fica grudado na seta/no fim do fluxo, nao solto no canvas).
- **Contagem regressiva fica dentro do botao que ela bloqueia** (ex.: "Abrir de novo em 47 s" no proprio botao, desabilitado ate zerar). Tempo que bloqueia uma acao e nivel 1: e o que a pessoa precisa saber para agir, entao ganha mais enfase que o texto em volta.
- **Avisos e explicacoes ficam abaixo de todos os botoes da acao**, nunca entre eles. A sequencia e: informacao principal, botoes (primario e Cancelar juntos), depois o aviso em tom menor.
- **Acoes do conteiner separadas das acoes dos itens.** O que age sobre a lista inteira (adicionar, importar, exportar) fica na barra do titulo da lista; o que age sobre um item fica dentro do item. Nunca os dois na mesma linha ou empilhados um sobre o outro.
- **O estado nao se repete.** Se o selo da linha ja diz "Conectado como X", dentro dela so vai o que o selo nao diz (quando foi verificado, detalhes), em tom menor.
- **Acao ja feita perde o lugar.** "Entrar de novo" com a sessao valida vai para o "..."; volta como primario quando a sessao expira. Acao secundaria ou destrutiva tambem vai para o "...".
- **Resultado de operacao concluida e nivel 4.** "Instalacao concluida", tempo decorrido, arquivos copiados: so aparecem durante a operacao ou numa falha; o selo de estado ja diz que terminou.
- **Sem botao de diagnostico por item.** O caminho de suporte e um so (o pacote de suporte do produto); numa falha, ofereca-o junto do erro.
- Escolhas curtas que abrem a partir de um botao (lista de itens para marcar, "o que voce quer mudar?") viram **popover flutuante** ancorado no botao, que fecha com clique fora ou Esc, em vez de uma secao inline que empurra a pagina.
- Visual de referencia: limpo, tipo ferramentas como Plain/Linear. Quando o Alan citar uma referencia, estude a composicao dela (pode abrir e capturar), siga a estrutura e nao copie marca.

## 3. Navegacao

- **Botoes Voltar e Avancar entre telas**, sempre, e eles lembram o objeto aberto (ex.: o item e a execucao que estavam abertos).
- Todo painel, paleta ou subtela tem um jeito obvio de voltar.
- Coisa que se investiga a fundo (execucoes, historico, logs por etapa) ganha **tela propria**, nao uma aba apertada dentro de um painel.
- Editar algo complexo abre **pagina propria**; nao edite in-section empurrando a lista.
- Sair no meio de uma criacao e voltar retoma **de onde parou** (rascunho salvo), nunca do zero.
- Cada entidade tem um lugar previsivel na navegacao principal; nao enterre uma feature como aba de outra se ela e de primeira classe.

## 4. Chats de criacao e configuracao

Chat que cria ou configura algo do produto (workflow, agente, rotina, marketplace, proposta...) **nao e um chat comum**:

- Nao tem seletor de conectores, agente, projeto ou modelo, nem prompt pre-preenchido que a pessoa possa editar. O campo comeca vazio.
- As ferramentas necessarias vem **fixas e sempre ligadas** (nunca dependem da escolha de conectores da pessoa). Sempre confira esse caminho basico ao validar: o chat consegue fazer a coisa sem nenhuma configuracao?
- O contexto (onde esta, o que esta sendo editado, regras e itens disponiveis) entra como **instrucao de sistema**, nao como texto no campo.
- Fica num **painel ao lado da tela** que ele altera (redimensionavel), e as mudancas aparecem **em tempo real** na tela.
- Nao aparece na lista de conversas comuns. Aparece na tela de onde saiu, com "Voltar para <tela>", e o historico dele e nivel 4.
- O agente preenche sozinho os campos derivados (titulo, descricao). Descricao **curtissima**: poucas palavras por mudanca, bullets no maximo.
- **Todo campo de conversa com agente usa o mesmo compositor do chat principal**, inclusive em paineis laterais: mesmo visual, botao de enviar, envio com Enter e **anexos** (mandar um arquivo de referencia, receber e abrir o arquivo que o agente produziu). Nunca uma textarea crua com redimensionador; se o compositor principal ganhar algo, todos ganham.
- Tudo que esse chat faz continua possivel por um chat comum usando o conector/ferramenta do produto.

## 5. Interacao

- **Area clicavel inteira**: clicar em qualquer parte de um card (inclusive a descricao) aciona o card.
- Clicar num item para editar abre o editor **ao lado**, sem tirar a pessoa do contexto.
- Canvas/editor visual: Espaco + arrastar (ou arrastar o fundo) move a tela; cards arrastaveis com posicao salva; Ctrl+roda / Ctrl +/- dao zoom **so no canvas**, nunca no app inteiro.
- Paineis laterais sao redimensionaveis e lembram a largura.
- Acoes raras do objeto (importar, exportar, publicar, excluir) ficam num menu "...".
- Campo que aceita variaveis/marcadores tem um "?" ao lado listando todas as variaveis possiveis, com inserir em um clique.
- Sempre haja **Salvar** explicito quando ha edicao, alem de Executar; e um "Executar agora" quando o objeto roda.
- Selecao multipla para acoes em lote (excluir/mover varios); pastas/grupos para organizar listas que crescem.
- **Campo de edicao nunca perde o que a pessoa digita.** Re-render, atualizacao de dados ou poll nao podem sobrescrever o rascunho nem tirar o foco/cursor; o texto so e trocado por fora quando a pessoa salva ou descarta. O campo nao volta ao tamanho original ao perder o foco, cresce sozinho com o conteudo (sem alca de redimensionar) e usa o mesmo visual do compositor do chat principal. Uma pintura da tela nunca recria o campo em edicao, editar um campo nao trava os outros, e um erro ao salvar mostra a mensagem sem apagar o rascunho.
- Clique nunca se perde: a tela nao se redesenha entre apertar e soltar o mouse.

## 6. Fluxos e consistencia

- Ordem natural: **autenticar antes de salvar** (login e depois salvar, nao "salvar, testar, salvar de novo e ainda logar").
- Poucos botoes por etapa; um fluxo de passos com um "Concluir" claro no fim.
- Fluxos parecidos sao **iguais**: dois conectores que fazem OAuth tem o mesmo cadastro, os mesmos rotulos e os mesmos estados.
- O estado fica na linha do item (Conectado como X / Sessao expirada / Falha) com a acao ali mesmo; erro aparece junto do item que falhou, dizendo o que fazer.
- A mesma lista e a mesma em todo lugar (ex.: conectores nao podem aparecer numa tela e sumir em outra).
- **Uma coisa, um nome, em todas as paginas.** O estado tem o nome da acao que leva a ele (o botao "Approve" leva a "Approved", nunca a "Ok"). Status, botao, dialogo, arquivo exportado e texto de ajuda usam a mesma palavra. Antes de criar um rotulo, procure como o produto ja chama aquilo; ao renomear, troque em todas as paginas e mantenha valendo o que ja foi salvo com o nome antigo.
- Paridade entre superficies: o que existe no web/portal tambem tem de existir no app, e vice-versa.
- Defaults uteis: nada pre-escolhido arbitrariamente (ex.: primeiro item da lista); entradas opcionais de verdade (pode nao ter texto nem parametro, so um botao de executar).
- Tudo que a UI faz tambem e possivel pelo agente (ferramenta/MCP do produto). A UI nao pode ter capacidade que o agente nao tem.
- **Ligar uma integracao e um clique.** Conectar o produto a outro app (ex.: expor um servidor MCP para outro cliente) nao pode pedir arquivo criado a mao, reinicio, instalar dependencia nem comando no terminal. Um botao primario faz tudo (liga, registra no outro app, testa), o estado aparece na mesma linha (ligado / registrado / teste ok, com o motivo se falhar) e os passos curtos de uso ficam **na mesma tela**. O comando manual para quem prefere o terminal e nivel 3, dobrado.

## 7. Texto

- Curto. Rotulos de uma ou duas palavras; descricoes de uma linha. Corte texto explicativo que repete o que a tela ja mostra.
- Linguagem da pessoa, nao do codigo: sem ids, sem jargao interno, sem nomes de campo.
- Erros em linguagem humana, com o que fazer, nunca o codigo cru em ingles. Codigo interno (ids de erro, nomes de excecao) nunca aparece para a pessoa; o texto tecnico, quando util para suporte, fica dobrado em "Ver o motivo".
- Estado honesto: o que a pessoa parou aparece "Parado por voce", nao "Falhou".
- **Comparacao em linhas, nao em frase.** Uma linha curta por opcao, todas no mesmo formato ("128 GB, 16 vCPUs: $2.05 /hr"), a melhor primeiro, e a diferenca embaixo ("You save $237.60 a month."). Nunca "X com A, em vez de Y com B". (2027-01-01)
- Confirmacoes na propria pagina ("Salvo", "Excluir X?"), nao dialogos nativos do sistema.

## 8. Escala e zoom

- Teste a tela em 100%, 125%, 150% e 200% de escala e numa janela baixa. Nada essencial rola para fora, nada corta o titulo.
- Quando faltar espaco, recolha por tier (secao 1): nivel 4, depois 3.
- Acao principal a vista sem rolar: em painel ao lado, painel que gruda, popover e dialogo, os campos de entrada e as acoes principais (Enviar, Salvar, Confirmar) aparecem inteiros na janela sem rolar a pagina, num notebook 1366x768 com zoom de 150% (911x459 de CSS). O que cresce (historico, lista) rola por dentro; o campo e os botoes ficam fixos. Nunca dimensione um painel com `calc(100vh - Npx)` adivinhando o que fica acima dele. Automatize a conferencia (medida de DOM nesse tamanho) no teste de layout e na validacao: clique por seletor rola sozinho e esconde o defeito.

## Processo

1. **Tier table:** liste os elementos e o nivel de cada um (secao 1). Inclua no PR ou na spec.
2. **Esboco:** posicione por nivel; marque o unico primario de cada area.
3. **Implemente** seguindo as secoes 2-7.
4. **Prints:** tire print a 100% e 150% (e do painel de criacao, se houver). Olhe como a pessoa olharia: o que chama atencao primeiro e o nivel 1?
5. **Checklist:** passe a lista de verificacao abaixo antes de pedir revisao.
6. **Feedback novo:** quando o Alan der uma regra nova de UI/UX, acrescente-a na secao certa desta skill (generalizada, sem dado de projeto) antes de seguir.

## Red flags

- Enviar, Salvar ou campo que so aparece rolando a pagina; painel com altura `calc(100vh - Npx)`.
- Dois botoes primarios na mesma area.
- Contador de tempo fora do botao que ele bloqueia; aviso ou explicacao entre dois botoes.
- Vaos verticais diferentes entre campos do mesmo formulario; rotulo colado no campo ou na ajuda de cima; gap avulso por tela em vez do token de espaco compartilhado.
- Historico, conversas antigas ou aviso informativo no meio da tela, acima ou entre o conteudo principal.
- Controle solto/flutuando sem ancora visual; botoes desalinhados, ou o mesmo botao com altura diferente em outra pagina.
- A mesma coisa com dois nomes (botao "Approve", status "Ok").
- Chat de criacao com seletor de conectores, prompt pre-preenchido ou aberto como conversa comum.
- Campo de chat com agente que e uma textarea crua, sem botao de enviar ou sem anexos.
- Campo de edicao que reseta o texto ou o tamanho enquanto a pessoa escreve ou ao clicar fora.
- Mesmo estado dito duas vezes na linha; "concluido em Xs" ou contagem de arquivos em destaque depois que a operacao terminou.
- Tela sem Voltar; edicao in-section que empurra a lista; criacao que recomeca do zero.
- Zoom que afeta o app inteiro quando a pessoa queria so o canvas.
- Texto longo explicando a tela; erro cru ou codigo interno visivel; jargao interno.
- Card em que so o titulo e clicavel.
- Integracao que pede arquivo a mao, reinicio ou comando no terminal para ligar.
- Metadados ou atalhos repetidos embaixo de cada item; dica ou sugestao como cartao no fluxo, sem X e sem "Nao mostrar mais".

## Verification

- [ ] Campos e acoes principais de paineis, popovers e dialogos a vista sem rolar em 911x459 (1366x768 com zoom de 150%).
- [ ] Existe uma tabela de tiers e a ordem visual bate com ela.
- [ ] Um so primario e um so Cancelar por area.
- [ ] Contagem regressiva dentro do botao; avisos abaixo de todos os botoes.
- [ ] Espacamento vertical uniforme (rotulo-campo igual em todos; campo-proximo rotulo igual e maior), inclusive em secoes recolhidas, vindo do token compartilhado.
- [ ] Nivel 4 (historico, conversas, avisos) fora da area principal.
- [ ] Metadados e avisos sem acao por item atras de um "i" (com ponto quando ha aviso); dicas flutuantes com X e "Nao mostrar mais".
- [ ] Voltar/Avancar funcionam e lembram o objeto aberto.
- [ ] Chats de criacao: sem seletores, campo vazio, ferramentas fixas, painel ao lado, mudanca ao vivo, fora da lista comum.
- [ ] Todo campo de chat com agente usa o compositor do chat principal (visual, enviar, anexos).
- [ ] Campos de edicao mantem texto, cursor e tamanho durante re-render e ao perder o foco; crescem com o conteudo.
- [ ] Cards clicaveis por inteiro; nada desalinhado ou flutuando.
- [ ] Um teste mede topo e altura dos controles em cada pagina, visao e largura.
- [ ] Cada coisa tem um nome so em todas as paginas, nos dialogos e no que se exporta.
- [ ] Prints a 100% e 150% conferidos.
- [ ] Textos curtos, sem jargao, erros com acao.
- [ ] O que a UI faz tambem da para fazer pelo agente.
