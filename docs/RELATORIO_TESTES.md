# Relatório de Testes Automatizados — CodeStar

**Projeto:** CodeStar (Trabalho de Conclusão de Curso em Engenharia de Software)  
**Ambiente:** Next.js 16 (App Router), React 19, TypeScript, Jest & Testing Library  
**Data:** 19 de Novembro de 2026  
**Status da Suíte:** 20 suítes de testes, 191 testes executados, 0 falhas, 0 testes ignorados.

---

## 1. Ferramentas e Como Executar

A infraestrutura de testes foi configurada utilizando o framework de testes **Jest** em conjunto com o compilador **`next/jest`** (adaptador oficial do Next.js baseado no compilador SWC), garantindo compatibilidade integral com TypeScript moderno e React 19.

### Tecnologias Utilizadas:
* **Jest:** Framework de testes unitários e de integração.
* **`next/jest`:** Integração nativa com a pipeline do Next.js sem necessidade de `ts-jest`.
* **`jest-environment-jsdom`:** Simulação do DOM no ambiente Node.js.
* **`@testing-library/react` & `@testing-library/jest-dom`:** Renderização de componentes e asserções semânticas da interface.
* **Mocks Customizados:** Mock de `AudioContext` nativo da Web Audio API (`src/audio/__tests__/mockAudio.ts`) e mocks isolados de cliente Supabase e roteamento do Next.js.

### Comandos de Execução:
```bash
# Executa todos os testes automatizados
npm test

# Executa os testes em modo contínuo (watch)
npm run test:watch

# Executa a suíte completa com relatório de cobertura de código
npm run test -- --coverage
```

---

## 2. Matriz de Módulos Testados

A suíte cobre todas as etapas da plataforma desde a DSL até a gestão pedagógica de turmas:

1. **DSL do CodeStar (`src/dsl`):**
   * **Lexer:** Tokenização de palavras-chave, instrumentos, números, quebras de linha, comentários (`#` e `//`), sugestões de caixa alta/baixa e tolerância a traços.
   * **Parser:** Construção da Árvore Sintática Abstrata (AST), blocos `REPEAT...END` simples e aninhados, sincronização e recuperação contra erros sintáticos.
   * **Interpreter:** Execução semântica, indexação temporal de passos (`stepIndex`), emissão de eventos rítmicos (`play`, `wait`) e limitadores contra loops infinitos.
   * **Bugs Históricos:** Testes específicos de regressão para laços vazios e explosão de erros semânticos.

2. **Catálogo e Verificação de Desafios (`src/challenge`):**
   * Desafios oficiais (Básico, Intermediário e Avançado).
   * Verificação de especificações por contagem e por padrão (`pattern`).
   * Validação de restrições de código (`requireRepeat` e `maxLines`).

3. **Autenticação, Sessão e Redirecionamentos (`src/lib/auth`):**
   * Função pura `resolveRedirect` testada para todos os papéis (`student` e `teacher`), com e sem sessão, rotas públicas (`/login`, `/auth/callback`), `/onboarding` e proteção de rotas restritas (`/professor/*`).
   * Extração de metadados de usuário (`parseUserMetadata`).

4. **Progresso e Persistência (`src/progress`):**
   * Repositório local em memória e `LocalStorage`.
   * Repositório Supabase (`SupabaseProgressRepository`): migração silenciosa, persistência em tabela `progress` e tolerância a falhas de rede.
   * Cálculo de nós da trilha visual (`computeTrailState`: concluído, atual e bloqueado).

5. **Estatísticas e Ranking (`src/lib/dashboard`):**
   * Soma de XP (`computeXp`) e determinação de níveis (`levelFromXp`: Iniciante, Aprendiz, Ritmista, Mestre).
   * Função pura `buildRanking`: mescla usuário real com dados fictícios de `MOCK_STUDENTS`, desempate alfabético por nome e exibição do usuário mesmo fora do top 5.

6. **Gerenciador do Professor e Desafios Customizados (`src/lib/teacher`):**
   * Geração e validação de códigos de turma (`generateClassCode`, `isValidClassCode`): 6 caracteres alfanuméricos maiúsculos sem caracteres ambíguos (0, O, 1, I, L).
   * Validação do padrão rítmico (`validateChallengeSpec`): mínimo 2 passos, máximo 32 passos, ao menos um passo sonoro, regras para `maxLines` e `requireRepeat`.
   * Geração automática de critérios de sucesso (`buildSuccessCriteria`).
   * Conversão de registros do banco em entidades de desafio (`customChallengeRowToChallenge` com prefixo `custom:<uuid>`).
   * Regra mandatória de publicação: exigência de que a solução de referência execute com sucesso e cumpra o próprio desafio antes de permitir publicação.

