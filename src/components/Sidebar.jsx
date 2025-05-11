// src/components/Sidebar.jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  IconHome, IconLeaf, IconSettings, IconUsers, IconLockAccess,
  IconDeviceDesktopCog, IconAssembly, IconNetwork, IconPlugConnected,
  IconCamera, IconClockHour4, IconScript,
  IconPhoto, 
  IconDatabase,
  IconChartLine,
  IconAdjustments,
  IconFileText,
  IconBellRinging,
  IconBook, // <-- НОВЫЙ ИМПОРТ для Документации
} from '@tabler/icons-react';
import useAuthStore from '../store/authStore';

const Sidebar = () => {
  const user = useAuthStore((state) => state.user);

  const commonLinks = [
    { to: '/', label: 'Главная', icon: IconHome },
    { to: '/devices', label: 'Устройства', icon: IconDeviceDesktopCog },
    { to: '/scenarios', label: 'Сценарии', icon: IconScript },
    { to: '/photos', label: 'Фотографии', icon: IconPhoto },
    { to: '/statistics', label: 'Статистика', icon: IconChartLine },
    { to: '/docs', label: 'Документация', icon: IconBook }, // <-- НОВАЯ ССЫЛКА
  ];
  
  const systemLinks = [
    { to: '/system/modules', label: 'Модули устройств', icon: IconAssembly },
    { to: '/system/interfaces', label: 'Интерфейсы', icon: IconNetwork },
    { to: '/system/ports', label: 'Порты', icon: IconPlugConnected },
    { to: '/system/webcams', label: 'Веб-камеры', icon: IconCamera },
    { to: '/system/schedules', label: 'Все Расписания', icon: IconClockHour4 },
  ];

  const managementAndAdminLinks = [];
  if (user?.role === 'management' || user?.role === 'admin') {
    managementAndAdminLinks.push({ to: '/storage', label: 'Хранилище Фото', icon: IconDatabase });
  }

  const adminOnlyLinks = [];
  if (user?.role === 'admin') {
    adminOnlyLinks.push(
      { to: '/admin/keys', label: 'API Ключи', icon: IconLockAccess, isAdmin: true },
      { to: '/admin/users', label: 'Пользователи', icon: IconUsers, isAdmin: true },
      { to: '/admin/logs', label: 'Журналы', icon: IconFileText, isAdmin: true },
      { to: '/admin/notifications', label: 'Уведомления', icon: IconBellRinging, isAdmin: true },
      { to: '/admin/settings', label: 'Настройки', icon: IconSettings, isAdmin: true }
    );
  }

  let linksToShow = [
    ...commonLinks,
    ...managementAndAdminLinks,
    ...systemLinks.map(link => ({ ...link, isSystemLink: true })),
    ...adminOnlyLinks,
  ];

  return (
    <aside className="w-64 bg-primary dark:bg-primary-dark text-green-50 flex flex-col">
      <div className="h-16 flex items-center justify-center border-b border-green-700 dark:border-green-900">
        <IconLeaf size={32} className="mr-2 text-white" />
        <span className="text-2xl font-semibold text-white">ФермерБот</span>
      </div>
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {linksToShow.map((link, index, arr) => {
          const prevLink = arr[index - 1];
          const showSystemHeader = link.isSystemLink && (!prevLink || !prevLink.isSystemLink);
          const showAdminHeader = link.isAdmin && (!prevLink || !prevLink.isAdmin);

          return (
            <React.Fragment key={link.to}>
              {showSystemHeader && (
                <div className="pt-3 mt-2 border-t border-green-600 dark:border-green-700">
                  <span className="px-4 py-1 text-xs font-semibold text-green-200 dark:text-green-300 uppercase tracking-wider">Система</span>
                </div>
              )}
              {showAdminHeader && (
                 <div className="pt-3 mt-2 border-t border-green-600 dark:border-green-700">
                   <span className="px-4 py-1 text-xs font-semibold text-green-200 dark:text-green-300 uppercase tracking-wider flex items-center">
                     <IconAdjustments size={14} className="mr-1.5"/> Администрирование
                   </span>
                 </div>
              )}
              <NavLink
                to={link.to}
                end={link.to === '/'} 
                className={({ isActive }) =>
                  `flex items-center px-4 py-2 rounded-md text-sm font-medium transition-colors duration-150 ease-in-out ${
                    isActive
                      ? 'bg-secondary dark:bg-secondary-dark text-white shadow-inner'
                      : 'text-green-100 hover:bg-primary-light dark:hover:bg-green-600 hover:text-white'
                  }`
                }
              >
                <link.icon size={18} className="mr-3 flex-shrink-0" />
                {link.label}
              </NavLink>
            </React.Fragment>
          );
        })}
      </nav>
      <div className="p-4 border-t border-green-700 dark:border-green-900 text-xs text-center text-green-200">
        Версия 0.3.6 {/* Обновим версию */}
      </div>
    </aside>
  );
};

export default Sidebar;