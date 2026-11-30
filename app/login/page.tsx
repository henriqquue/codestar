'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/src/lib/supabase/client';
import { ThemeToggle } from '@/src/components/ThemeToggle';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Acesso direto sem login manual
  const handleQuickAccess = (role: 'student' | 'teacher') => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('codestar_demo_role', role);
        document.cookie = `codestar_demo_role=${role}; Path=/; Max-Age=2592000; SameSite=Lax`;
      } catch {
        // ignora
      }
      window.location.href = '/dashboard';
    }
  };

  // Login com Google
  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setIsLoading(false);
      }
    } catch {
      setErrorMessage('Erro ao conectar com o serviço do Google.');
      setIsLoading(false);
    }
  };

  // Login / Cadastro com E-mail e Senha
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Por favor, preencha todos os campos.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setIsLoading(true);

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            setErrorMessage('E-mail ou senha incorretos.');
          } else {
            setErrorMessage(error.message);
          }
          setIsLoading(false);
          return;
        }

        router.push('/');
        router.refresh();
      } else {
        const { error, data } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          setIsLoading(false);
          return;
        }

        // Se o usuário foi criado e já logou (sem confirmação de e-mail obrigatória)
        if (data.session) {
          router.push('/onboarding');
          router.refresh();
        } else {
          setSuccessMessage(
            'Conta criada com sucesso! Verifique a caixa de entrada do seu e-mail para confirmar o cadastro antes de entrar.'
          );
          setMode('signin');
          setIsLoading(false);
        }
      }
    } catch {
      setErrorMessage('Ocorreu um erro inesperado. Tente novamente.');
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        <div className="auth-theme-bar">
          <ThemeToggle compact />
        </div>
        {/* Cabeçalho da Identidade Visual do CodeStar */}
        <div className="auth-brand-header">
          <div className="auth-logo-badge">♪</div>
          <h1 className="auth-title">CODESTAR</h1>
          <p className="auth-subtitle">Aprenda lógica de programação com música</p>
        </div>

        {/* Mensagens de Alerta */}
        {errorMessage && (
          <div className="auth-alert error" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="auth-alert success" role="status">
            <span className="alert-icon">✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        {/* Formulário E-mail e Senha */}
        <form onSubmit={handleEmailAuth} className="auth-form">
          <div className="auth-field">
            <label htmlFor="auth-email">E-mail</label>
            <input
              id="auth-email"
              type="email"
              placeholder="exemplo@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              required
              autoComplete="email"
              className="auth-input"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Senha</label>
            <div className="password-input-container">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                className="auth-input password-input"
              />
              <button
                type="button"
                className="password-visibility-btn"
                onClick={() => setShowPassword((visible) => !visible)}
                disabled={isLoading}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={showPassword}
                aria-controls="auth-password"
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A11 11 0 0 1 12 5c5 0 8.3 4.3 9.5 6.2a1.5 1.5 0 0 1 0 1.6 15 15 0 0 1-3.1 3.6" />
                    <path d="M6.2 6.2a15.5 15.5 0 0 0-3.7 5 1.5 1.5 0 0 0 0 1.6C3.7 14.7 7 19 12 19a10 10 0 0 0 3-.5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2.5 12s3.3-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.3 6.5-9.5 6.5S2.5 12 2.5 12Z" />
                    <circle cx="12" cy="12" r="2.7" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" disabled={isLoading} className="auth-submit-btn">
            {isLoading
              ? 'Aguarde...'
              : mode === 'signin'
              ? 'Entrar no CodeStar'
              : 'Criar Minha Conta'}
          </button>
        </form>

        {/* Acesso Rápido / Modo Demonstração (Sem necessidade de login/senha) */}
        <div className="auth-quick-access-section" style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <p style={{ fontSize: '0.82rem', color: '#94a3b8', textAlign: 'center', marginBottom: '12px' }}>
<strong>Acesso Rápido / Demonstração</strong> (sem precisar logar)
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => handleQuickAccess('student')}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                padding: '12px 8px',
                background: 'rgba(59, 130, 246, 0.2)',
                border: '1px solid #3b82f6',
                borderRadius: '8px',
                color: '#93c5fd',
                fontSize: '0.88rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              title="Acessar imediatamente a visão do aluno"
              data-testid="btn-demo-student"
            >
              <span>Sou Aluno</span>
              <small style={{ fontSize: '0.72rem', color: '#bfdbfe', fontWeight: 'normal' }}>Trilha e desafios</small>
            </button>

            <button
              type="button"
              onClick={() => handleQuickAccess('teacher')}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                padding: '12px 8px',
                background: 'rgba(168, 85, 247, 0.2)',
                border: '1px solid #a855f7',
                borderRadius: '8px',
                color: '#d8b4fe',
                fontSize: '0.88rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              title="Acessar imediatamente a visão do professor"
              data-testid="btn-demo-teacher"
            >
              <span>Sou Professor</span>
              <small style={{ fontSize: '0.72rem', color: '#e9d5ff', fontWeight: 'normal' }}>Turmas e desafios</small>
            </button>
          </div>
        </div>

        {/* Alternância Entrar / Criar Conta */}
        <div className="auth-switch-mode">
          {mode === 'signin' ? (
            <p>
              Não tem uma conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMessage(null);
                }}
                className="switch-btn"
              >
                Criar conta
              </button>
            </p>
          ) : (
            <p>
              Já possui uma conta?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMessage(null);
                }}
                className="switch-btn"
              >
                Entrar
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
