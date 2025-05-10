// src/components/Sidebar.jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  IconHome, IconLeaf, IconSettings, IconUsers, IconLockAccess,
  IconDeviceDesktopCog, IconAssembly, IconNetwork, IconPlugConnected,
  IconCamera, IconClockHour4, IconScript,
  IconPhoto, // Для Фотографий
  IconDatabase, // Для Хранилища
} from '@tabler/icons-react';
import useAuthStore from '../store/authStore';

const Sidebar = () => {
  const user = useAuthStore((state) => state.user);

  const commonLinks = [
    { to: '/', label: 'Главная', icon: IconHome },
    { to: '/devices', label: 'Устройства', icon: IconDeviceDesktopCog },
    { to: '/scenarios', label: 'Сценарии', icon: IconScript },
    { to: '/photos', label: 'Фотографии', icon: IconPhoto }, // <-- НОВОЕ
  ];
  
  const systemLinks = [
    { to: '/system/modules', label: 'Модули устройств', icon: IconAssembly },
    { to: '/system/interfaces', label: 'Интерфейсы', icon: IconNetwork },
    { to: '/system/ports', label: 'Порты', icon: IconPlugConnected },
    { to: '/system/webcams', label: 'Веб-камеры', icon: IconCamera },
    { to: '/system/schedules', label: 'Все Расписания', icon: IconClockHour4 },
  ];

  const managementLinks = []; // Теперь пустое, т.к. Хранилище - отдельная логика

  const adminLinks = [
     { to: '/admin/users', label: 'Пользователи', icon: IconUsers },
     { to: '/admin/keys', label: 'API Ключи', icon: IconLockAccess },
  ];

  let linksToShow = [...commonLinks];
  
  if (user?.role === 'management' || user?.role === 'admin') {
    linksToShow.push({ to: '/storage', label: 'Хранилище', icon: IconDatabase }); // <-- НОВОЕ для management и admin
  }

  // Все роли имеют доступ к systemLinks
  linksToShow = [...linksToShow, ...systemLinks.map(link => ({ ...link, isSystemLink: true }))];

  if (user?.role === 'management' || user?.role === 'admin') {
    linksToShow = [...linksToShow, ...managementLinks]; // managementLinks сейчас пустое
  }
  if (user?.role === 'admin') {
    linksToShow = [...linksToShow, ...adminLinks];
  }

  // Сортировка для логичного порядка, если нужно
  // Например, можно определить порядок групп и элементов в них

  return (
    <aside className="w-64 bg-primary dark:bg-primary-dark text-green-50 flex flex-col">
      <div className="h-16 flex items-center justify-center border-b border-green-700 dark:border-green-900">
        <IconLeaf size={32} className="mr-2 text-white" />
        <span className="text-2xl font-semibold text-white">ФермерБот</span>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {linksToShow.map((link, index) => (
          <React.Fragment key={link.to}>
            {link.isSystemLink && linksToShow[index-1] && !linksToShow[index-1].isSystemLink && !commonLinks.includes(linksToShow[index-1]) && link.to !== '/storage' && (
              <div className="pt-2 mt-2 border-t border-green-600 dark:border-green-700">
                <span className="px-4 py-1 text-xs font-semibold text-green-200 dark:text-green-300 uppercase">Система</span>
              </div>
            )}
             {/* Разделитель перед админскими ссылками, если они есть и предыдущая не админская */}
            {adminLinks.find(al => al.to === link.to) && linksToShow[index-1] && !adminLinks.find(al => al.to === linksToShow[index-1].to) && (
                 <div className="pt-2 mt-2 border-t border-green-600 dark:border-green-700">
                   <span className="px-4 py-1 text-xs font-semibold text-green-200 dark:text-green-300 uppercase">Администрирование</span>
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
        ))}
      </nav>
      <div className="p-4 border-t border-green-700 dark:border-green-900 text-xs text-center text-green-200">
        Версия 0.3.1 {/* Обновим версию */}
      </div>
    </aside>
  );
};

export default Sidebar;