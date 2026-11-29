# CodeStar

## Descrição

O **CodeStar** é uma plataforma educacional gamificada desenvolvida para o ensino de lógica de programação por meio da composição e execução de ritmos musicais. Através de uma Linguagem de Domínio Específico (DSL) declarativa e minimalista, estudantes interagem com conceitos fundamentais de computação (sequenciamento temporal, repetição/loops com `REPEAT`, restrições de código e otimização) enquanto recebem feedback visual e síntese sonora em tempo real via Web Audio API.

Na tela de resolução de desafios, após a execução do ritmo composto pelo aluno (com sucesso ou falha), a plataforma também reproduz automaticamente o **ritmo esperado** (após pausa de 1 passo / `0,6 s`) para facilitar a comparação auditiva, além de disponibilizar o botão **"Ouvir ritmo esperado"** para consulta a qualquer momento.

A plataforma suporta dois papéis de usuário (**Aluno** e **Professor**), integrando autenticação segura, banco de dados relacional com Row Level Security (RLS), persistência de progresso, gestão de turmas com códigos únicos e um editor avançado de desafios rítmicos.

* **Aplicação em Produção:** [https://codestar-chi.vercel.app](https://codestar-chi.vercel.app)

---

## Desafios Oficiais da Trilha

A trilha básica do CodeStar é composta por 3 desafios oficiais sequenciais:

1. **Duas batidas de bumbo (`kick-duas-batidas`) — Nível Básico (+10 XP):**
   * *Objetivo:* Produzir exatamente 2 batidas de bumbo (`kick`) em tempos diferentes, utilizando `INSTRUMENT kick`, `PLAY` e `WAIT`.
2. **Batida em laço (`laco-kick-snare`) — Nível Intermediário (+20 XP):**
   * *Objetivo:* Reproduzir o padrão bumbo – pausa – caixa – pausa duas vezes (8 passos rítmicos), com obrigatoriedade do comando `REPEAT` e no máximo 10 linhas de código.
3. **Groove completo (`groove-completo`) — Nível Avançado (+30 XP):**
   * *Objetivo:* Compor um compasso com três instrumentos (`kick`, `hihat`, `snare`) repetido 3 vezes (18 passos rítmicos) utilizando `REPEAT` e no máximo 14 linhas de código.

---

## Papéis de Usuário e Rotas

A plataforma utiliza o middleware do Next.js e a função pura `resolveRedirect` para controle de acesso:

| Rota | Papel Permitido | Descrição |
| :--- | :--- | :--- |
| `/login` | Público | Autenticação por e-mail e senha ou Google OAuth. |
| `/auth/callback` | Público | Processamento do callback de autenticação do Supabase. |
| `/onboarding` | Autenticado (sem perfil) | Escolha de papel (`student` ou `teacher`) e inclusão opcional de turma. |
| `/dashboard` | Aluno & Professor | Página inicial pós-login: métricas de progresso, XP, ranking e turmas. |
| `/trilha` | Aluno & Professor | Trilha rítmica com desafios oficiais e seção exclusiva da turma. |
| `/desafio/[id]` | Aluno & Professor | Workspace com editor de código, visualizador rítmico e sintetizador. |
| `/professor/turmas` | Exclusivo do Professor | Criação de turmas com geração de código único de 6 caracteres e cópia. |
| `/professor/desafios` | Exclusivo do Professor | Listagem, status (Rascunho/Publicado), edição e exclusão de desafios. |
| `/professor/desafios/novo` | Exclusivo do Professor | Editor interativo com grade de passos, player de áudio e teste de solução. |
| `/professor/desafios/[id]` | Exclusivo do Professor | Edição de desafio existente com alerta ao alterar desafios já publicados. |

---

## Variáveis de Ambiente (`.env.local`)

Crie um arquivo `.env.local` na raiz do projeto com as credenciais do seu projeto Supabase:

```env
# URL base do projeto Supabase
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co

# Chave pública anônima (anon / public key)
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...

# (Opcional) Chave de serviço para migrações administrativas (apenas backend)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...
```

> **Configuração no Supabase:**
> 1. Execute o script contido em `supabase/schema.sql` no SQL Editor do painel do Supabase.
> 2. Em **Authentication > Providers > Email**, certifique-se de que o provedor está ativo. Caso deseje login sem confirmação obrigatória por e-mail, desative "Confirm email".
> 3. Em **Authentication > URL Configuration**, adicione a URL da Vercel e `http://localhost:3000` em *Site URL* e *Redirect URLs*.

---

## Scripts Disponíveis

```bash
# Instalação das dependências
npm install

# Servidor de desenvolvimento
npm run dev

# Execução de todos os testes unitários e de integração
npm test

# Execução dos testes com relatório de cobertura de código
npm run test -- --coverage

# Verificação de formatação e linting
npm run lint

# Build de produção otimizado
npm run build

# Inicialização do build local de produção
npm run start
```

---

## Testes e Cobertura

* **Suítes / Testes:** 21 suítes, 214 testes passando (0 falhas, 0 ignorados) via `npm run test:coverage`.

| Módulo | % Instruções | % Ramos | % Funções | % Linhas |
| :--- | :---: | :---: | :---: | :---: |
| `audio` (`engine.ts`) | 98,66% | 75,86% | 92,85% | 98,61% |
| `challenge` (`challenge.ts`) | 96,03% | 96,05% | 100% | 96,62% |
| `dsl` | 95,63% | 84,69% | 95,23% | 95,50% |
| `state` (`appReducer.ts`) | 93,87% | 88,67% | 100% | 93,75% |
| `components` | 57,24% | 48,47% | 58,19% | 58,63% |
| **Total (`All files`)** | **75,86%** | **61,98%** | **69,18%** | **77,22%** |

---

## Tecnologias Empregadas

* **Next.js 16 (App Router)** & **React 19**
* **TypeScript** com checagem estrita
* **Supabase** (PostgreSQL, Auth e Row Level Security)
* **Web Audio API Nativa** (osciladores senoidais e filtros passa-faixa para síntese analógica sem assets externos)
* **Jest & Testing Library** para testes automatizados com cobertura documentada
* **CSS Customizado** com tokens de design e responsividade adaptada até telas de 360px
