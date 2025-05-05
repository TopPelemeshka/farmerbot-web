import axios from 'axios';
import useAuthStore from '../store/authStore'; // Импортируем hook Zustand

// ВАЖНО: Хранение API-ключей в переменных окружения фронтенда НЕБЕЗОПАСНО для продакшен-окружения!
// В реальном приложении ключи должны управляться бэкендом (например, через BFF - Backend For Frontend)
// и не должны быть доступны в коде браузера.
// Этот подход используется здесь исключительно для упрощения и демонстрации.
console.warn(
  'ВНИМАНИЕ: API-ключи хранятся в переменных окружения фронтенда. Это НЕБЕЗОПАСНО для продакшена!'
);

const VITE_API_BASE_URL_FROM_ENV = import.meta.env.VITE_API_BASE_URL; // Получаем значение
console.log('>>> [api.js] VITE_API_BASE_URL from import.meta.env:', VITE_API_BASE_URL_FROM_ENV); 

const VITE_API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';
const VITE_API_KEY_ADMIN = import.meta.env.VITE_API_KEY_ADMIN;
const VITE_API_KEY_MANAGEMENT = import.meta.env.VITE_API_KEY_MANAGEMENT;
const VITE_API_KEY_READ_ONLY = import.meta.env.VITE_API_KEY_READ_ONLY;

const api = axios.create({
    baseURL: VITE_API_BASE_URL,
});

// --- Request Interceptor ---
api.interceptors.request.use(
  (config) => {
    // Не добавляем заголовки для эндпоинта входа
    if (config.url?.endsWith('/auth/login')) {
      return config;
    }

    const { token, user } = useAuthStore.getState(); // Получаем актуальное состояние

    // 1. Добавляем JWT токен пользователя (если есть)
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    // 2. Добавляем FarmerBot API-ключ на основе роли пользователя
    let apiKey = VITE_API_KEY_READ_ONLY; // Ключ по умолчанию (или можно не ставить)
    if (user?.role) {
      switch (user.role) {
        case 'admin':
          apiKey = VITE_API_KEY_ADMIN;
          break;
        case 'management':
          apiKey = VITE_API_KEY_MANAGEMENT;
          break;
        case 'read_only':
          apiKey = VITE_API_KEY_READ_ONLY;
          break;
        default:
          console.warn(`Неизвестная роль пользователя: ${user.role}. Используется ключ read_only.`);
          apiKey = VITE_API_KEY_READ_ONLY;
      }
    } else if (!token) {
         // Если нет ни токена, ни пользователя (например, до логина пытаемся что-то запросить)
         // Можно установить ключ по умолчанию или оставить как есть (запрос упадет на API)
         console.warn('Нет информации о пользователе. Используется ключ read_only.');
         apiKey = VITE_API_KEY_READ_ONLY;
    }


    if (apiKey) {
        // Проверяем, что ключ не пустой и не является плейсхолдером
        if (!apiKey || apiKey.startsWith('ЗАМЕНИ_МЕНЯ')) {
             console.error(`ОШИБКА: Не установлен или не заменен API ключ для роли '${user?.role || 'default'}' в .env файле!`);
             // Можно прервать запрос или показать уведомление пользователю
             // throw new axios.Cancel('API ключ не настроен.');
        } else {
             config.headers['x-api-key'] = apiKey;
        }
    } else {
         console.error('ОШИБКА: Не удалось определить API ключ для добавления в заголовок x-api-key.');
    }


    // console.log('Request Headers:', config.headers); // Для отладки
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// --- Response Interceptor ---
api.interceptors.response.use(
  (response) => response, // Просто возвращаем успешный ответ
  (error) => {
    // Автоматический выход при ошибке 401 (Unauthorized),
    // если это не ошибка от самого эндпоинта входа /auth/login
    if (error.response?.status === 401 && !error.config.url?.endsWith('/auth/login')) {
      // Проверяем, что мы еще залогинены, чтобы избежать бесконечного цикла logout
      if (useAuthStore.getState().isLoggedIn) {
         console.warn('Получен ответ 401 от API, выполняем выход...');
         useAuthStore.getState().logout();
         // Принудительно перезагружаем страницу или перенаправляем на /login
         window.location.href = '/login';
      }
    }
    // Возвращаем ошибку дальше для обработки в вызывающем коде
    return Promise.reject(error);
  }
);

export default api;