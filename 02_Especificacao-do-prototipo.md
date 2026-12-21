# Furla Intelligence Hub: especificação do protótipo

Descreve o que `prototipo/index.html` faz hoje. Serve de referência para evoluir o protótipo e para o desenvolvimento real.

## Perfis de acesso

O perfil é trocado no seletor "Ver como", na barra de demonstração (no alto, recolhível). O link `prototipo/?entrar=rafael` abre direto no perfil do Rafael.

| Perfil | Chave | Módulos iniciais | O que só ele faz |
| --- | --- | --- | --- |
| Rafael, decisor | `rafael` | Início, Resultados, Oportunidades, Programa de ligações, Agenda | Registrar a decisão de um convite |
| Caio, coordenação | `caio` | Todos | Mover cartões, editar fichas, criar produção, editar permissões |
| Nayara, administrativo | `nayara` | Início, Agenda, Contatos, Administrativo, Equipe e permissões | Nada exclusivo; muda horários e marca pagamentos |
| Editor de cortes | `editor` | Produção, Agenda | Nada exclusivo |

A coordenação pode ligar e desligar módulos de qualquer perfil em Equipe e permissões. Ela não pode tirar de si mesma o acesso a esse módulo.

## Módulos

### Início (`visao`)

- Para o Rafael, as decisões pendentes aparecem antes dos indicadores.
- Cada decisão mostra organizador, data, valor, público e prazo, com três ações: aceitar, pedir mais informações e recusar.
- Indicadores: seguidores no Instagram, inscritos no YouTube, inscrições no programa de ligações e valor em negociação.
- Pendências da operação: autorizações faltando, cortes aguardando aprovação, falhas de postagem e pagamentos em atraso.
- Agenda da semana e tarefas do perfil ativo.

### Oportunidades (`oportunidades`)

- Kanban com sete etapas: Recebido, Qualificação, Decisão do Furla, Aprovado, Proposta e contrato, Concluído, Recusado.
- Tipos: Palestra, Parceria, Imprensa, Mentoria, Café da manhã, Almoço e Janta. Há filtro por tipo.
- Ficha com organizador, contato, origem, data, tema, público, orçamento, dados que faltam, histórico e notas.
- Registro de novo convite. Data, tema ou orçamento em branco entram como dados que faltam.

Regras:

- Só a coordenação move cartões e altera a etapa.
- Um convite com dados faltando não pode ser enviado para decisão.
- Só o Rafael registra a decisão. Aceitar leva a Aprovado, recusar leva a Recusado, pedir informações devolve para Qualificação com um dado faltante novo.
- Toda mudança entra no histórico com autor e horário.

### Programa de ligações (`ligacoes`)

- Seis etapas: Inscrito, Triagem, Horário confirmado, Gravado, Em edição, Publicado.
- Funil de conversão por etapa e busca por nome, código ou tema.
- Ficha com cidade, origem, tema, horário, episódio, corte, próxima pendência e situação da autorização.

Regras:

- A autorização de uso de imagem e voz é um campo separado da etapa.
- Sem autorização recebida, a inscrição não avança de Horário confirmado para Gravado.
- Só a coordenação avança etapas e vincula autorizações.

### Produção (`producao`)

- Cada peça tem código (`FH-0000`), título, produção, formato, canal, responsável, versão, status e prazo.
- Seis status: Bruto recebido, Em edição, Aguardando aprovação, Aprovado, Agendado, Publicado.
- Fila de aprovação com aprovar versão e pedir ajuste. Pedir ajuste devolve para edição, aumenta a versão e passa a peça para o editor.
- Exceções: peça com falha de postagem. A ação confere o canal antes de publicar de novo, para não duplicar.
- Acervo no Drive: estrutura de cinco pastas por produção, de `01_Briefing` a `05_Publicados`.
- Criar produção gera o registro e a estrutura de pastas (simulada).

### Contatos (`contatos`)

- Lista única que junta contatos de oportunidades e inscritos do programa.
- Mostra organização ou cidade, tipo, origem e quantidade de registros ligados. Tem busca.

### Métricas (`metricas`)

- Abas: Instagram, YouTube, LinkedIn e Site.
- Quatro indicadores por canal, evolução em 12 semanas e tabela por publicação ou página.

### Agenda (`agenda`)

- Semana de 14 a 20 de dezembro de 2026, por dia.
- Mudar horário mostra quem precisa ser avisado e registra o aviso gerado.

### Administrativo (`administrativo`)

