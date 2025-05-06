// src/components/Sidebar.jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import { IconHome, IconLeaf, IconSettings, IconUsers, IconLockAccess, IconDeviceDesktopCog } from '@tabler/icons-react'; // Добавили IconDeviceDesktopCog
import useAuthStore from '../store/authStore';

const Sidebar = () => {
  const user = useAuthStore((state) => state.user);

  const commonLinks = [
    { to: '/', label: 'Главная', icon: IconHome },
    { to: '/devices', label: 'Устройства', icon: IconDeviceDesktopCog }, // Добавлена ссылка на Устройства
  ];

  const managementLinks = [
     // { to: '/scenarios', label: 'Сценарии', icon: IconScript }, // Пример для будущего
  ];

  const adminLinks = [
     { to: '/admin/users', label: 'Пользователи', icon: IconUsers },
     { to: '/admin/keys', label: 'API Ключи', icon: IconLockAccess },
     // { to: '/admin/logs', label: 'Логи', icon: IconFileText }, // Пример для будущего
  ];

  let linksToShow = [...commonLinks];
  if (user?.role === 'management' || user?.role === 'admin') {
    linksToShow = [...linksToShow, ...managementLinks];
  }
  if (user?.role === 'admin') {
    linksToShow = [...linksToShow, ...adminLinks];
  }

  return (
    <aside className="w-64 bg-primary dark:bg-primary-dark text-green-50 flex flex-col">
      <div className="h-16 flex items-center justify-center border-b border-green-700 dark:border-green-900">
        <IconLeaf size={32} className="mr-2 text-white" />
        <span className="text-2xl font-semibold text-white">ФермерБот</span>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        {linksToShow.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'} // Для точного совпадения на главной '/'
            className={({ isActive }) =>
              `flex items-center px-4 py-2 rounded-md text-base font-medium transition-colors duration-150 ease-in-out ${
                isActive
                  ? 'bg-secondary dark:bg-secondary-dark text-white shadow-inner'
                  : 'text-green-100 hover:bg-primary-light dark:hover:bg-green-600 hover:text-white'
              }`
            }
          >
            <link.icon size={20} className="mr-3" />
            {link.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-green-700 dark:border-green-900 text-xs text-center text-green-200">
        Версия 0.1.0
      </div>
    </aside>
  );
};

export default Sidebar;