# NEXO 2.0 · Matriz visual

| Rota | Estrutura aplicada | Dados | Estado |
| --- | --- | --- | --- |
| `/` | App shell, banner, KPIs, cards e gráficos do preview | `operations/summary` | Implementada |
| `/ordens-de-instalacao` | Cabeçalho, filtros, abas, tabela e modal com abas | `service-orders` | Implementada |
| `/mudancas-de-endereco` | Cabeçalho, filtros, abas, tabela e modal com abas | `service-orders` | Implementada |
| `/protocolos` | Quadro Kanban e modal de consulta | `protocols` | Implementada |
| `/comunicacao` | KPIs, distribuição operacional e estado vazio | `operations/summary` | Implementada |
| `/solicitacoes` | KPIs, distribuição operacional e estado vazio | `operations/summary` | Implementada |
| `/projetos` | KPIs, distribuição operacional e estado vazio | `operations/summary` | Implementada |
| `/atividades` | KPIs, distribuição operacional e estado vazio | `operations/summary` | Implementada |
| `/qualidade` | KPIs e motivos de fechamento | `operations/summary` | Implementada |
| `/capacidade` | KPIs e carga por regional | `operations/summary` | Implementada |
| `/relatorios` | KPIs e resumo exportável | `operations/summary` | Implementada |
| `/configuracoes` | Hub administrativo, modais e formulários | APIs administrativas | Implementada |

## Evidências

- `npm test`: 9 testes aprovados.
- `npm run build`: build Vite aprovado.
- Login local aberto em desktop: imagem do painel esquerdo, composição do preview e sem erros de console.
- Service worker atualizado para `nexo-shell-v5-rebuild`.

## Limite de publicação

O release em produção permanece bloqueado até a aprovação visual solicitada pelo prompt de reconstrução.
