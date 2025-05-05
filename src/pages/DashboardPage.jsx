import React from 'react';
import useAuthStore from '../store/authStore';

const DashboardPage = () => {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="p-6">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-4">
        Панель управления ФермерБот
      </h1>
      {user && (
        <p className="text-lg text-gray-700 dark:text-gray-300 mb-6">
          Добро пожаловать, <span className="font-medium text-primary">{user.username}</span>!
          Ваша роль: <span className="font-medium capitalize">{user.role}</span>.
        </p>
      )}

      <div className="bg-gradient-to-r from-primary-light to-secondary dark:from-primary-dark dark:to-secondary-dark p-6 rounded-lg shadow-md">
        <h2 className="text-2xl font-semibold text-white mb-3">
          Статус системы
        </h2>
        <p className="text-green-50">
          Здесь будет отображаться основная информация о состоянии вашей фермы или теплицы.
          Например, текущая температура, влажность, состояние устройств и т.д.
        </p>
        {/* Placeholder for future widgets */}
         <div className="mt-4 p-4 bg-white dark:bg-gray-700 rounded shadow">
            <p className="text-gray-800 dark:text-gray-200">Место для виджета...</p>
         </div>
      </div>

    </div>
  );
};

export default DashboardPage;