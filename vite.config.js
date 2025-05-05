// vite.config.js
import { defineConfig, loadEnv } from 'vite' // <--- Импортируем loadEnv
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => { // <--- Оборачиваем в функцию
  // Загружаем переменные окружения для текущего режима (например, 'development')
  // process.cwd() указывает на корневую директорию проекта
  const env = loadEnv(mode, process.cwd(), ''); // '' - без префикса, чтобы загрузить DEV_PORT

  const devPort = parseInt(env.DEV_PORT || '5173', 10); // Получаем порт из env или используем 5173 по умолчанию

  return {
    plugins: [react()],
    server: {
      port: devPort, // <--- Устанавливаем порт
      host: true, // <--- Позволяет слушать на всех сетевых интерфейсах (полезно для доступа с других устройств в сети)
      // Если вы используете HTTPS для сервера разработки Vite (не API!), раскомментируйте и настройте:
      // https: {
      //   key: './path/to/your/dev-key.pem',
      //   cert: './path/to/your/dev-cert.pem',
      // },
    },
    // Если нужно, чтобы переменные без VITE_ префикса были доступны в коде через import.meta.env
    // (НЕ рекомендуется для секретов), можно использовать define:
    // define: {
    //   'process.env.DEV_PORT': JSON.stringify(env.DEV_PORT)
    // }
  }
})