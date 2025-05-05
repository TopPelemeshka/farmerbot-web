import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PrivateRoute from './components/PrivateRoute';
import useAuthStore from './store/authStore';

// Заглушки для страниц админки (пока не созданы)
const AdminUsersPage = () => <div className="p-4 text-xl">Страница управления пользователями (Admin)</div>;
const AdminKeysPage = () => <div className="p-4 text-xl">Страница управления API ключами (Admin)</div>;

function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userRole = useAuthStore((state) => state.user?.role);

  useEffect(() => {
    checkAuth(); // Проверяем состояние аутентификации при запуске
  }, [checkAuth]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" reverseOrder={false} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Защищенные маршруты с использованием Layout */}
        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route path="/" element={<DashboardPage />} />

          {/* Маршруты только для Админа */}
          {userRole === 'admin' && (
            <>
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/keys" element={<AdminKeysPage />} />
            </>
          )}

          {/* Маршруты для Менеджмента и Админа (пример) */}
          {/* {(userRole === 'management' || userRole === 'admin') && (
            <Route path="/devices" element={<DevicesPage />} /> // Пример будущей страницы
          )} */}

          {/* Обработка ненайденных защищенных маршрутов */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

        {/* Если нужно общее перенаправление для неаутентифицированных */}
        {/* <Route path="*" element={<Navigate to="/login" replace />} /> */}

      </Routes>
    </BrowserRouter>
  );
}

export default App;