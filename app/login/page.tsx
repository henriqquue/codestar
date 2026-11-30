'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/src/lib/supabase/client';
import { CodeStarLogo } from '@/src/components/CodeStarLogo';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const passwordRequirements = [
    { label: 'Pelo menos 8 caracteres', met: password.length >= 8 },
    { label: 'Letras maiúsculas e minúsculas', met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'Ao menos um número', met: /\d/.test(password) },
    { label: 'Ao menos um símbolo', met: /[^A-Za-z0-9]/.test(password) },
  ];
  const passwordStrength = passwordRequirements.filter((item) => item.met).length;
  const strengthLabels = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'];
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameIsValid = fullName.trim().length >= 2;
  const passwordIsValid = password.length >= 8 && passwordStrength >= 3;
  const confirmationIsValid = confirmPassword.length > 0 && password === confirmPassword;

  const markTouched = (field: string) =>
    setTouchedFields((current) => ({ ...current, [field]: true }));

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
    setSubmitAttempted(true);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Por favor, preencha todos os campos.');
      return;
    }

    if (!emailIsValid) {
      setErrorMessage('Informe um endereço de e-mail válido.');
      return;
    }

    if (mode === 'signup') {
      if (!nameIsValid) {
        setErrorMessage('Informe seu nome para continuar.');
        return;
      }
      if (!passwordIsValid) {
        setErrorMessage('A senha precisa ter pelo menos 8 caracteres e atender a 3 dos critérios indicados.');
        return;
      }
      if (!confirmationIsValid) {
        setErrorMessage('As senhas não coincidem. Confira a confirmação.');
        return;
      }
    } else if (password.length < 6) {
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
          options: {
            data: {
              full_name: fullName.trim(),
              name: fullName.trim(),
            },
          },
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
          setPassword('');
          setConfirmPassword('');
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
        {/* Cabeçalho da Identidade Visual do CodeStar */}
        <div className="auth-brand-header">
          <CodeStarLogo className="auth-logo-badge" />
          <h1 className="auth-title">CODESTAR</h1>
          <p className="auth-subtitle">
            {mode === 'signin'
              ? 'Aprenda lógica de programação com música'
              : 'Crie seu acesso e prepare seu perfil na plataforma'}
          </p>
        </div>

        {mode === 'signup' && (
          <div className="auth-step-indicator" aria-label="Etapas do cadastro">
            <span className="auth-step-pill is-current">1. Dados da conta</span>
            <span className="auth-step-pill">2. Perfil e turma</span>
          </div>
        )}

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
        <form onSubmit={handleEmailAuth} className="auth-form" noValidate={mode === 'signup'}>
          {mode === 'signup' && (
            <div className="auth-field">
              <label htmlFor="auth-full-name">Nome completo</label>
              <input
                id="auth-full-name"
                type="text"
                placeholder="Como devemos chamar você?"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onBlur={() => markTouched('name')}
                disabled={isLoading}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                aria-invalid={(touchedFields.name || submitAttempted) && !nameIsValid}
                aria-describedby="auth-name-feedback"
                className={`auth-input ${(touchedFields.name || submitAttempted) && !nameIsValid ? 'is-invalid' : ''}`}
              />
              {(touchedFields.name || submitAttempted) && !nameIsValid ? (
                <p id="auth-name-feedback" className="auth-field-error">Digite pelo menos 2 caracteres.</p>
              ) : (
                <p id="auth-name-feedback" className="auth-field-hint">Esse nome aparecerá no seu perfil.</p>
              )}
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">E-mail</label>
            <input
              id="auth-email"
              type="email"
              placeholder="exemplo@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => markTouched('email')}
              disabled={isLoading}
              required
              autoComplete="email"
              aria-invalid={(touchedFields.email || submitAttempted) && !emailIsValid}
              aria-describedby="auth-email-feedback"
              className={`auth-input ${(touchedFields.email || submitAttempted) && !emailIsValid ? 'is-invalid' : ''}`}
            />
            {(touchedFields.email || submitAttempted) && !emailIsValid ? (
              <p id="auth-email-feedback" className="auth-field-error">
                {email.trim() ? 'Confira o formato do e-mail.' : 'Informe seu e-mail.'}
              </p>
            ) : (
              <p id="auth-email-feedback" className="auth-field-hint">Usaremos este endereço para acessar sua conta.</p>
            )}
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Senha</label>
            <div className="password-input-container">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder={mode === 'signup' ? 'Crie uma senha segura' : 'Mínimo 6 caracteres'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => markTouched('password')}
                disabled={isLoading}
                required
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                minLength={mode === 'signup' ? 8 : 6}
                aria-invalid={mode === 'signup' && (touchedFields.password || submitAttempted) && !passwordIsValid}
                aria-describedby={mode === 'signup' ? 'password-strength-feedback' : undefined}
                className={`auth-input password-input ${mode === 'signup' && (touchedFields.password || submitAttempted) && !passwordIsValid ? 'is-invalid' : ''}`}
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
            {mode === 'signup' && (
              <div id="password-strength-feedback" className="password-strength" aria-live="polite">
                <div
                  className="password-strength-bars"
                  role="meter"
                  aria-label="Força da senha"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={passwordStrength}
                >
                  {passwordRequirements.map((_, index) => (
                    <span
                      key={index}
                      className={`password-strength-bar ${index < passwordStrength ? `is-active level-${passwordStrength}` : ''}`}
                    />
                  ))}
                </div>
                <div className="password-strength-label">
                  <span>Força da senha</span>
                  <strong>{strengthLabels[passwordStrength]}</strong>
                </div>
                <ul className="password-requirements" aria-label="Critérios da senha">
                  {passwordRequirements.map((requirement) => (
                    <li key={requirement.label} className={requirement.met ? 'is-met' : ''}>
                      <span className="password-requirement-mark" aria-hidden="true">{requirement.met ? '✓' : '·'}</span>
                      {requirement.label}
                    </li>
                  ))}
                </ul>
                {(touchedFields.password || submitAttempted) && !passwordIsValid && (
                  <p className="auth-field-error">
                    {password ? 'Atenda a pelo menos 3 critérios para continuar.' : 'Informe uma senha.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {mode === 'signup' && (
            <div className="auth-field">
              <label htmlFor="auth-confirm-password">Confirmar senha</label>
              <div className="password-input-container">
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Digite a senha novamente"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => markTouched('confirmPassword')}
                  disabled={isLoading}
                  required
                  autoComplete="new-password"
                  aria-invalid={(touchedFields.confirmPassword || submitAttempted) && !confirmationIsValid}
                  aria-describedby="auth-confirm-password-feedback"
                  className={`auth-input password-input ${(touchedFields.confirmPassword || submitAttempted) && !confirmationIsValid ? 'is-invalid' : ''}`}
                />
                <button
                  type="button"
                  className="password-visibility-btn"
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={isLoading}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={showPassword}
                  aria-controls="auth-confirm-password"
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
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
              {(touchedFields.confirmPassword || submitAttempted) && !confirmationIsValid ? (
                <p id="auth-confirm-password-feedback" className="auth-field-error">
                  {confirmPassword ? 'As senhas não coincidem.' : 'Confirme sua senha.'}
                </p>
              ) : (
                <p id="auth-confirm-password-feedback" className="auth-field-hint">Use a mesma senha digitada acima.</p>
              )}
            </div>
          )}

          <button type="submit" disabled={isLoading} className="auth-submit-btn">
            {isLoading
              ? 'Aguarde...'
              : mode === 'signin'
              ? 'Entrar no CodeStar'
              : 'Criar Minha Conta'}
          </button>
        </form>

        {/* Acesso Rápido / Modo Demonstração (Sem necessidade de login/senha) */}
        <div className="auth-quick-access-section">
          <p className="auth-quick-access-title">
            <strong>Acesso rápido para demonstração</strong> (sem precisar entrar)
          </p>
          <div className="auth-demo-role-grid">
            <button
              type="button"
              onClick={() => handleQuickAccess('student')}
              className="auth-demo-role-btn is-student"
              title="Acessar imediatamente a visão do aluno"
              data-testid="btn-demo-student"
            >
              <span>Sou Aluno</span>
              <small>Trilha e desafios</small>
            </button>

            <button
              type="button"
              onClick={() => handleQuickAccess('teacher')}
              className="auth-demo-role-btn is-teacher"
              title="Acessar imediatamente a visão do professor"
              data-testid="btn-demo-teacher"
            >
              <span>Sou Professor</span>
              <small>Turmas e desafios</small>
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
                  setSuccessMessage(null);
                  setSubmitAttempted(false);
                  setTouchedFields({});
                  setShowPassword(false);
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
                  setSubmitAttempted(false);
                  setTouchedFields({});
                  setConfirmPassword('');
                  setShowPassword(false);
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
