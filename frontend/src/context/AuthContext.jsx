import { createContext, useContext, useEffect, useState } from 'react';
import {
  api,
  getStoredGuestToken,
  getStoredToken,
  setStoredGuestToken,
  setStoredToken,
} from '../services/api';

const USER_KEY = 'faststudy_user';

const AuthContext = createContext(null);

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [guestToken, setGuestToken] = useState(() => getStoredGuestToken());

  useEffect(() => {
    if (!token) return;
    api
      .getMe()
      .then((res) => {
        if (res?.data) {
          setUser(res.data);
          localStorage.setItem(USER_KEY, JSON.stringify(res.data));
        }
      })
      .catch(() => {
        // Token expired or invalid
        setToken('');
        setUser(null);
        setStoredToken('');
        localStorage.removeItem(USER_KEY);
      });
  }, [token]);

  const saveAuth = ({ user: nextUser, accessToken }) => {
    setToken(accessToken);
    setUser(nextUser);
    setStoredToken(accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
  };

  const login = async (credentials) => {
    const res = await api.login(credentials);
    saveAuth(res.data);
    return res.data;
  };

  const register = async (payload) => {
    const res = await api.register(payload);
    saveAuth(res.data);
    return res.data;
  };

  const loginWithGoogle = async (idToken) => {
    const res = await api.loginWithGoogle(idToken);
    saveAuth(res.data);
    return res.data;
  };

  const logout = () => {
    setToken('');
    setUser(null);
    setGuestToken('');
    localStorage.clear();
    sessionStorage.clear();
  };

  const ensureGuestSession = async () => {
    if (token || guestToken) return guestToken;
    const res = await api.createGuestSession();
    const nextGuestToken = res.data.session_token;
    setGuestToken(nextGuestToken);
    setStoredGuestToken(nextGuestToken);
    return nextGuestToken;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        guestToken,
        isAuthenticated: Boolean(user && token),
        login,
        register,
        loginWithGoogle,
        logout,
        ensureGuestSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
