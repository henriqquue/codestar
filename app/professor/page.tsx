'use client';

import { useEffect } from 'react';

export default function ProfessorDefaultPage() {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('codestar_demo_role', 'teacher');
      } catch {
        // ignora
      }
      window.location.href = '/dashboard';
    }
  }, []);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0d131f',
        color: '#f8fafc',
        fontFamily: 'sans-serif',
        gap: '12px',
      }}
    >
      <div style={{ fontSize: '2.5rem' }}>👨‍🏫</div>
      <h1 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Entrando no CodeStar como Professor...</h1>
      <p style={{ fontSize: '0.9rem', color: '#94a3b8' }}>Redirecionando para o painel de turmas e desafios...</p>
      <a href="/dashboard" style={{ color: '#c084fc', fontSize: '0.85rem', marginTop: '8px' }}>
        Clique aqui caso não redirecione em instantes
      </a>
    </div>
  );
}
