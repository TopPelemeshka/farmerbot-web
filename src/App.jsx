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

// Страницы Сценариев
import ScenarioListPage from './pages/scenarios/ScenarioListPage';
import ScenarioDetailPage from './pages/scenarios/ScenarioDetailPage';
import ScenarioForm from './pages/scenarios/ScenarioForm';

import PhotoGalleryPage from './pages/photos/PhotoGalleryPage';
import StatisticsPage from './pages/StatisticsPage'; 
import DocumentationPage from './pages/DocumentationPage'; // <-- НОВЫЙ ИМПОРТ

// Страницы Системы
import ModuleListPage from './pages/system/ModuleListPage';
import InterfaceListPage from './pages/system/InterfaceListPage';
import PortScannerPage from './pages/system/PortScannerPage';
import WebcamListPage from './pages/system/WebcamListPage';

import StorageManagementPage from './pages/admin/StorageManagementPage';
import ApiKeyManagementPage from './pages/admin/ApiKeyManagementPage';
import UserManagementPage from './pages/admin/UserManagementPage';
import LogViewerPage from './pages/admin/LogViewerPage';
import NotificationListPage from './pages/admin/NotificationListPage';
import SettingsPage from './pages/admin/SettingsPage';

function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userRole = useAuthStore((state) => state.user?.role);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

  useEffect(() => {
    if (!isLoggedIn) { 
      checkAuth();
    }
  }, [checkAuth, isLoggedIn]);
  const storedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  // Если тема сохранена, используем ее. Иначе, можно использовать системные предпочтения или дефолт.
  // В ThemeToggle мы используем дефолт 'light', если нет сохраненной. Сделаем так же.
  const currentTheme = storedTheme || 'light'; // Убрал prefersDark для консистентности с ThemeToggle, можно вернуть если нужно

  if (currentTheme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }

  const canManageDevicesAndScenarios = userRole === 'admin' || userRole === 'management';
  const canViewAdminSections = userRole === 'admin' || userRole === 'management'; // Для просмотра /admin/storage и /admin/settings
  const isAdmin = userRole === 'admin';

  return (
    <BrowserRouter>
      <Toaster position="top-right" reverseOrder={false} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route path="/" element={<DashboardPage />} />
          
          <Route path="/devices" element={<DeviceListPage />} />
          <Route path="/devices/new" element={ canManageDevicesAndScenarios ? <DeviceCreatePage /> : <Navigate to="/devices" replace /> } />
          <Route path="/devices/:id" element={<DeviceDetailPage />} />
          <Route path="/devices/:id/edit" element={ canManageDevicesAndScenarios ? <DeviceEditPage /> : <Navigate to="/devices" replace /> } />

          <Route path="/scenarios" element={<ScenarioListPage />} />
          <Route path="/scenarios/new" element={ canManageDevicesAndScenarios ? <ScenarioForm /> : <Navigate to="/scenarios" replace /> } />
          <Route path="/scenarios/:id" element={<ScenarioDetailPage />} />
          <Route path="/scenarios/:id/edit" element={ canManageDevicesAndScenarios ? <ScenarioForm /> : <Navigate to="/scenarios" replace /> } />
          
          <Route path="/photos" element={<PhotoGalleryPage />} />
          <Route path="/statistics" element={<StatisticsPage />} /> 
          <Route path="/docs" element={<DocumentationPage />} /> 
          
          {/* Маршруты Системы (доступны всем авторизованным) */}
          <Route path="/system/modules" element={<ModuleListPage />} />
          <Route path="/system/interfaces" element={<InterfaceListPage />} />
          <Route path="/system/ports" element={<PortScannerPage />} />
          <Route path="/system/webcams" element={<WebcamListPage />} />
          
          {/* Раздел Администрирования */}
          <Route path="/admin">
            {/* Доступно admin и management */}
            <Route path="storage" element={canViewAdminSections ? <StorageManagementPage /> : <Navigate to="/" replace />} />
            <Route path="settings" element={canViewAdminSections ? <SettingsPage /> : <Navigate to="/" replace />} />
            
            {/* Только для admin */}
            <Route path="keys" element={isAdmin ? <ApiKeyManagementPage /> : <Navigate to="/" replace />} />
            <Route path="users" element={isAdmin ? <UserManagementPage /> : <Navigate to="/" replace />} />
            <Route path="logs" element={isAdmin ? <LogViewerPage /> : <Navigate to="/" replace />} />
            <Route path="notifications" element={isAdmin ? <NotificationListPage /> : <Navigate to="/" replace />} />
            
            <Route index element={canViewAdminSections ? <Navigate to="/admin/storage" replace /> : <Navigate to="/" replace />} /> 
          </Route>
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;