- Contratos, notas fiscais e pagamentos, com fornecedor ou cliente, valor, vencimento e situação.
- Ações: marcar como pago e marcar como assinado. Há filtro por tipo.

### Equipe e permissões (`equipe`)

- Matriz de módulos por perfil, editável pela coordenação.
- Tarefas por pessoa, com prazo e marcação de concluída.

### Roteiro de implantação (`implantacao`)

- O que é real e o que é simulado na demonstração.
- Quatro fases, cada uma com critério de aceite.
- Tabela de fontes com o que cada uma exige e em que fase entra.

| Fase | Entrega | Critério de aceite |
| --- | --- | --- |
| 1. Núcleo de decisão | Oportunidades, programa de ligações, visão executiva, tarefas e permissões | A equipe localiza a autorização de uma inscrição em uma busca. O Rafael registra uma decisão pelo celular. |
| 2. Dados conectados | Instagram, YouTube, e-mail, agenda e Drive ligados ao Hub | Nenhum número aparece sem fonte e sem a data da última atualização. |
| 3. Produção e acervo | Pastas automáticas, versões por peça, contratos e pagamentos ligados às entregas | Criar uma produção gera as pastas e os vínculos sem trabalho manual. |
| 4. Automação supervisionada | Cortes por IA na fila de aprovação, lotes liberados por canal | Um bruto real vira corte aprovado e publicado em canal autorizado, com uma exceção encaminhada. |

## Modelo de dados

Todos os registros ficam no objeto de estado `S`.

| Coleção | Campos |
| --- | --- |
| `ops` | `id`, `titulo`, `tipo`, `org`, `contato`, `origem`, `data`, `tema`, `publico`, `valor`, `etapa` (0 a 6), `prazo`, `faltam[]`, `hist[]` com `q`, `t`, `x` |
| `insc` | `id`, `nome`, `cidade`, `origem`, `tema`, `etapa` (0 a 5), `aut` (`pendente` ou `recebida`), `horario`, `episodio`, `corte` |
| `prods` | `id`, `nome`, `frente` |
| `pecas` | `id`, `titulo`, `prod`, `formato`, `canal`, `resp`, `versao`, `st` (0 a 5), `link`, `falha`, `prazo` |
| `contatos` | `nome`, `org`, `tipo`, `origem` |
| `agenda` | `id`, `dia` (0 a 6), `hora`, `titulo`, `tipo`, `avisar[]` |
| `adm` | `id`, `tipo`, `desc`, `forn`, `valor`, `venc`, `st` |
| `tarefas` | `id`, `quem`, `txt`, `prazo`, `ok` |
| `avisos` | `t`, `x` |
| `perms` | por perfil, lista de módulos visíveis |

## O que é simulado

- Os totais de seguidores são reais (Instagram 440 mil, YouTube 25,7 mil inscritos, LinkedIn 74.491, informados em 15/12/2026). Variações, alcance, números por publicação, nomes de organizadores, valores e pessoas inscritas são fictícios.
- Não há integração com nenhuma plataforma. Os indicadores trazem o rótulo "conexão prevista".
- Publicar, agendar, avisar e criar pastas alteram só o estado do protótipo.
- O estado fica no navegador de quem usa e não é compartilhado entre pessoas ou aparelhos.

## O que não está no protótipo

- Furla News e comunidade.
- Editor do site público.
- Edição de vídeo por IA e publicação real.
- Login, banco de dados e controle de acesso real.

## Acrescentado depois da primeira versão

