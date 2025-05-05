import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import api from '../services/api'; // Импортируем настроенный axios
import { toast } from 'react-hot-toast';

const useAuthStore = create(
  persist(
    (set, get) => ({
      isLoggedIn: false,
      user: null, // { id, username, role }
      token: null,
      isLoading: false,
      error: null,

      // --- Actions ---
      login: async (username, password) => {
        set({ isLoading: true, error: null });
        try {
          // Запрос на /api/auth/login НЕ должен содержать x-api-key или Authorization
          // Наш interceptor в api.js это учтет
          const response = await api.post('/auth/login', { username, password });

          if (response.data && response.data.token && response.data.user) {
            const { token, user } = response.data;
            set({
              isLoggedIn: true,
              user: user,
              token: token,
              isLoading: false,
              error: null,
            });
            toast.success(`Добро пожаловать, ${user.username}!`);
            // Перенаправление будет в компоненте LoginPage
            return true; // Сигнал для компонента об успехе
          } else {
            throw new Error("Некорректный ответ от сервера");
          }
        } catch (err) {
          const errorMessage = err.response?.status === 401
            ? 'Неверный логин или пароль.'
            : err.response?.data?.message || 'Ошибка входа. Попробуйте снова.';

          set({
            isLoading: false,
            error: errorMessage,
            isLoggedIn: false,
            user: null,
            token: null,
          });
          toast.error(errorMessage);
          return false; // Сигнал для компонента об ошибке
        } finally {
           // Убираем isLoading в любом случае, если не return true/false раньше
           // Но лучше оставить set({isLoading: false}) в блоках try/catch
        }
      },

      logout: () => {
        set({
          isLoggedIn: false,
          user: null,
          token: null,
          isLoading: false,
          error: null,
        });
        // localStorage очистится автоматически благодаря middleware persist
        toast.success('Вы вышли из системы.');
        // Перенаправление будет в компоненте Header или где вызывается logout
      },

      // Простая проверка при загрузке (без валидации на сервере для упрощения)
      // Middleware persist автоматически загрузит данные из localStorage
      checkAuth: () => {
        // Состояние уже должно быть восстановлено из localStorage middleware'ом persist
        const token = get().token;
        const user = get().user;
        if (token && user) {
             set({ isLoggedIn: true });
             console.log("Auth state restored from localStorage:", { token, user });
        } else {
             set({ isLoggedIn: false, user: null, token: null }); // Убедимся, что все чисто
        }
        // Для более надежной проверки можно добавить вызов /api/auth/validate-token
        // const validateToken = async () => {
        //   try {
        //     const response = await api.post('/auth/validate-token'); // Отправится с токеном из interceptor
        //     set({ user: response.data, isLoggedIn: true });
        //   } catch (error) {
        //     console.error("Token validation failed:", error);
        //     get().logout();
        //   }
        // }
        // if (token) validateToken();
      },
    }),
    {
      name: 'auth-storage', // Имя ключа в localStorage
      storage: createJSONStorage(() => localStorage), // Указываем localStorage
      // Можно указать, какие части состояния сохранять:
      // partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);

export default useAuthStore;