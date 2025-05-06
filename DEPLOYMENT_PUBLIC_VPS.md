# Инструкция по Публичному Развертыванию FarmerBot (Frontend + BFF + API + VPS)

Эта инструкция описывает полный процесс развертывания **веб-интерфейса FarmerBot (Frontend)**, **веб-сервера-посредника (BFF)** и их интеграции с **FarmerBot API** для публичного доступа через **VPS (Виртуальный Частный Сервер)** с использованием Nginx и обратного SSH-туннеля.

## Архитектура Развертывания

1.  **Браузер Пользователя:** Обращается к вашему публичному домену по HTTPS (например, `https://фермер-бот.рф`).
2.  **VPS (Nginx):**
    *   Принимает HTTPS-запросы на порт 443.
    *   Терминирует SSL (используя сертификат Let's Encrypt).
    *   Проксирует **все** запросы на локальный порт `8080` (конец SSH-туннеля).
3.  **SSH-Туннель (autossh):**
    *   Установлен с Raspberry Pi на VPS.
    *   Пробрасывает порт `8080` на VPS на порт `8081` **локально** на Raspberry Pi.
4.  **Raspberry Pi (Nginx):**
    *   Слушает порт `8081` **локально** (принимает запросы из туннеля).
    *   Для запросов `/auth/login` и `/proxy/*`: Проксирует их на локальный **Веб-сервер (BFF)** (порт 4000).
    *   Для всех остальных запросов (`/`, `/assets/*` и т.д.): Отдает статические файлы собранного **Веб-интерфейса (Frontend)** из папки `dist`.
5.  **Raspberry Pi (Веб-сервер - BFF):**
    *   Работает на порту `4000` (HTTP).
    *   Принимает запросы от Nginx на Pi.
    *   Обрабатывает `/auth/login`, обращаясь к основному API.
    *   Для запросов `/proxy/*`: Валидирует JWT пользователя (полученный от фронтенда через Nginx), убирает `/proxy/` из пути и делает запрос к **FarmerBot API** (порт 3000, HTTPS), используя **свои API-ключи**.
6.  **Raspberry Pi (FarmerBot API):**
    *   Работает на порту `3000` (HTTPS с самоподписанным сертификатом).
    *   Принимает запросы от BFF.
    *   Проверяет **API-ключ, предоставленный BFF**, и выполняет запрошенное действие.

## Предпосылки

1.  **FarmerBot API:** Установлен, настроен (обязательно **HTTPS** с самоподписанным сертификатом на порту **3000**) и запущен на Raspberry Pi через PM2 (`farmerbot-api`) согласно `Setup_FarmerBot-API.md`. API должен быть доступен локально на `https://localhost:3000/api`. **JWT_SECRET** в `.env` API должен быть установлен.
2.  **Веб-сервер (BFF):** Проект `farmerbot-web-server` скопирован/клонирован на Raspberry Pi (например, в `~/projects/farmerbot-web-server`), зависимости установлены (`npm install`), файл `.env` создан и настроен (см. ниже).
3.  **Веб-интерфейс (Frontend):** Проект `farmerbot-web` скопирован/клонирован на Raspberry Pi (например, в `~/projects/farmerbot-web`), зависимости установлены (`npm install`), файл `.env` создан и настроен (см. ниже).
4.  **Пользователь на Pi:** Существует пользователь (например, `farmerbot`), от имени которого будут работать API, BFF и autossh. Этот пользователь должен иметь права на запуск `node` и запись в свои директории проектов.
5.  **ПО на Pi:** Установлены `git`, `node` (рекомендуется LTS), `npm`, `pm2`, `nginx`, `autossh`.
6.  **ПО на VPS:** Установлены `nginx` и `certbot` (`python3-certbot-nginx`).
7.  **Домен и DNS:** У вас есть доменное имя (например, `фермер-бот.рф`), DNS A-запись которого указывает на **публичный IP-адрес вашего VPS**.
8.  **Доступ SSH:** У вас есть доступ по SSH к Raspberry Pi (под пользователем `farmerbot`) и к VPS (как `root`).

---

## Часть 1: Настройка на Raspberry Pi

### 1.1. Проверка и Запуск FarmerBot API

```bash
# Переключитесь на пользователя farmerbot, если нужно
# su - farmerbot

# Проверьте статус API
pm2 status farmerbot-api
# Убедитесь, что статус 'online' и работает нужное время

# Проверьте логи API на ошибки и подтверждение запуска HTTPS
pm2 logs farmerbot-api --lines 50
# Ищите строку "Сервер HTTPS запущен на порту 3000"
```
*Если API не запущен или работает по HTTP, вернитесь к `Setup_FarmerBot-API.md` и настройте его.*

### 1.2. Настройка и Запуск Веб-сервера (BFF)

1.  **Перейдите в директорию BFF:**
    ```bash
    cd ~/projects/farmerbot-web-server
    ```
2.  **Настройте `.env` файл BFF:**
    ```bash
    nano .env
    ```
    **Критические параметры:**
    *   `PORT=4000` (Или другой свободный порт для BFF)
    *   `FARMERBOT_API_URL=https://localhost:3000/api` (**Именно так: https, localhost, /api**)
    *   `FARMERBOT_ADMIN_KEY=<КЛЮЧ_АДМИНА_ИЗ_API_ENV>`
    *   `FARMERBOT_MANAGEMENT_KEY=<КЛЮЧ_МЕНЕДЖЕРА_ИЗ_API_ENV>`
    *   `FARMERBOT_READ_ONLY_KEY=<КЛЮЧ_ЧТЕНИЯ_ИЗ_API_ENV>`
    *   `JWT_SECRET=<ТОТ_ЖЕ_СЕКРЕТ_ЧТО_И_В_API_ENV>`
    *   `CORS_ALLOWED_ORIGINS=https://<ВАШ_ДОМЕН>` (Например, `https://фермер-бот.рф`) - **Важно** для предзапросов OPTIONS от браузера к BFF (хотя основной CORS будет на VPS Nginx).
    Сохраните и закройте.
3.  **Запустите BFF через PM2:**
    ```bash
    # Если процесс уже существует, можно обновить и перезапустить:
    # pm2 restart farmerbot-bff --update-env
    # Если запускаете впервые:
    pm2 start npm --name "farmerbot-bff" -- start
    pm2 save
    pm2 startup # Если еще не делали
    ```
4.  **Проверьте статус и логи BFF:**
    ```bash
    pm2 status farmerbot-bff
    pm2 logs farmerbot-bff --lines 50
    # Ищите "Сервер запущен на порту 4000" и "Создан httpsAgent"
    ```

### 1.3. Настройка и Сборка Веб-интерфейса (Frontend)

1.  **Перейдите в директорию фронтенда:**
    ```bash
    cd ~/projects/farmerbot-web
    ```
2.  **Настройте `.env` файл фронтенда:**
    ```bash
    nano .env
    ```
    **Критический параметр:**
    *   `VITE_API_BASE_URL=` (**Оставьте ПУСТЫМ!**)
    *   `DEV_PORT=5173` (Не используется для сборки)
    Сохраните и закройте.
3.  **Очистка и пересборка:**
    ```bash
    rm -rf dist node_modules node_modules/.vite
    npm install
    npm run build
    ```
    Убедитесь, что сборка прошла без ошибок.

### 1.4. Настройка Nginx на Raspberry Pi

Этот Nginx будет слушать локальный порт 8081 и распределять запросы.

1.  **Отредактируйте файл `/etc/nginx/sites-available/farmerbot-local`:**
    ```bash
    sudo nano /etc/nginx/sites-available/farmerbot-local
    ```
2.  **Используйте эту конфигурацию** (проверьте `root` путь):

    ```nginx
    server {
        listen 127.0.0.1:8081 default_server;
        listen [::1]:8081 default_server;

        root /home/farmerbot/projects/farmerbot-web/dist; # <-- ПУТЬ К СБОРКЕ ФРОНТЕНДА
        index index.html index.htm;
        server_name localhost;

        # Запросы аутентификации -> BFF (порт 4000)
        location /auth/login {
            proxy_pass http://localhost:4000; # <-- URL BFF
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme; # Схема от VPS
            # ... (другие заголовки, если нужны) ...
        }

        # Запросы к API через прокси -> BFF (порт 4000)
        location /proxy/ {
            proxy_pass http://localhost:4000; # <-- URL BFF
            rewrite ^/proxy/(.*)$ /$1 break; # Убираем /proxy/
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
             # ... (другие заголовки, если нужны) ...
        }

        # Остальные запросы -> Статика фронтенда (для React Router)
        location / {
            try_files $uri $uri/ /index.html;
        }

        access_log /var/log/nginx/farmerbot-local.access.log;
        error_log /var/log/nginx/farmerbot-local.error.log;
    }
    ```
3.  **Сохраните и закройте.**
4.  **Настройте символическую ссылку** (если еще не сделано):
    ```bash
    sudo rm /etc/nginx/sites-enabled/default # Если есть
    sudo ln -sfn /etc/nginx/sites-available/farmerbot-local /etc/nginx/sites-enabled/farmerbot-local
    ```
5.  **Настройте права доступа** для `www-data` к папке `dist` (см. предыдущую инструкцию, раздел 1.2).
6.  **Проверьте и перезапустите Nginx:**
    ```bash
    sudo nginx -t
    sudo systemctl restart nginx
    sudo ss -tulpn | grep 8081 # Проверка порта
    ```

### 1.5. Настройка и Запуск SSH-Туннеля (autossh)

Этот шаг остается **без изменений** по сравнению с предыдущей инструкцией.

1.  Убедитесь, что **SSH-ключ** сгенерирован на Pi и публичный ключ добавлен в `~/.ssh/authorized_keys` на **VPS** (`root` пользователя).
2.  Убедитесь, что **сервис `farmerbot-tunnel.service`** создан в `/etc/systemd/system/` с правильной командой `ExecStart` (пробрасывает порт `8080` VPS на `localhost:8081` Pi, используя IP вашего VPS).
3.  **Включите и запустите сервис:**
    ```bash
    sudo systemctl daemon-reload
    sudo systemctl enable farmerbot-tunnel.service
    sudo systemctl restart farmerbot-tunnel.service
    ```
4.  **Проверьте статус:**
    ```bash
    sudo systemctl status farmerbot-tunnel.service
    sudo journalctl -u farmerbot-tunnel.service -n 20 # Проверьте логи
    ```

---

## Часть 2: Настройка на VPS

Эта часть также остается **без изменений** по сравнению с предыдущей инструкцией.

1.  **Настройте Nginx на VPS** (`/etc/nginx/sites-available/farmerbot-web`) для прослушивания порта 80 для вашего домена и настройки `/.well-known/acme-challenge`. Создайте символическую ссылку.
2.  **Получите SSL-сертификат** с помощью `certbot`, выбрав опцию редиректа на HTTPS.
3.  **Проверьте и скорректируйте** финальную конфигурацию Nginx на VPS (`/etc/nginx/sites-available/farmerbot-web`) для блока `listen 443 ssl;`:
    *   Убедитесь, что `location /` содержит **только** `proxy_pass http://127.0.0.1:8080;` и необходимые `proxy_set_header`. **Никаких `root` или `try_files` здесь быть не должно!**
4.  **Проверьте и перезагрузите Nginx на VPS:**
    ```bash
    sudo nginx -t
    sudo systemctl reload nginx
    ```

---

## Часть 3: Финальная Проверка и Отладка

1.  **Проверьте статус всех служб** (PM2 API, PM2 BFF, Nginx Pi, Autossh Pi, Nginx VPS), как описано в предыдущей инструкции.
2.  **Очистите кэш браузера** (жесткая перезагрузка, режим инкогнито).
3.  **Откройте ваш домен `https://<ваш_домен>`**.
4.  **Проверьте вход и работу интерфейса.**
5.  **Используйте Инструменты Разработчика (F12):**
    *   **Консоль:** Нет ли ошибок JavaScript? Правильно ли определяется `VITE_API_BASE_URL` (должен быть пустой)?
    *   **Сеть:**
        *   Запрос `login` идет на `https://<ваш_домен>/auth/login`?
        *   Запросы данных идут на `https://<ваш_домен>/proxy/...`?
        *   Статусы ответов? (Ожидаем 2xx, иногда 4xx, но не 502/503 от Nginx VPS).
6.  **Анализируйте логи** при проблемах, начиная от компонента, ближайшего к ошибке (Браузер -> Nginx VPS -> Nginx Pi -> BFF -> API).

---

Эта полная инструкция должна покрыть все шаги для настройки связки Frontend -> BFF -> API с доступом через VPS. Удачи!