- **Resumo semanal**: unido ao Início na reformulação. Era: resultados com fonte, itens que precisam de ação, decisões registradas pelo Rafael e tarefas abertas por pessoa. Visível para Rafael e coordenação.
- **Tarefas**: a coordenação cria e edita tarefas (texto, responsável, prazo) em Equipe e permissões.
- **Administrativo**: coordenação e administrativo cadastram contrato, nota fiscal ou pagamento. Contrato entra como "Em revisão"; nota e pagamento vencidos antes de hoje entram como "Em atraso".
- **Ficha de contato**: clicar em um contato abre oportunidades, inscrições e compromissos ligados a ele.
- **Estado compartilhado**: o estado fica na tabela `hub_estado` do Supabase (`supabase/schema.sql`), com login por nome para a apresentação.
- **Mídia paga**: virou a aba "Mídia paga" de Resultados, com dados de demonstração. A leitura ao vivo abaixo fica prevista: alcance, frequência, CTR, CPC, custo por inscrição e investido dos últimos 30 dias pela Marketing API da Meta (função `instagram`, token EAA com `ads_read`). Sem conexão, os indicadores aparecem como "conexão prevista".
- **Edição de cortes com a Opus Clip (Produção)**: coordenação ou editor clica em "Enviar vídeo bruto" e escolhe a produção e o arquivo. O vídeo vai do navegador direto para `02_Brutos` no Drive e o Hub cria o projeto na Opus. O link do bruto fica público só até os cortes chegarem. A cada minuto o Hub confere se os cortes ficaram prontos, copia cada um para `03_Edicao` e o coloca na fila de aprovação com "Ver corte". Ao aprovar, o arquivo vai para `04_Aprovados`. Só então aparece "Publicar", que escolhe a rede conectada na Opus, título, legenda e, se quiser, o horário. A função recusa publicar um corte que não esteja aprovado no Hub. Depois de publicado, o arquivo vai para `05_Publicados`. Tudo está na função `google` e usa os secrets `OPUS_API_KEY` e, se houver mais de uma organização, `OPUS_ORG_ID`. As redes são conectadas uma vez dentro da Opus.
- **Inscrições pelo site (Programa de ligações)**: o formulário público fica em `inscricao/index.html`. Ele grava nome, WhatsApp, e-mail, Instagram, cidade, tema e consentimento, mais a origem do primeiro acesso: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, site de origem e página. Também registra visita, início do preenchimento e envio por sessão. O link do ManyChat deve levar os UTMs, por exemplo `inscricao/?utm_source=instagram&utm_medium=manychat&utm_campaign=ligacao`. As tabelas estão em `supabase/inscricoes.sql`. O site só consegue gravar, e a leitura é feita pela função `leads`, que exige a chave `HUB_CHAVE`. No Hub, o Programa de ligações mostra a origem das inscrições (visitas, começaram, enviaram e conversão por origem e campanha) e a lista de inscrições do site com link para o WhatsApp. Caio muda a etapa e Rafael vê a lista sem editar. O Rafael passou a ver o Programa de ligações.

## Reformulação de 17/12/2026 (guia de reformulação)

- **Dados de demonstração**: as telas do Rafael leem um conjunto fixo de dados fictícios com 12 semanas de histórico, e todo cartão tem o selo "dado de demonstração", com fonte e horário ao passar o mouse. O Hub usa a data real: a cada dia, os dados de demonstração (escritos para terça, 15/12/2026) são deslocados para manter a mesma distância de hoje, então prazos, agenda, tarefas e semanas dos gráficos nunca ficam parados no passado. O deslocamento é gravado no banco uma vez por dia (campo `base` em `S`, função `alinhar()`) e vale também para o que a equipe registrar; deve sair quando o Hub passar a guardar dados reais. "Decidido hoje" mostra só as decisões tomadas no dia.
- **Conexões (`#conexoes`)**: aberta pela barra de demonstração ou pelo Roteiro. Mostra, identificadas como "conta de teste da equipe", as leituras ao vivo de Instagram, YouTube, Google Agenda e Drive e formulário do site. Se uma fonte falha, aparece o último valor e "Atualização indisponível desde DD/MM. A equipe foi avisada." Os eventos reais do Google Agenda aparecem só aqui. Insights do Instagram e Meta Ads ficam como "Prevista" no Roteiro.
- **Início do Rafael**: cabe em uma tela de 1440×900. Ordem: linha de abertura, decisões por prazo ("vence hoje" em âmbar, vencido em vermelho), hoje e amanhã, quatro indicadores com variação contra a semana anterior, o que mudou e uma linha por frente. Setas voltam às semanas fechadas.
- **Decisões**: aceitar pede confirmação; recusar pede motivo e pedir informações pede o que falta, os dois com opções prontas. O aviso traz "Desfazer" por 7 segundos. O cartão decidido vai para "Decidido hoje", e o pedido aparece na ficha e no quadro.
- **Navegação**: o menu do Rafael é Início, Resultados, Oportunidades, Programa de ligações e Agenda. Conexões e Roteiro saem do menu. Cada "Abrir" leva à tela já filtrada, a troca de tela volta ao topo e o contador do menu conta o que aguarda aquela pessoa.
- **Indicadores**: calculados em um só lugar (`ind()` no código). Autorizações aparecem como "4 pendentes, 1 trava a próxima gravação"; valores separados em "em negociação" e "aprovados".
- **Mensagens**: erros das plataformas vão para o console do navegador; a tela mostra só frases em português.

