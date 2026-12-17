# Furla Intelligence Hub: especificação do protótipo

Descreve o que `prototipo/index.html` faz hoje. Serve de referência para evoluir o protótipo e para o desenvolvimento real.

## Perfis de acesso

O perfil é trocado no seletor "Ver como", no topo da tela.

| Perfil | Chave | Módulos iniciais | O que só ele faz |
| --- | --- | --- | --- |
| Rafael, decisor | `rafael` | Visão executiva, Oportunidades, Métricas, Agenda, Roteiro de implantação | Registrar a decisão de um convite |
| Caio, coordenação | `caio` | Todos | Mover cartões, editar fichas, criar produção, editar permissões |
| Nayara, administrativo | `nayara` | Visão executiva, Agenda, Contatos, Administrativo, Equipe e permissões | Nada exclusivo; muda horários e marca pagamentos |
| Editor de cortes | `editor` | Produção, Agenda | Nada exclusivo |

A coordenação pode ligar e desligar módulos de qualquer perfil em Equipe e permissões. Ela não pode tirar de si mesma o acesso a esse módulo.

## Módulos

### Visão executiva (`visao`)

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

- **Resumo semanal (`resumo`)**: resultados com fonte, itens que precisam de ação, decisões registradas pelo Rafael e tarefas abertas por pessoa. Visível para Rafael e coordenação.
- **Tarefas**: a coordenação cria e edita tarefas (texto, responsável, prazo) em Equipe e permissões.
- **Administrativo**: coordenação e administrativo cadastram contrato, nota fiscal ou pagamento. Contrato entra como "Em revisão"; nota e pagamento vencidos antes de 15/12/2026 entram como "Em atraso".
- **Ficha de contato**: clicar em um contato abre oportunidades, inscrições e compromissos ligados a ele.
- **Estado compartilhado**: o estado fica na tabela `hub_estado` do Supabase (`supabase/schema.sql`), com login por nome para a apresentação.
- **Mídia paga (`midia`)**: alcance, frequência, CTR, CPC, custo por inscrição e investido dos últimos 30 dias pela Marketing API da Meta (função `instagram`, token EAA com `ads_read`). Sem conexão, os indicadores aparecem como "conexão prevista".
- **Edição de cortes com a Opus Clip (Produção)**: coordenação ou editor clica em "Enviar vídeo bruto" e escolhe a produção e o arquivo. O vídeo vai do navegador direto para `02_Brutos` no Drive e o Hub cria o projeto na Opus. O link do bruto fica público só até os cortes chegarem. A cada minuto o Hub confere se os cortes ficaram prontos, copia cada um para `03_Edicao` e o coloca na fila de aprovação com "Ver corte". Ao aprovar, o arquivo vai para `04_Aprovados`. Só então aparece "Publicar", que escolhe a rede conectada na Opus, título, legenda e, se quiser, o horário. A função recusa publicar um corte que não esteja aprovado no Hub. Depois de publicado, o arquivo vai para `05_Publicados`. Tudo está na função `google` e usa os secrets `OPUS_API_KEY` e, se houver mais de uma organização, `OPUS_ORG_ID`. As redes são conectadas uma vez dentro da Opus.
- **Inscrições pelo site (Programa de ligações)**: o formulário público fica em `inscricao/index.html`. Ele grava nome, WhatsApp, e-mail, Instagram, cidade, tema e consentimento, mais a origem do primeiro acesso: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, site de origem e página. Também registra visita, início do preenchimento e envio por sessão. O link do ManyChat deve levar os UTMs, por exemplo `inscricao/?utm_source=instagram&utm_medium=manychat&utm_campaign=ligacao`. As tabelas estão em `supabase/inscricoes.sql`. O site só consegue gravar, e a leitura é feita pela função `leads`, que exige a chave `HUB_CHAVE`. No Hub, o Programa de ligações mostra a origem das inscrições (visitas, começaram, enviaram e conversão por origem e campanha) e a lista de inscrições do site com link para o WhatsApp. Caio muda a etapa e Rafael vê a lista sem editar. O Rafael passou a ver o Programa de ligações.
