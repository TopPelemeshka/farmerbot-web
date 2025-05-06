// src/App.jsx
import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PrivateRoute from './components/PrivateRoute';
import useAuthStore from './store/authStore';

// Страницы Устройств
import DeviceListPage from './pages/devices/DeviceListPage';
import DeviceDetailPage from './pages/devices/DeviceDetailPage';
import DeviceCreatePage from './pages/devices/DeviceCreatePage';
import DeviceEditPage from './pages/devices/DeviceEditPage';


// Заглушки для страниц админки (пока не созданы)
const AdminUsersPage = () => <div className="p-4 text-xl">Страница управления пользователями (Admin)</div>;
const AdminKeysPage = () => <div className="p-4 text-xl">Страница управления API ключами (Admin)</div>;

function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userRole = useAuthStore((state) => state.user?.role);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);


  useEffect(() => {
    if (!isLoggedIn) { // Проверяем только если еще не залогинены, чтобы избежать лишних вызовов
      checkAuth();
    }
  }, [checkAuth, isLoggedIn]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" reverseOrder={false} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route path="/" element={<DashboardPage />} />
          
          {/* Маршруты Устройств (доступны всем залогиненным) */}
          <Route path="/devices" element={<DeviceListPage />} />
          <Route path="/devices/new" element={
            (userRole === 'admin' || userRole === 'management') 
            ? <DeviceCreatePage /> 
            : <Navigate to="/devices" replace />
          } />
          <Route path="/devices/:id" element={<DeviceDetailPage />} />
          <Route path="/devices/:id/edit" element={
             (userRole === 'admin' || userRole === 'management') 
             ? <DeviceEditPage /> 
             : <Navigate to="/devices" replace />
          } />


          {/* Маршруты только для Админа */}
          {userRole === 'admin' && (
            <>
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/keys" element={<AdminKeysPage />} />
            </>
          )}
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;