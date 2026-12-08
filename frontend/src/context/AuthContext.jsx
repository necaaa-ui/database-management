import React, { createContext, useContext, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const getRoleDashboard = (role) => {
  switch (role) {
    case 'STUDENT_COORDINATOR':
      return '/student';
    case 'STAFF_COORDINATOR':
      return '/staff';
    case 'CHAMBER_BACK_OFFICER':
    case 'BACK_OFFICER':
      return '/back-office';
    case 'HEAD_OFFICER':
      return '/head-officer';
    case 'ADMIN':
      return '/admin';
    default:
      return '/login';
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return (savedUser && savedUser !== 'undefined') ? JSON.parse(savedUser) : null;
    } catch (e) {
      console.warn('Invalid user stored in localStorage, resetting state');
      localStorage.removeItem('user');
      return null;
    }
  });
  const [token, setToken] = useState(() => {
    const savedToken = localStorage.getItem('token');
    return (savedToken && savedToken !== 'undefined') ? savedToken : null;
  });
  const [loading, setLoading] = useState(false);

  const persistSession = (jwtToken, userData) => {
    localStorage.setItem('token', jwtToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(jwtToken);
    setUser(userData);
  };

  const loginUser = async (email, password) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token: jwtToken, user: userData } = response.data;
      persistSession(jwtToken, userData);
      setLoading(false);
      return { success: true, user: userData, targetPath: getRoleDashboard(userData.role) };
    } catch (error) {
      setLoading(false);
      const message = error.response?.data?.message || 'Login failed. Please check your credentials.';
      return { success: false, message };
    }
  };

  const loginWithGoogle = async (googleToken) => {
    setLoading(true);
    try {
      const response = await api.post('/auth/google', { token: googleToken });
      const { token: jwtToken, user: userData } = response.data;
      persistSession(jwtToken, userData);
      setLoading(false);
      return { success: true, user: userData, targetPath: getRoleDashboard(userData.role) };
    } catch (error) {
      setLoading(false);
      const message = error.response?.data?.message || 'Google authentication failed.';
      return { success: false, message };
    }
  };

  const loginWithSSOToken = async (ssoJwtToken) => {
    setLoading(true);
    try {
      const response = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${ssoJwtToken}` }
      });
      const userData = response.data?.user;
      if (!userData) {
        throw new Error('Unable to load user profile from SSO token.');
      }
      persistSession(ssoJwtToken, userData);
      setLoading(false);
      return { success: true, user: userData, targetPath: getRoleDashboard(userData.role) };
    } catch (error) {
      setLoading(false);
      const message = error.response?.data?.message || error.message || 'Vaave SSO authentication failed.';
      return { success: false, message };
    }
  };

  const logoutUser = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login: loginUser,
        loginWithGoogle,
        loginWithSSOToken,
        logout: logoutUser,
        isAuthenticated: !!token && !!user
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
