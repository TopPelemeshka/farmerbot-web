// src/store/authStore.js
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
// import api from '../services/api'; // Можно удалить импорт api
import { loginUser } from '../services/api'; // Импортируем конкретную функцию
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
          // Используем импортированную функцию
          const response = await loginUser(username, password);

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
            return true; // Сигнал для компонента об успехе
          } else {
            // Это не должно произойти, если BFF работает корректно
            console.error("Некорректный ответ от BFF при логине:", response.data);
            throw new Error("Некорректный ответ от сервера аутентификации");
          }
        } catch (err) {
          // Ошибки теперь приходят от BFF, но коды должны быть те же (401/400/500)
          const errorMessage = err.response?.status === 401
            ? 'Неверный логин или пароль.' // Сообщение от API FarmerBot, проксированное BFF
            : err.response?.data?.message || 'Ошибка входа. Попробуйте снова.'; // Сообщение от BFF или общее

          set({
            isLoading: false,
            error: errorMessage,
            isLoggedIn: false,
            user: null,
            token: null,
          });
          toast.error(errorMessage);
          return false; // Сигнал для компонента об ошибке
        }
        // isLoading уже обработан в try/catch
      },

      logout: () => {
        set({
          isLoggedIn: false,
          user: null,
          token: null,
          isLoading: false,
          error: null,
        });
        toast.success('Вы вышли из системы.');
      },

      // checkAuth остается без изменений, т.к. просто читает localStorage
      checkAuth: () => {
        const token = get().token;
        const user = get().user;
        if (token && user) {
             set({ isLoggedIn: true });
             console.log("Auth state restored from localStorage:", { user });
        } else {
             set({ isLoggedIn: false, user: null, token: null });
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

export default useAuthStore;