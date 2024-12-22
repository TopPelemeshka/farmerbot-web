// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';

import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import DevicesPage from './pages/DevicesPage';
import StatisticsPage from './pages/StatisticsPage';
import IrrigationPage from './pages/IrrigationPage';
import VentilationPage from './pages/VentilationPage';
import LightingPage from './pages/LightingPage';
import PhotosPage from './pages/PhotosPage';
import KeysManagementPage from './pages/KeysManagementPage';
import NotFound from './pages/NotFound';
import DocumentationPage from './pages/DocumentationPage'; // <-- новый импорт

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" />;
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/"
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
        />

        <Route
          path="/devices"
          element={
            <PrivateRoute>
              <DevicesPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/statistics"
          element={
            <PrivateRoute>
              <StatisticsPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/irrigation"
          element={
            <PrivateRoute>
              <IrrigationPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/lighting"
          element={
            <PrivateRoute>
              <LightingPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/ventilation"
          element={
            <PrivateRoute>
              <VentilationPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/photos"
          element={
            <PrivateRoute>
              <PhotosPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/keys"
          element={
            <PrivateRoute>
              <KeysManagementPage />
            </PrivateRoute>
          }
        />

        {/* Новый маршрут для документации */}
        <Route
          path="/documentation"
          element={
            <PrivateRoute>
              <DocumentationPage />
            </PrivateRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}
