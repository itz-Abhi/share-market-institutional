import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [impersonatedBy, setImpersonatedBy] = useState(null);
  const [blockedAccount, setBlockedAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCurrentUser = async () => {
    try {
      const res = await api.get('/auth/session');
      if (res.success && res.data?.authenticated && res.data?.user) {
        setUser(res.data.user);
        setImpersonatedBy(res.data.impersonatedBy || null);
        setBlockedAccount(null);
      } else if (res.success && res.data?.blocked) {
        setUser(null);
        setImpersonatedBy(null);
        setBlockedAccount(res.data.blockedUser || { status: 'BLOCKED' });
      } else {
        setUser(null);
        setImpersonatedBy(null);
        setBlockedAccount(null);
        localStorage.removeItem('finvexa_token');
      }
    } catch (err) {
      setUser(null);
      setImpersonatedBy(null);
      setBlockedAccount(null);
      localStorage.removeItem('finvexa_token');
    } finally {
      setLoading(false);
    }
  };

  // Check current session on mount without triggering 401 console errors for guests
  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const updateSessionToken = (token) => {
    if (token) {
      localStorage.setItem('finvexa_token', token);
    }
  };

  const applySessionResponse = (res, fallbackMsg) => {
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      setImpersonatedBy(res.data.impersonatedBy || null);
      setBlockedAccount(null);
      updateSessionToken(res.data.token);
      return res.data.user;
    }
    throw new Error(res.message || fallbackMsg);
  };

  const impersonateClient = async (clientId) => {
    const res = await api.post(`/admin/users/${clientId}/impersonate`);
    return applySessionResponse(res, 'Could not log in to client panel');
  };

  const exitImpersonation = async () => {
    const res = await api.post('/auth/exit-impersonation');
    return applySessionResponse(res, 'Could not return to admin panel');
  };

  const login = async (email, password, security_pin) => {
    const res = await api.post('/auth/login', { email, password, security_pin });
    return applySessionResponse(res, 'Login failed');
  };

  const adminLogin = async (email, password, security_pin) => {
    const res = await api.post('/auth/admin-login', { email, password, security_pin });
    return applySessionResponse(res, 'Admin authentication failed');
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res?.data?.pending_approval || !res?.data?.token) {
      return res;
    }
    return applySessionResponse(res, 'Registration failed');
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // ignore network errors on logout
    } finally {
      if (user?.id) {
        try {
          sessionStorage.removeItem(`finvexa_awareness_seen_${user.id}`);
        } catch {
          // ignore
        }
      }
      setUser(null);
      setImpersonatedBy(null);
      setBlockedAccount(null);
      localStorage.removeItem('finvexa_token');
    }
  };

  const updateProfile = async (profileData) => {
    const res = await api.put('/users/profile', profileData);
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      return res.data.user;
    }
    throw new Error(res.message || 'Update failed');
  };

  const uploadAvatar = async (imageData) => {
    const res = await api.post('/users/profile/avatar', { image_data: imageData });
    if (res.success && res.data?.user) {
      setUser(res.data.user);
      return res.data.user;
    }
    throw new Error(res.message || 'Profile photo upload failed');
  };

  const isSuperAdmin = user?.roles?.includes('ADMIN') || false;
  const isBroker = (user?.roles?.includes('BROKER') && !isSuperAdmin) || false;
  const isAdmin = isSuperAdmin || isBroker;

  return (
    <AuthContext.Provider
      value={{
        user,
        impersonatedBy,
        blockedAccount,
        loading,
        login,
        adminLogin,
        impersonateClient,
        exitImpersonation,
        register,
        logout,
        updateProfile,
        uploadAvatar,
        updateSessionToken,
        refreshSession: fetchCurrentUser,
        isAdmin,
        isSuperAdmin,
        isBroker
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
