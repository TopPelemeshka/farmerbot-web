// src/components/Header.jsx
import React from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';

export default function Header() {
  const { role, logout } = useAuth();
  const navigate = useNavigate();

  const getRoleIcon = (r) => {
    if (!r) return '❌';
    switch (r) {
      case 'admin':
        return '👑';
      case 'management':
        return '🛠️';
      case 'read_only':
        return '👀';
      default:
        return '❓';
    }
  };

  // Клик по лого или названию ведёт на главную
  const goHome = () => {
    navigate('/');
  };

  return (
    <header className="bg-green-700 text-white px-4 py-3 flex justify-between items-center shadow-md">
      <div
        className="flex items-center cursor-pointer hover:opacity-90 transition-opacity"
        onClick={goHome}
      >
        {/* Логотип (загружаем в папку /public/logo.png, либо любую другую) */}
        <img src="/logo.png" alt="Лого" className="w-10 h-10 mr-3" />
        <h1 className="text-lg font-bold tracking-wide">ФермерБот</h1>
      </div>
      <div className="flex items-center">
        <span className="mr-4 text-2xl">{getRoleIcon(role)}</span>
        <button
          onClick={logout}
          className="px-4 py-2 text-base border border-white rounded hover:bg-green-600 transition-colors"
        >
          Выход
        </button>
      </div>
    </header>
  );
}
