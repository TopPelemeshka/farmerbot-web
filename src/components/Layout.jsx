// src/components/Layout.jsx
import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = () => {
  return (
    <div className="flex h-screen bg-emerald-50 dark:bg-gray-900"> {/* Изменен фон на emerald-50 */}
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header />
        {/* Область main также будет иметь фон emerald-50 для консистентности */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-emerald-50 dark:bg-gray-900 p-6"> {/* Явно указан фон */}
          <Outlet /> {/* Здесь будут отображаться страницы */}
        </main>
      </div>
    </div>
  );
};

export default Layout;