import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCurrentUser = useCallback(async () => {
    const token = localStorage.getItem('apollo_auth_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiClient.get('/auth/me');
      setUser(res.data.data.user);
    } catch {
      localStorage.removeItem('apollo_auth_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  const login = async (email, password) => {
    const res = await apiClient.post('/auth/login', { email, password });
    const { token, user: authUser } = res.data.data;
    localStorage.setItem('apollo_auth_token', token);
    setUser(authUser);
    return authUser;
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // ignore network error during logout
    } finally {
      localStorage.removeItem('apollo_auth_token');
      setUser(null);
    }
  };

  const hasPermission = useCallback(
    (permKey) => {
      if (!user) return false;
      if (user.roleType === 'super_admin') return true;
      return Array.isArray(user.permissions) && user.permissions.includes(permKey);
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (permKeys = []) => {
      if (!user) return false;
      if (user.roleType === 'super_admin') return true;
      return permKeys.some((k) => user.permissions?.includes(k));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refreshUser: fetchCurrentUser,
        hasPermission,
        hasAnyPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
