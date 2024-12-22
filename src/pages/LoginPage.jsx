// src/pages/LoginPage.jsx
import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import Notification from '../components/Notification';

export default function LoginPage() {
  const [key, setKey] = useState('');
  const { login, error } = useAuth();
  const [notification, setNotification] = useState({ message: '', type: '' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(key);
    if (error) {
      setNotification({ message: 'Неверный ключ.', type: 'error' });
    }
  };

  const closeNotification = () => {
    setNotification({ message: '', type: '' });
  };

  return (
    <div className="min-h-screen bg-gradient-to-r from-green-300 to-green-500 flex items-center justify-center">
      <div className="bg-white w-full max-w-md mx-2 p-8 rounded-xl shadow-lg relative">
        {/* Фон за логотипом */}
        <div className="absolute -top-16 left-1/2 transform -translate-x-1/2">
          <div className="bg-green-600 p-4 rounded-full shadow-lg">
            <img src="/logo.png" alt="Лого" className="w-20 h-20" />
          </div>
        </div>
        <h1 className="text-2xl font-semibold text-center mt-10 mb-6">Вход в ФермерБот</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            placeholder="Введите API-ключ"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            className="text-base px-4 py-2 w-full border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-green-400"
            required
          />
          <button
            type="submit"
            className="text-base px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
          >
            Войти
          </button>
        </form>
      </div>
      {notification.message && (
        <Notification message={notification.message} type={notification.type} onClose={closeNotification} />
      )}
    </div>
  );
}
