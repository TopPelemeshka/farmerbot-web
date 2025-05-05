# ФермерБот - Веб-интерфейс

Это фронтенд-приложение для системы управления **FarmerBot API**. Построено с использованием React, Vite, Zustand и Tailwind CSS (или Mantine UI).

## Основные Возможности (Планируемые/Текущие)

*   Аутентификация пользователей (через API)
*   Панель управления (Dashboard)
*   Управление устройствами (просмотр, добавление, редактирование)
*   Просмотр данных с сенсоров и истории операций
*   Управление сценариями автоматизации
*   Управление API-ключами и пользователями (для администраторов)
*   Современный адаптивный интерфейс в зеленых тонах

## Начало Работы (Локальная Разработка)

1.  **Клонируйте репозиторий:**
    ```bash
    git clone https://intst.ru/farmerbot/farmerbot-react-web farmerbot-web
    cd farmerbot-web
    ```
2.  **Установите зависимости:**
    ```bash
    npm install
    ```
3.  **Настройте переменные окружения:**
    *   Скопируйте `.env.example` в `.env`:
        ```bash
        cp .env.example .env
        ```
    *   Отредактируйте файл `.env`, указав **полный URL** вашего работающего FarmerBot API (`VITE_API_BASE_URL`) и соответствующие **API-ключи**.
        *   **ВНИМАНИЕ:** Хранение API-ключей во фронтенде небезопасно для продакшена! См. комментарии в `.env.example`.
    *   При необходимости измените порт сервера разработки (`DEV_PORT`).
4.  **Запустите сервер разработки:**
    ```bash
    npm run dev
    ```
    Приложение будет доступно по адресу `http://localhost:xxxx` (порт указан в `.env` или по умолчанию `5173`).

## Стек Технологий

*   [Vite](https://vitejs.dev/) - Сборщик фронтенда
*   [React](https://reactjs.org/) - Библиотека для построения интерфейсов
*   [React Router DOM](https://reactrouter.com/) - Маршрутизация
*   [Zustand](https://github.com/pmndrs/zustand) - Управление состоянием
*   [Axios](https://axios-http.com/) - HTTP-клиент
*   [Tailwind CSS](https://tailwindcss.com/) / [Mantine UI](https://mantine.dev/) - Стилизация
*   [React Hot Toast](https://react-hot-toast.com/) - Уведомления
*   [@tabler/icons-react](https://tabler-icons-react.vercel.app/) - Иконки

## Развертывание (Deployment)

Подробные инструкции по развертыванию приложения на Linux-сервере (включая настройку Nginx, HTTPS и работу с динамическим IP) находятся в файле [DEPLOYMENT.md](DEPLOYMENT.md).