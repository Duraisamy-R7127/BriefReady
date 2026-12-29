import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  aiMode: 'gemini' | 'demo';
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    role?: 'client' | 'developer';
    company?: string;
    job_title?: string;
    phone?: string;
    skills?: string[];
    experience_level?: string;
    tech_expertise?: string[];
  }) => Promise<UserProfile>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiMode, setAiMode] = useState<'gemini' | 'demo'>('demo');

  const refreshUser = async () => {
    const token = localStorage.getItem('briefready_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get<UserProfile>('/auth/me');
      setUser(data);
    } catch {
      localStorage.removeItem('briefready_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api
      .get('/auth/config')
      .then((res) => setAiMode(res.data.ai_mode || 'demo'))
      .catch(() => {});
    refreshUser();
  }, []);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('briefready_token', data.access_token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    role?: 'client' | 'developer';
    company?: string;
    job_title?: string;
    phone?: string;
    skills?: string[];
    experience_level?: string;
    tech_expertise?: string[];
  }): Promise<UserProfile> => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('briefready_token', data.access_token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('briefready_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, aiMode, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
