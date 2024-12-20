// src/context/AuthContext.jsx
import React, { createContext, useState, useEffect } from 'react';
import axios from '../api/axiosInstance';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [key, setKey] = useState(localStorage.getItem('apiKey'));
  const [role, setRole] = useState(localStorage.getItem('apiRole'));
  const [error, setError] = useState(null);

  const isAuthenticated = !!key && !!role;

  const login = async (inputKey) => {
    try {
      const res = await axios.get('/api/keyinfo', {
        headers: { 'x-api-key': inputKey }
      });
      const { role: userRole } = res.data;
      localStorage.setItem('apiKey', inputKey);
      localStorage.setItem('apiRole', userRole);
      setKey(inputKey);
      setRole(userRole);
      setError(null);
      window.location.href = '/'; // Перейти на главную страницу
    } catch (err) {
      setError('Неверный ключ');
    }
  };

  const logout = () => {
    localStorage.removeItem('apiKey');
    localStorage.removeItem('apiRole');
    setKey(null);
    setRole(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ key, role, isAuthenticated, login, logout, error }}>
      {children}
    </AuthContext.Provider>
  );
};
