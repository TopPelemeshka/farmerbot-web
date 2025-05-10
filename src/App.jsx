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

// --- НОВЫЕ ИМПОРТЫ ---
import PhotoGalleryPage from './pages/photos/PhotoGalleryPage';
import StorageManagementPage from './pages/admin/StorageManagementPage';
// --- КОНЕЦ НОВЫХ ИМПОРТОВ ---

// Страницы Системы
import ModuleListPage from './pages/system/ModuleListPage';
import InterfaceListPage from './pages/system/InterfaceListPage';
import PortScannerPage from './pages/system/PortScannerPage';
import WebcamListPage from './pages/system/WebcamListPage';
import ScheduleListPage from './pages/system/ScheduleListPage';

const AdminUsersPage = () => <div className="p-4 text-xl">Страница управления пользователями (Admin)</div>;
const AdminKeysPage = () => <div className="p-4 text-xl">Страница управления API ключами (Admin)</div>;

function App() {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const userRole = useAuthStore((state) => state.user?.role);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

  useEffect(() => {
    if (!isLoggedIn) { 
      checkAuth();
    }
  }, [checkAuth, isLoggedIn]);

  const canManageScenarios = userRole === 'admin' || userRole === 'management';
  // --- ИСПРАВЛЕНИЕ: Объявляем canManageStorage ---
  const canManageStorage = userRole === 'admin' || userRole === 'management';
  // --- КОНЕЦ ИСПРАВЛЕНИЯ ---


  return (
    <BrowserRouter>
      <Toaster position="top-right" reverseOrder={false} />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route path="/" element={<DashboardPage />} />
          
          {/* Маршруты Устройств */}
          <Route path="/devices" element={<DeviceListPage />} />
          <Route path="/devices/new" element={ (userRole === 'admin' || userRole === 'management') ? <DeviceCreatePage /> : <Navigate to="/devices" replace /> } />
          <Route path="/devices/:id" element={<DeviceDetailPage />} />
          <Route path="/devices/:id/edit" element={ (userRole === 'admin' || userRole === 'management') ? <DeviceEditPage /> : <Navigate to="/devices" replace /> } />

          {/* Маршруты Сценариев */}
          <Route path="/scenarios" element={<ScenarioListPage />} />
          <Route path="/scenarios/new" element={ canManageScenarios ? <ScenarioForm /> : <Navigate to="/scenarios" replace /> } />
          <Route path="/scenarios/:id" element={<ScenarioDetailPage />} />
          <Route path="/scenarios/:id/edit" element={ canManageScenarios ? <ScenarioForm /> : <Navigate to="/scenarios" replace /> } />

          {/* --- НОВЫЕ МАРШРУТЫ --- */}
          <Route path="/photos" element={<PhotoGalleryPage />} />
          {/* Используем объявленную canManageStorage */}
          <Route path="/storage" element={ canManageStorage ? <StorageManagementPage /> : <Navigate to="/" replace /> } />
          {/* --- КОНЕЦ НОВЫХ МАРШРУТОВ --- */}

          {/* Маршруты Системы */}
          <Route path="/system/modules" element={<ModuleListPage />} />
          <Route path="/system/interfaces" element={<InterfaceListPage />} />
          <Route path="/system/ports" element={<PortScannerPage />} />
          <Route path="/system/webcams" element={<WebcamListPage />} />
          <Route path="/system/schedules" element={<ScheduleListPage />} />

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