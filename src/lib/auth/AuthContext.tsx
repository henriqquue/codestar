'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { User } from '@supabase/supabase-js';
import { createClient } from '@/src/lib/supabase/client';
import { UserProfile, UserRole } from '@/src/lib/auth/redirect';

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  loginAsDemo: (role: UserRole) => void;
  isDemo: boolean;
}

export function createDemoUser(role: UserRole): { user: User; profile: UserProfile } {
  const isTeacher = role === 'teacher';
  // UUIDs válidos para não quebrar validações de tipo UUID no Postgres
  const id = isTeacher
    ? '00000000-0000-0000-0000-000000000002'
    : '00000000-0000-0000-0000-000000000001';
  const name = isTeacher ? 'Prof. Demo (CodeStar)' : 'Aluno Demo (CodeStar)';
  const email = isTeacher ? 'professor.demo@codestar.dev' : 'aluno.demo@codestar.dev';

  const user = {
    id,
    email,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: { name },
    created_at: new Date().toISOString(),
  } as unknown as User;

  const profile: UserProfile = {
    id,
    name,
    avatar_url: null,
    role,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return { user, profile };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(() => {
    if (typeof window !== 'undefined') {
      const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
      if (demoRole === 'student' || demoRole === 'teacher') {
        return createDemoUser(demoRole).user;
      }
    }
    return null;
  });

  const [profile, setProfile] = useState<UserProfile | null>(() => {
    if (typeof window !== 'undefined') {
      const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
      if (demoRole === 'student' || demoRole === 'teacher') {
        return createDemoUser(demoRole).profile;
      }
    }
    return null;
  });

  const [isDemo, setIsDemo] = useState(() => {
    if (typeof window !== 'undefined') {
      const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
      return demoRole === 'student' || demoRole === 'teacher';
    }
    return false;
  });

  const [loading, setLoading] = useState(() => {
    if (typeof window !== 'undefined') {
      const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
      if (demoRole === 'student' || demoRole === 'teacher') {
        return false;
      }
    }
    return true;
  });

  const fetchProfile = useCallback(
    async (userId: string) => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        if (error) {
          console.warn('Erro ao carregar perfil:', error.message);
          return null;
        }

        if (data) {
          return {
            id: data.id,
            name: data.name,
            avatar_url: data.avatar_url,
            role: data.role as UserRole,
            created_at: data.created_at,
            updated_at: data.updated_at,
          } as UserProfile;
        }
        return null;
      } catch {
        return null;
      }
    },
    [supabase]
  );

  const loginAsDemo = useCallback((role: UserRole) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('codestar_demo_role', role);
      document.cookie = `codestar_demo_role=${role}; Path=/; Max-Age=2592000; SameSite=Lax`;
    }
    const { user: dUser, profile: dProfile } = createDemoUser(role);
    setUser(dUser);
    setProfile(dProfile);
    setIsDemo(true);
    setLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    if (isDemo && profile) {
      return;
    }
    const p = await fetchProfile(user.id);
    setProfile(p);
  }, [user, isDemo, profile, fetchProfile]);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      // Prioridade 1: se o usuário escolheu o modo demonstração/acesso rápido
      if (typeof window !== 'undefined') {
        const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
        if (demoRole === 'student' || demoRole === 'teacher') {
          const { user: dUser, profile: dProfile } = createDemoUser(demoRole);
          if (mounted) {
            setUser(dUser);
            setProfile(dProfile);
            setIsDemo(true);
            setLoading(false);
          }
          return;
        }
      }

      try {
        const timeoutPromise = new Promise<{ data: { user: null }; error: Error }>((resolve) =>
          setTimeout(() => resolve({ data: { user: null }, error: new Error('Auth timeout') }), 3000)
        );

        const {
          data: { user: currentUser },
        } = await Promise.race([supabase.auth.getUser(), timeoutPromise]);

        if (mounted) {
          if (currentUser) {
            setUser(currentUser);
            setIsDemo(false);
            const p = await fetchProfile(currentUser.id);
            if (mounted) setProfile(p);
          } else {
            setUser(null);
            setProfile(null);
            setIsDemo(false);
          }
          setLoading(false);
        }
      } catch {
        if (mounted) {
          setUser(null);
          setProfile(null);
          setIsDemo(false);
          setLoading(false);
        }
      }
    }

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      // Se estiver em modo demo explícito, não sobrepõe
      if (typeof window !== 'undefined') {
        const demoRole = localStorage.getItem('codestar_demo_role') as UserRole | null;
        if (demoRole === 'student' || demoRole === 'teacher') {
          return;
        }
      }

      const authUser = session?.user ?? null;
      if (authUser) {
        setUser(authUser);
        setIsDemo(false);
        const p = await fetchProfile(authUser.id);
        setProfile(p);
      } else {
        setUser(null);
        setProfile(null);
        setIsDemo(false);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase, fetchProfile]);

  const signOut = useCallback(async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('codestar_demo_role');
      document.cookie = 'codestar_demo_role=; Path=/; Max-Age=0; SameSite=Lax';
    }
    try {
      await supabase.auth.signOut();
    } catch {
      // ignora se falhar
    }
    setUser(null);
    setProfile(null);
    setIsDemo(false);
    window.location.href = '/login';
  }, [supabase]);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      signOut,
      refreshProfile,
      loginAsDemo,
      isDemo,
    }),
    [user, profile, loading, signOut, refreshProfile, loginAsDemo, isDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return ctx;
}
