# Planejar aulas como designer · versão online

Endereço: https://gcmelo7.github.io/treinamentos/planejar-aulas/

| Arquivo | Para quê |
|---|---|
| `index.html` | O guia da oficina, igual ao offline, com login e salvamento automático na conta |
| `entrar.html` | Criar acesso, entrar, recuperar senha. Consentimento LGPD no cadastro |
| `painel.html` | Painel da coordenação e do facilitador: números, lista, planejamento completo, evolução, exportar CSV/JSON |
| `config.js` | URL e chave pública do Supabase, escola e oficina atuais |
| `sync.js` | Camada online: login, junta nuvem + aparelho, salva a cada alteração (1,2 s), funciona sem internet |
| `_fonte/banco.sql` | Tabelas, gatilhos, regras de acesso (RLS) e visão de análise. Rodar no SQL Editor |
| `_fonte/build_online.py` | Gera `index.html` a partir das fontes do guia offline |

## Como funciona o salvamento
- O guia continua salvando no aparelho (como no offline). A cada alteração, `sync.js` envia para a tabela `pa_planejamentos` (1 linha por canvas).
- Sem internet: segue salvando no aparelho e envia quando a conexão volta.
- A cada 10 minutos de edição, o banco guarda uma foto em `pa_versoes` (evolução do planejamento).
- Apagar um planejamento marca `apagado_em`; não some do banco.

## Atualizar o guia depois de mudar as fontes
```
python3 planejar-aulas/_fonte/build_online.py <pasta src do guia offline> planejar-aulas
```
Se o guia mudou num dos trechos ajustados, o script para e avisa.

## Novo colégio
1. `insert into pa_escolas (id, nome) values ('slug-do-colegio', 'Nome');` e uma linha em `pa_oficinas`.
2. Copie a pasta (ou ajuste `config.js`) com `ESCOLA_ID`, `ESCOLA_NOME`, `OFICINA_ID`.
3. Dê acesso ao painel para a coordenação (fim do `banco.sql`).

## Dados para análise
- Visão `pa_vw_planejamentos`: professor, segmento, os 8 blocos do canvas, ficha, nº de problemas e ideias, nº de versões.
- No painel: "Exportar planilha (CSV)" e "Exportar tudo (JSON)".
