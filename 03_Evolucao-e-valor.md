# Evolução no tempo e valor entregue

Decidido em 17/12/2026, depois da reunião com o Caio. Dois pedidos: comparar resultados ao longo do tempo (mês, trimestre, ano) com filtros, e fazer o Hub agregar valor à operação em vez de só mostrar dados. Tudo abaixo já funciona em `prototipo/index.html` com dados de demonstração; este documento diz o que cada parte faz e o que falta para virar real.

## 1. Regra da plataforma: todo número abre a própria evolução

- Qualquer cartão de número de desempenho é clicável e abre a janela **Evolução** daquele indicador. O padrão da tela continua enxuto (valor e variação contra a semana anterior).
- Na janela há três filtros, iguais em todo lugar:
  - **Janela:** 4 semanas, 3 meses, 6 meses, 12 meses, ano de 2026 ou meses escolhidos (de/até).
  - **Comparar com:** período anterior de mesmo tamanho ou mesmo período do ano anterior.
  - **Agrupar por:** automático, semana, mês ou trimestre.
- A janela mostra o total do período, a variação, o gráfico com as duas linhas, uma leitura em texto e a tabela período a período.
- A escolha de janela, comparação e agrupamento fica guardada por pessoa (`localStorage`, chave `<KEY>-evo-<login>`).
- No código: `kpi(rótulo, valor, variação, fonte, atributos, chaveDaSérie, valorAtual)`. Com a chave da série, o cartão vira clicável. Ao criar um número novo, registre a série em `EVO` e passe a chave.

### Como cada indicador se agrupa
Cada série tem um tipo: `estoque` (seguidores: vale o último valor do período), `fluxo` (alcance, visitas, inscrições, valor fechado: soma) ou `media` (taxas e tempos: média). O campo `inv` marca os indicadores em que menor é melhor (tempo de retorno, custo por inscrição), para a cor da variação ficar certa.

A comparação é sempre entre períodos de mesmo tamanho: cada linha da tabela compara as mesmas semanas, deslocadas. O período em curso aparece como "em andamento".

## 2. Onde aparece

| Lugar | O que mudou |
|---|---|
| Início | Cartões de indicadores abrem a evolução. Novo cartão **Alertas da semana**. |
| Resultados | Abas novas: **Evolução** (com filtro de canal e indicador), **WhatsApp** e **Funil e conteúdo**. Cada canal ganhou o botão "Ver janela maior". |
| Eventos, Produção, Mídia paga | Os cartões de número abrem a evolução. |
| Modo reunião | Tela nova **Evolução**, entre Resultados e Eventos e programa. |
| Menu (Rafael e Caio) | **Relatório da semana** e **Valor entregue**. |

## 3. WhatsApp (canal Furla News) e LinkedIn pessoal

Não há API oficial para as métricas de canal do WhatsApp: os números ficam em Insights, dentro do aplicativo, para quem administra o canal, e cobrem uma janela curta. Por isso o canal entra por **lançamento semanal**: seguidores, contas alcançadas, encaminhamentos e publicações. O Hub guarda o histórico e compara.

- Botão "Lançar esta semana" (perfil da coordenação) nas abas WhatsApp e LinkedIn. Um lançamento por canal e semana; lançar de novo substitui.
- Os lançamentos ficam em `S.lanc` no protótipo e viram o ponto da semana atual na série.
- Versão final: a pessoa envia a captura da tela de Insights, a IA lê os números e a pessoa confere antes de salvar.
- Não usar API não oficial do WhatsApp: opera fora das regras e expõe o número a bloqueio.
- LinkedIn: o perfil do Rafael é pessoal. A API de análise de publicações de membros só é liberada a ferramentas aprovadas pelo LinkedIn. Enquanto não houver uma no meio, o canal segue por lançamento.

## 4. Alertas de desvio

Compara a semana atual com a média das quatro anteriores. Para seguidores, compara o ganho da semana com o ganho médio. Dispara quando o desvio passa de 8% (fluxos e médias) ou de 30% (ganho de seguidores). Lista os desfavoráveis primeiro. Indicadores vigiados: lista `VIG` no código. Os limites devem ser calibrados com a operação depois de dois meses de dados reais.

## 5. Relatório da semana

Montado só com dados do Hub, sem texto escrito à mão: decisões pendentes, alertas, números (semana, 4 semanas, 12 meses), operação e agenda. Tem versão em texto com botão de copiar e a programação de envio (dia, hora e canal).

**No protótipo o envio não acontece.** Versão final: função agendada no Supabase que monta o texto e envia por e-mail e pela API oficial do WhatsApp Business.

## 6. Funil e conteúdo ligado a resultado

- Dois funis sobre a mesma janela e comparação: **Programa de ligações** (alcance, visitas, inscrições, ligações gravadas, cortes) e **Eventos** (convites recebidos, aceitos, valor fechado), com a taxa de cada passo.
- **Conteúdo ligado a resultado:** para cada publicação, alcance, novos seguidores, inscrições e convites nos 7 dias seguintes.
- No protótipo essa tabela é fixa e a ligação é por proximidade de data. Versão final: a ligação vem do link rastreado (UTM) que o formulário do site já grava em `hub_inscricoes`.

## 7. Valor entregue

Tela que responde "o que o Hub fez pela operação": horas de relatório poupadas, convites respondidos no prazo, tempo até o primeiro retorno, valor fechado, decisões registradas, alertas emitidos e quantos viraram ação, cortes publicados.

A conta de horas usa uma premissa: 2 horas por relatório semanal (`PREM` no código). Ajustar com a operação na implantação.

## 8. O que é demonstração e o que falta para ser real

| Parte | No protótipo | Para a versão final |
|---|---|---|
| Histórico | 104 semanas geradas no navegador, terminando nos valores das telas | Tabela `hub_historico` (ver `supabase/historico.sql`) gravada todo dia |
| Coleta | Não há | Função agendada diária que lê Instagram, YouTube, Meta Ads e site e grava uma linha por indicador |
| Passado | Inventado | Importação única dos relatórios exportados de cada plataforma |
| Lançamentos | Guardados no estado do Hub | Tabela `hub_lancamento` |
| Alertas | Calculados sobre o histórico de demonstração | Mesmo cálculo sobre `hub_historico` |
| Relatório | Montado na tela, sem envio | Envio agendado |
| Conteúdo e resultado | Tabela fixa | Cruzamento por UTM |

`supabase/historico.sql` ainda não foi aplicado nem testado no banco.

## 9. Ordem sugerida

1. Aplicar `historico.sql` e ligar a coleta diária de Instagram e YouTube (já conectados).
2. Trocar a função `serie()` por leitura de `hub_historico`, mantendo o formato de `EVO`.
3. Importar o histórico passado.
4. Lançamentos em `hub_lancamento` e leitura de captura por IA.
5. Envio agendado do relatório.
6. Cruzamento por UTM para conteúdo e funil.

## 10. Critérios de aceite

- Clicar em qualquer número de desempenho abre a evolução dele.
- Trocar janela, comparação ou agrupamento atualiza gráfico, leitura e tabela sem recarregar.
- A soma da tabela bate com o total da janela nos indicadores de fluxo.
- Um lançamento novo aparece no cartão, na evolução e nos alertas na mesma hora.
- No celular (390 px) nenhuma tela nova rola para o lado.
