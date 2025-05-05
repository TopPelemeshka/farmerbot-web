import React from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { IconLogout, IconUserCircle } from '@tabler/icons-react';

const Header = () => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="h-16 bg-white dark:bg-gray-800 shadow-md flex items-center justify-end px-6">
      <div className="flex items-center">
        <IconUserCircle size={24} className="mr-2 text-gray-600 dark:text-gray-300" />
        <span className="text-gray-700 dark:text-gray-200 mr-4">
          {user?.username || 'Пользователь'} ({user?.role || 'Роль'})
        </span>
        <button
          onClick={handleLogout}
          className="flex items-center px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded-md text-sm transition-colors"
          title="Выйти"
        >
          <IconLogout size={18} className="mr-1" />
          Выход
        </button>
      </div>
    </header>
  );
};

export default Header;