## Além do esperado: parecer, rascunhos e modo reunião (17/12/2026)

Os três recursos leem o estado que já existe: nenhum campo novo em `S`, nenhuma mudança no banco e nenhuma chamada externa. Os textos são exemplos escritos para a demonstração e aparecem com o selo "exemplo do que a IA gera na versão final". Na versão final, a IA redige a partir da ficha, da agenda e do histórico, e a equipe revisa.

- **Parecer por convite**: todo convite na etapa "Decisão do Rafael" mostra na ficha um parecer com recomendação, aderência, atuação no banco, valor e agenda. O valor é comparado, em `valorTxt()`, com a média dos convites aprovados ou em contrato. Os textos ficam na constante `PARECER`, por código do convite (hoje `OP-031` e `OP-032`). Convite sem texto mostra só a leitura automática da ficha. O cartão de decisão ganha o selo "Parecer: aceitar" ou "Parecer: pedir dados"; entre 1001 e 1560 px de largura o selo perde o prefixo, para o Início do Rafael continuar em uma tela. Para o Rafael, "Seguir a recomendação" abre a confirmação correspondente, com o pedido já preenchido.
- **Rascunhos para a coordenação**: na ficha do convite, o Caio vê a mensagem pronta para o organizador, conforme a situação: aceite (etapa Aprovado), recusa (com o motivo quando é agenda ou conflito com o banco), pedido de informações do Rafael ou cobrança dos dados que faltam. Na ficha de inscrição com autorização pendente, vê o pedido de autorização. "Copiar texto" copia o rascunho. As funções são `rascunho()`, `rascOp()` e `rascAut()`.
- **Modo reunião**: botão no Início do Rafael e do Caio. Abre cinco telas em tela cheia: abertura, decisões (com o parecer), resultados, oportunidades e programa, próximos passos. Setas do teclado ou os botões trocam de tela; Esc sai. É só leitura e acompanha o estado enquanto está aberto. A função é `reuniao()`.

## Visual editorial e módulo Eventos (17/12/2026)

- **Eventos**: o módulo Oportunidades passou a se chamar Eventos no menu, nos títulos, no modo reunião e no roteiro. A chave interna continua `oportunidades` (endereço `#oportunidades`, `S.ops` e `S.perms`), então o estado salvo não muda.
- **Login**: tela cheia com a foto do Rafael (`prototipo/img/furla.jpg`) à direita, escurecida à esquerda, com o nome em letras condensadas e o campo de login por cima. No celular a foto fica no alto e o campo embaixo.
- **Cartões dos módulos no Início**: função `modCards()`. Um cartão com foto por módulo liberado para o perfil, com legenda, nome e o número que importa para aquela pessoa; o clique abre o módulo. A foto de cada cartão é `prototipo/img/<chave do módulo>.jpg`. As fotos dos módulos são genéricas, do Unsplash, e devem ser trocadas por fotos do Rafael quando houver.
- **Títulos**: os títulos de página e do modo reunião usam Oswald em caixa alta (token `--cond`). Textos, números e cartões de dados continuam em Poppins.
- Com os cartões, o Início do Rafael deixou de caber em uma tela de 1440×900: decisões, hoje e amanhã e cartões aparecem sem rolar; indicadores e o restante ficam logo abaixo.

## Dados reais do YouTube e do Google Agenda (21/12/2026)

- **YouTube**: com o canal autorizado pelo dono (link da função `google-auth` com `YT_CONNECT_KEY`), a função `youtube` lê o YouTube Analytics: dia a dia dos últimos 2 anos (visualizações, minutos assistidos, inscritos ganhos e perdidos) e os vídeos mais vistos em 28 dias. No Hub, `aplicarYT()` troca as séries de demonstração do canal pelas reais no Início, em Resultados, na evolução, nos alertas e no modo reunião, com o selo "dado real". As semanas do canal são os 7 dias que terminam no último dia com dados (o Analytics atrasa uns 2 dias). Os inscritos de cada semana são calculados para trás a partir do total público. Sem a autorização, continua a demonstração e Conexões mostra o motivo.
- **Google Agenda**: com a conta conectada, Início, Agenda, relatório e modo reunião mostram os eventos reais das próximas duas semanas no lugar da agenda de demonstração (`agL()`); para o Rafael, todos os eventos da agenda conectada contam como dele. Se a leitura falhar, volta a agenda de demonstração.
- Os demais canais e módulos continuam com dados de demonstração.