7. **Componentes Visuais da Plataforma:**
   * `Dashboard`: Renderização de loading skeleton, visão completa do aluno (0, 1 e todos os desafios concluídos) e visão enxuta do professor.
   * `Trail`: Nós oficiais e seção "Desafios da turma" com regra sequencial e bloqueio.
   * `ChallengeEditor`: Adição/remoção de passos na grade rítmica, teste interativo de solução de referência e bloqueio de publicação inválida.
   * `ChallengeWorkspace`, `ChallengeSidebarNav`, `App`.

---

## 3. Resumo da Cobertura de Código

Resultado oficial gerado via `npm run test -- --coverage`:

```text
--------------------------|---------|----------|---------|---------|---------------------------------------------------------
File                      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                                       
--------------------------|---------|----------|---------|---------|---------------------------------------------------------
All files                 |   80.06 |    64.16 |   70.77 |   80.64 |                                                         
 audio                    |   97.33 |    72.41 |   92.85 |   97.22 |                                                         
  engine.ts               |   97.33 |    72.41 |   92.85 |   97.22 | 234-238                                                 
 challenge                |   96.03 |    96.05 |     100 |   96.62 |                                                         
  challenge.ts            |   96.03 |    96.05 |     100 |   96.62 | 82,90,101                                               
 components               |   61.91 |    49.86 |   59.04 |   62.04 |                                                         
  ChallengeEditor.tsx     |   56.39 |    44.04 |   60.97 |   57.81 | Ramificações de feedback e modais                       
  ChallengePanel.tsx      |     100 |    71.42 |     100 |     100 | 28-43                                                   
  ChallengeSidebarNav.tsx |    91.3 |    67.74 |      75 |   94.44 | 43                                                      
  ChallengeWorkspace.tsx  |      75 |       76 |   64.28 |   74.07 | 59,63,73-88,93-94,98-99,103                             
  CodeEditor.tsx          |   56.66 |    43.75 |    62.5 |   53.84 | 35-36,42-54                                             
  FeedbackPanel.tsx       |     100 |    78.94 |     100 |     100 | 24,89                                                   
  RhythmVisualizer.tsx    |     100 |     90.9 |     100 |     100 | 70,84                                                   
  RunControls.tsx         |     100 |       75 |     100 |     100 | 46                                                      
  Trail.tsx               |     100 |    94.73 |     100 |     100 | 171                                                     
 dsl                      |   95.63 |    84.69 |   95.23 |    95.5 |                                                         
  index.ts                |   82.35 |      100 |     100 |   82.35 | 7-9                                                     
  interpreter.ts          |   97.72 |    81.25 |      75 |   97.67 | 37                                                      
  lexer.ts                |     100 |      100 |     100 |     100 |                                                         
  parser.ts               |   94.44 |    78.18 |     100 |   94.18 | 162,224-234                                             
 state                    |   95.65 |    94.44 |     100 |   95.45 |                                                         
  appReducer.ts           |   95.65 |    94.44 |     100 |   95.45 | 134                                                     
--------------------------|---------|----------|---------|---------|---------------------------------------------------------
```

> **Destaque:** As camadas centrais de domínio (**`challenge.ts` com 96.03%**, **`audio/engine.ts` com 97.33%**, **`dsl/lexer.ts` com 100%** e **`dsl/parser.ts` com 94.44%**) continuam acima da meta de 90%.

---

## 4. Limitações Conhecidas

Para fins de documentação acadêmica e limites de escopo do projeto, as seguintes restrições devem ser consideradas:

1. **Autocadastro de Papéis:** Qualquer usuário pode selecionar o perfil de "Professor" no onboarding sem necessidade de validação institucional prévia.
2. **Dados de Classificação Fictícios:** O ranking da plataforma utiliza uma base ilustrativa de 7 estudantes simulados (`MOCK_STUDENTS`) combinada com a pontuação do usuário logado, claramente sinalizado na interface.
3. **Visibilidade do Desempenho:** O professor gerencia suas turmas e desafios, mas ainda não possui um painel analítico individualizado de notas ou progresso por aluno.
4. **Expressividade Rítmica Linear:** Cada desafio avalia um padrão linear sequencial de tempos (`kick`, `snare`, `hihat`, pausa), sem suporte na DSL para polifonia simultânea (tocar dois tambores no exato mesmo microssegundo), variáveis globais ou estruturas condicionais (`IF/ELSE`).
5. **Simulação Web Audio:** Os testes rodam em ambiente JSDOM com Web Audio mockado, dependendo de testes manuais em navegadores reais para validar latência e políticas de autoplay.
