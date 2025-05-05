import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuthStore from '../store/authStore';

// Просто HOC для проверки логина, без проверки ролей пока
const PrivateRoute = ({ children }) => {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const location = useLocation();

  if (!isLoggedIn) {
    // Перенаправляем на /login, сохраняя текущий путь для возможного возврата
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Если children передан, рендерим его, иначе Outlet (для вложенных маршрутов)
  return children ? children : <Outlet />;
};

export default PrivateRoute;