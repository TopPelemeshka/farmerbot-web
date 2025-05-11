// src/components/Sidebar.jsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  IconHome, IconLeaf, IconSettings, IconUsers, IconLockAccess,
  IconDeviceDesktopCog, IconAssembly, IconNetwork, IconPlugConnected,
  IconCamera, IconScript,
  IconPhoto, 
  IconDatabase, // Для Хранилища (теперь в админке)
  IconChartLine,
  IconAdjustments, 
  IconFileText, 
  IconBellRinging,
  IconBook,
} from '@tabler/icons-react'; // Убрали IconClockHour4, так как расписания удалены
import ThemeToggle from './ThemeToggle'; // <-- НОВЫЙ ИМПОРТ
import useAuthStore from '../store/authStore';

const Sidebar = () => {
  const user = useAuthStore((state) => state.user);

  const commonLinks = [
    { to: '/', label: 'Главная', icon: IconHome },
    { to: '/devices', label: 'Устройства', icon: IconDeviceDesktopCog },
    { to: '/scenarios', label: 'Сценарии', icon: IconScript },
    { to: '/photos', label: 'Фотографии', icon: IconPhoto },
    { to: '/statistics', label: 'Статистика', icon: IconChartLine },
    { to: '/docs', label: 'Документация', icon: IconBook },
  ];
  
  const systemLinks = [
    { to: '/system/modules', label: 'Модули устройств', icon: IconAssembly },
    { to: '/system/interfaces', label: 'Интерфейсы', icon: IconNetwork },
    { to: '/system/ports', label: 'Порты', icon: IconPlugConnected },
    { to: '/system/webcams', label: 'Веб-камеры', icon: IconCamera },
  ];

  // Ссылки, доступные ТОЛЬКО роли 'admin' или 'management' (но внутри секции администрирования)
  const adminAndManagementLinks = [];
  if (user?.role === 'admin' || user?.role === 'management') {
    adminAndManagementLinks.push(
      { to: '/admin/storage', label: 'Хранилище Фото', icon: IconDatabase, isAdminSection: true }
    );
  }
  // Для страницы настроек, если management имеет read-only доступ
  if (user?.role === 'admin' || user?.role === 'management') {
    adminAndManagementLinks.push(
      { to: '/admin/settings', label: 'Настройки', icon: IconSettings, isAdminSection: true }
    );
  }


  // Ссылки, доступные ТОЛЬКО роли 'admin'
  const adminOnlyLinks = [];
  if (user?.role === 'admin') {
    adminOnlyLinks.push(
      { to: '/admin/keys', label: 'API Ключи', icon: IconLockAccess, isAdminSection: true },
      { to: '/admin/users', label: 'Пользователи', icon: IconUsers, isAdminSection: true },
      { to: '/admin/logs', label: 'Журналы', icon: IconFileText, isAdminSection: true },
      { to: '/admin/notifications', label: 'Уведомления', icon: IconBellRinging, isAdminSection: true }
      // '/admin/settings' теперь в adminAndManagementLinks
    );
  }

  // Объединяем ссылки для админки, убирая дубликаты по 'to'
  const uniqueAdminLinks = [...adminAndManagementLinks, ...adminOnlyLinks];
  const finalAdminLinks = Array.from(new Map(uniqueAdminLinks.map(item => [item.to, item])).values())
                            .sort((a,b) => { // Опциональная сортировка для предсказуемого порядка
                                const order = ['/admin/storage', '/admin/settings', '/admin/keys', '/admin/users', '/admin/logs', '/admin/notifications'];
                                return order.indexOf(a.to) - order.indexOf(b.to);
                            });


  let linksToShow = [
    ...commonLinks,
    ...systemLinks.map(link => ({ ...link, isSystemLink: true })),
    ...finalAdminLinks, // Добавляем все админские ссылки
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
          // Отображаем заголовок "Администрирование" перед первой ссылкой с флагом isAdminSection
          const showAdminHeader = link.isAdminSection && (!prevLink || !prevLink.isAdminSection);
  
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

      {/* Обновленная секция для переключателя темы и версии */}
      <div className="p-3 border-t border-green-700 dark:border-green-900">
        <div className="flex justify-between items-center">
          <span className="text-xs text-green-200">
            Версия 0.3.9
          </span>
          <ThemeToggle />
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;