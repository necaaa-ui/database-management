import React, { createContext, useContext, useState, useEffect } from 'react';
import api, { VAAVE_LOGIN_URL, redirectToPortalLogin } from '../services/api';

const AuthContext = createContext();

export const VALID_ROLES = [
  'STUDENT_COORDINATOR',
  'STAFF_COORDINATOR',
  'CHAMBER_BACK_OFFICER',
  'BACK_OFFICER',
  'HEAD_OFFICER',
  'ADMIN'
];

export const getRoleDashboard = (role) => {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'HEAD_OFFICER':
      return '/head-office';
    case 'STAFF_COORDINATOR':
      return '/staff';
    case 'CHAMBER_BACK_OFFICER':
    case 'BACK_OFFICER':
      return '/back-office';
    case 'STUDENT_COORDINATOR':
      return '/student';
    default:
      return '/';
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    // Ensure no legacy ?token=, ?sso_token=, or ?email= query parameters linger in browser URL
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      let modified = false;
      for (const key of ['token', 'sso_token', 'sso_error', 'email']) {
        if (params.has(key)) {
          params.delete(key);
          modified = true;
        }
      }
      if (modified) {
        const cleanQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', cleanUrl);
      }
    }

    // Clear any legacy client-side token storage
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    api
      .get('/auth/me')
      .then((response) => {
        if (!active) return;
        const userData = response.data?.user;
        if (userData) {
          setUser(userData);
        } else {
          setUser(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const logoutUser = async () => {
    try {
      await api.post('/auth/logout');
    } catch (_) {
      // Proceed with portal redirect even if logout request fails
    } finally {
      setUser(null);
      redirectToPortalLogin();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        logout: logoutUser,
        loginUrl: VAAVE_LOGIN_URL,
        isAuthenticated: !!user
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
