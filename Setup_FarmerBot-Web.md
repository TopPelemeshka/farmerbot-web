# Инструкция по Публичному Развертыванию FarmerBot (Frontend + BFF + API + VPS)

Эта инструкция описывает полный процесс развертывания **веб-интерфейса FarmerBot (Frontend)**, **веб-сервера-посредника (BFF)** и их интеграции с **FarmerBot API** для публичного доступа через **VPS (Виртуальный Частный Сервер)** с использованием Nginx и обратного SSH-туннеля.

**Перед началом убедитесь, что у вас уже установлены и работают:**

1.  **[FarmerBot API:](https://intst.ru/farmerbot/farmerbot-api)** На вашем Raspberry Pi (или аналогичном локальном сервере) согласно инструкции `Setup_FarmerBot-API.md`. API должен быть доступен локально по HTTPS (например, `https://localhost:3000/api`).
2.  **[Веб-сервер (BFF):](https://intst.ru/farmerbot/farmerbot-web-server)** На вашем Raspberry Pi, как описано в секции "Часть 1: Настройка на Raspberry Pi -> 1.2. Настройка и Запуск Веб-сервера (BFF)" данной инструкции. BFF должен быть доступен локально (например, `http://localhost:4000`).

## Архитектура Развертывания

1.  **Браузер Пользователя:** Обращается к вашему публичному домену по HTTPS (например, `https://фермер-бот.рф`).
2.  **VPS (Nginx):**
    *   Принимает HTTPS-запросы на порт 443.
    *   Терминирует SSL (используя сертификат Let's Encrypt).
    *   Проксирует **все** запросы (включая запросы к `/main-api-docs/` для Swagger UI) на локальный порт `8080` (конец SSH-туннеля).
3.  **SSH-Туннель (autossh):**
    *   Установлен с Raspberry Pi (пользователь `farmerbot`) на VPS (пользователь `root`).
    *   Пробрасывает порт `8080` на VPS на порт `8081` **локально** на Raspberry Pi.
4.  **Raspberry Pi (Nginx):**
    *   Слушает порт `8081` **локально** (принимает запросы из туннеля).
    *   Для запросов `/auth/login` и `/proxy/*`: Проксирует их на локальный **Веб-сервер (BFF)** (порт 4000).
    *   Для запросов `/main-api-docs/*`: Проксирует их на локальный **FarmerBot API** (порт 3000, путь `/api-docs/`).
    *   Для всех остальных запросов (`/`, `/assets/*` и т.д.): Отдает статические файлы собранного **Веб-интерфейса (Frontend)** из папки `dist`.
5.  **Raspberry Pi (Веб-сервер - BFF):**
    *   Работает на порту `4000` (HTTP).
    *   Принимает запросы от Nginx на Pi.
    *   Обрабатывает `/auth/login`, обращаясь к FarmerBot API.
    *   Для запросов `/proxy/*`: Валидирует JWT пользователя, убирает `/proxy/` из пути и делает запрос к **FarmerBot API** (порт 3000, HTTPS), используя свои API-ключи.
6.  **Raspberry Pi (FarmerBot API):**
    *   Работает на порту `3000` (HTTPS с самоподписанным сертификатом).
    *   Принимает запросы от BFF и от Nginx на Pi (для `/api-docs/`).
    *   Проверяет API-ключ (предоставленный BFF) или отдает Swagger UI.

## Предпосылки

1.  **FarmerBot API:** Установлен, настроен (обязательно **HTTPS** с самоподписанным сертификатом на порту **3000**) и запущен на Raspberry Pi через PM2 (`farmerbot-api`). API доступен локально на `https://localhost:3000/api`. **JWT_SECRET** в `.env` API установлен.
2.  **Веб-сервер (BFF):** Проект `farmerbot-web-server` (или ваш BFF) скопирован на Raspberry Pi (например, в `~/projects/farmerbot-web-server`), зависимости установлены (`npm install`), файл `.env` создан и настроен (см. ниже). BFF запущен через PM2 (`farmerbot-bff`) и слушает порт `4000` локально.
3.  **Веб-интерфейс (Frontend):** Проект `farmerbot-web` скопирован на Raspberry Pi (например, в `~/projects/farmerbot-web`), зависимости установлены (`npm install`), файл `.env` создан и настроен (см. ниже).
4.  **Пользователь на Pi:** Существует пользователь `farmerbot`, от имени которого будут работать API, BFF и autossh.
5.  **ПО на Pi:** Установлены `git`, `node` (LTS), `npm`, `pm2`, `nginx`, `autossh`.
6.  **ПО на VPS:** Установлены `nginx`, `certbot` (`python3-certbot-nginx`).
7.  **Домен и DNS:** Домен `фермер-бот.рф`, DNS A-запись которого указывает на **публичный IP-адрес вашего VPS**.
8.  **Доступ SSH:** Доступ по SSH к Raspberry Pi (под пользователем `farmerbot`) и к VPS (как `root`). SSH-ключи настроены для беспарольного входа с Pi на VPS для `autossh`.

---

## Часть 1: Настройка на Raspberry Pi (Дополнение к уже сделанному)

### 1.1. Убедитесь, что FarmerBot API и BFF запущены

*   **FarmerBot API:**
    ```bash
    su - farmerbot # Если вы не под пользователем farmerbot
    pm2 status farmerbot-api
    pm2 logs farmerbot-api --lines 20 # Ищите "Сервер HTTPS запущен на порту 3000"
    ```
*   **Веб-сервер (BFF):**
    ```bash
    pm2 status farmerbot-bff
    pm2 logs farmerbot-bff --lines 20 # Ищите "Сервер запущен на порту 4000"
    ```
    **Настройка `.env` для BFF (напоминание):**
    В `~/projects/farmerbot-web-server/.env`:
    ```
    PORT=4000
    FARMERBOT_API_URL=https://localhost:3000/api # <--- Важно! Локальный адрес API
    FARMERBOT_ADMIN_KEY=ваш_админ_ключ_от_API
    FARMERBOT_MANAGEMENT_KEY=ваш_менеджмент_ключ_от_API
    FARMERBOT_READ_ONLY_KEY=ваш_read_only_ключ_от_API
    JWT_SECRET=такой_же_секрет_как_в_API
    CORS_ALLOWED_ORIGINS=https://фермер-бот.рф # Ваш публичный домен
    ```

### 1.2. Настройка и Сборка Веб-интерфейса (Frontend)

1.  **Перейдите в директорию фронтенда:**
    ```bash
    cd ~/projects/farmerbot-web
    ```
2.  **Создайте или обновите `.env` файл фронтенда:**
    ```bash
    nano .env
    ```
    Содержимое должно быть:
    ```dotenv
    VITE_API_BASE_URL=
    # DEV_PORT=5173 # Не используется для продакшен сборки
    ```
    `VITE_API_BASE_URL` должен быть **пустым**, так как все запросы (например, `/proxy/...`, `/auth/login`) будут относительными к текущему домену, который обслуживается Nginx.
3.  **Установите зависимости и соберите проект:**
    ```bash
    # Если есть старая сборка или node_modules, лучше их удалить для чистоты
    rm -rf dist node_modules package-lock.json yarn.lock 
    npm install
    npm run build
    ```
    Убедитесь, что сборка (`npm run build`) прошла без ошибок и создалась папка `dist`.

### 1.3. Настройка Nginx на Raspberry Pi

Этот Nginx будет слушать локальный порт `8081` (на который пробрасывается трафик из SSH-туннеля) и распределять запросы: статику фронтенда, запросы к BFF и запросы к Swagger UI основного API.

1.  **Создайте или отредактируйте файл конфигурации Nginx:**
    ```bash
    sudo nano /etc/nginx/sites-available/farmerbot-local
    ```
2.  **Используйте следующую конфигурацию:**
    ```nginx
    server {
        listen 127.0.0.1:8081 default_server;
        listen [::1]:8081 default_server;

        # Путь к собранным файлам вашего фронтенд-приложения
        root /home/farmerbot/projects/farmerbot-web/dist; 
        index index.html index.htm;

        server_name localhost; # Или ваш внутренний IP, если нужно

        # Логирование (пути можно изменить)
        access_log /var/log/nginx/farmerbot-pi.access.log;
        error_log /var/log/nginx/farmerbot-pi.error.log;

        # Проксирование запросов к Swagger UI основного API
        # Запросы с VPS вида https://фермер-бот.рф/main-api-docs/... 
        # придут сюда как http://localhost:8081/main-api-docs/...
        location /main-api-docs/ {
            # Убираем /main-api-docs/ и добавляем /api-docs/
            rewrite ^/main-api-docs/(.*)$ /api-docs/$1 break; 
            
            proxy_pass https://localhost:3000; # Проксируем на локальный FarmerBot API (HTTPS)
            
            # Настройки для HTTPS бэкенда с самоподписанным сертификатом
            proxy_ssl_server_name on; 
            proxy_ssl_verify off; # Отключаем проверку сертификата для localhost
            
            proxy_set_header Host localhost:3000; # Передаем хост, который ожидает API
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme; # $scheme будет 'https' (от VPS Nginx)
            proxy_set_header X-Forwarded-Host $http_host; # Оригинальный хост от клиента
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
        }
        # Редирект для /main-api-docs (без слеша) на /main-api-docs/
        location = /main-api-docs {
            return 301 /main-api-docs/;
        }

        # Проксирование запросов аутентификации на BFF
        location /auth/login {
            proxy_pass http://localhost:4000; # URL вашего BFF
            proxy_set_header Host $host; # Или $http_host для оригинального хоста
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Проксирование остальных запросов API (через /proxy/) на BFF
        location /proxy/ {
            proxy_pass http://localhost:4000; # URL вашего BFF
            rewrite ^/proxy/(.*)$ /$1 break;  # Убираем /proxy/ из пути перед передачей в BFF
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Обслуживание статических файлов фронтенда и обработка React Router
        location / {
            try_files $uri $uri/ /index.html;
        }
    }
    ```
3.  **Создайте символическую ссылку** (если еще не создана):
    ```bash
    # Сначала удалите стандартный сайт, если он есть и мешает
    # sudo rm /etc/nginx/sites-enabled/default 
    sudo ln -sfn /etc/nginx/sites-available/farmerbot-local /etc/nginx/sites-enabled/farmerbot-local
    ```
4.  **Убедитесь, что пользователь `www-data` (под которым работает Nginx) имеет права на чтение папки `dist`:**
    ```bash
    sudo chown -R farmerbot:www-data /home/farmerbot/projects/farmerbot-web/dist
    sudo chmod -R 775 /home/farmerbot/projects/farmerbot-web/dist 
    # или более строгие права, если необходимо, главное чтобы www-data мог читать
    ```
5.  **Проверьте конфигурацию Nginx и перезапустите его:**
    ```bash
    sudo nginx -t
    sudo systemctl restart nginx
    sudo systemctl status nginx
    sudo ss -tulpn | grep 8081 # Убедитесь, что Nginx слушает порт 8081 локально
    ```

### 1.4. Настройка и Запуск SSH-Туннеля (autossh)

Этот шаг критически важен для связи VPS с вашим Raspberry Pi.

1.  **Убедитесь, что SSH-ключ сгенерирован на Raspberry Pi** (`~/.ssh/id_rsa`) и публичный ключ (`~/.ssh/id_rsa.pub`) добавлен в файл `~/.ssh/authorized_keys` на **VPS** для пользователя `root` (или другого пользователя, под которым будет устанавливаться туннель на VPS).
    *   Проверьте возможность беспарольного входа с Pi на VPS: `ssh root@<IP_АДРЕС_VPS>` должен проходить без запроса пароля.
2.  **Создайте сервис systemd для autossh** (если еще не создан):
    Файл: `/etc/systemd/system/farmerbot-tunnel.service`
    ```ini
    [Unit]
    Description=FarmerBot AutoSSH Reverse Tunnel to VPS
    After=network.target sshd.service
    StartLimitIntervalSec=0

    [Service]
    User=farmerbot # Пользователь, от имени которого запускается autossh на Pi
    # Опция ServerAliveInterval и ServerAliveCountMax помогает поддерживать соединение
    ExecStart=/usr/bin/autossh -M 0 -o "ServerAliveInterval 30" -o "ServerAliveCountMax 3" -o "BatchMode=yes" -o "ExitOnForwardFailure=yes" -N -R 8080:localhost:8081 root@<IP_АДРЕС_VPS> -i /home/farmerbot/.ssh/id_rsa
    RestartSec=5
    Restart=always

    [Install]
    WantedBy=multi-user.target
    ```
    **Замените:**
    *   `root@<IP_АДРЕС_VPS>`: на пользователя и IP вашего VPS.
    *   `/home/farmerbot/.ssh/id_rsa`: на путь к приватному ключу пользователя `farmerbot`.
    **Пояснение команды autossh:**
    *   `-M 0`: Отключает мониторинг порта autossh (используем KeepAlive SSH).
    *   `-o "ServerAliveInterval 30"`: Отправлять keep-alive пакеты каждые 30 секунд.
    *   `-o "ServerAliveCountMax 3"`: Считать соединение разорванным после 3 неотвеченных keep-alive.
    *   `-o "BatchMode=yes"`: Не запрашивать пароли.
    *   `-o "ExitOnForwardFailure=yes"`: Завершить работу, если туннель не удалось установить.
    *   `-N`: Не выполнять удаленную команду.
    *   `-R 8080:localhost:8081`: Пробросить удаленный порт `8080` (на VPS) на `localhost:8081` (на Pi).
    *   `-i /home/farmerbot/.ssh/id_rsa`: Использовать указанный приватный ключ.
3.  **Перезагрузите демоны systemd, включите и запустите сервис:**
    ```bash
    sudo systemctl daemon-reload
    sudo systemctl enable farmerbot-tunnel.service
    sudo systemctl restart farmerbot-tunnel.service
    ```
4.  **Проверьте статус туннеля:**
    ```bash
    sudo systemctl status farmerbot-tunnel.service
    # Ищите "active (running)"
    sudo journalctl -u farmerbot-tunnel.service -n 50 --no-pager
    # Проверьте логи на предмет ошибок подключения или установки туннеля
    ```
    На VPS вы можете проверить, слушается ли порт 8080: `ss -tulpn | grep 8080` (должен слушать `127.0.0.1:8080`).

---

## Часть 2: Настройка на VPS

### 2.1. Установка Nginx и Certbot
```bash
sudo apt update
sudo apt install -y nginx python3-certbot-nginx
```

### 2.2. Базовая настройка Nginx для HTTP и получения сертификата

Создайте файл конфигурации для вашего сайта, например, `/etc/nginx/sites-available/фермер-бот.рф`:
```bash
sudo nano /etc/nginx/sites-available/фермер-бот.рф
```
Вставьте следующее (замените `фермер-бот.рф` на ваш домен):
```nginx
server {
    listen 80;
    listen [::]:80;

    server_name фермер-бот.рф www.фермер-бот.рф; # Ваш домен и www-поддомен

    # Путь для верификации Let's Encrypt
    location /.well-known/acme-challenge/ {
        root /var/www/certbot; # Создайте эту директорию, если ее нет: sudo mkdir -p /var/www/certbot
    }

    # Временно для всех остальных запросов можно возвращать ошибку или пустую страницу
    # Это нужно только на момент получения сертификата
    location / {
        return 404; # Или другая заглушка
    }
}
```
Создайте директорию для Certbot (если ее нет) и установите права:
```bash
sudo mkdir -p /var/www/certbot
sudo chown www-data:www-data /var/www/certbot
sudo chmod 755 /var/www/certbot
```

Создайте символическую ссылку и проверьте конфигурацию:
```bash
sudo ln -sfn /etc/nginx/sites-available/фермер-бот.рф /etc/nginx/sites-enabled/фермер-бот.рф
# sudo rm /etc/nginx/sites-enabled/default # Если есть стандартный сайт и он мешает
sudo nginx -t
sudo systemctl reload nginx
```

### 2.3. Получение SSL-сертификата Let's Encrypt
```bash
sudo certbot --nginx -d фермер-бот.рф -d www.фермер-бот.рф # Замените на ваш домен
```
Следуйте инструкциям Certbot. Он должен автоматически обновить вашу конфигурацию Nginx для использования HTTPS и настроить редирект с HTTP на HTTPS.

### 2.4. Финальная настройка Nginx на VPS (для HTTPS и проксирования)

После того как Certbot отработал, ваш файл `/etc/nginx/sites-available/фермер-бот.рф` будет изменен. Проверьте и при необходимости скорректируйте его, чтобы он выглядел примерно так (обратите внимание на блок `listen 443 ssl` и `location /` и новый `location /main-api-docs/`):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name фермер-бот.рф www.фермер-бот.рф;

    # Certbot мог добавить это для HTTP -> HTTPS редиректа
    location / {
        return 301 https://$host$request_uri;
    }

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name фермер-бот.рф www.фермер-бот.рф;

    # SSL Configuration - Certbot обычно добавляет это автоматически
    ssl_certificate /etc/letsencrypt/live/фермер-бот.рф/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/фермер-бот.рф/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    access_log /var/log/nginx/фермер-бот.рф.access.log;
    error_log /var/log/nginx/фермер-бот.рф.error.log;

    # Проксирование запросов к Swagger UI основного API через туннель
    location /main-api-docs/ {
        proxy_pass http://127.0.0.1:8080/main-api-docs/; # На SSH-туннель, сохраняя путь
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 300s; # Увеличим таймаут на всякий случай
        proxy_send_timeout 300s;
    }
    # Редирект для /main-api-docs (без слеша) на /main-api-docs/
    location = /main-api-docs {
        return 301 /main-api-docs/;
    }

    # Проксирование всех остальных запросов (фронтенд и BFF через /proxy/)
    location / {
        proxy_pass http://127.0.0.1:8080; # На SSH-туннель
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```
Проверьте и перезагрузите Nginx на VPS:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## Часть 3: Финальная Проверка и Отладка

1.  **Проверьте статус всех служб:** PM2 API, PM2 BFF на Pi, Nginx на Pi, Autossh на Pi, Nginx на VPS.
2.  **Очистите кэш браузера** и попробуйте открыть `https://фермер-бот.рф`.
3.  **Проверьте вход, работу всех разделов, включая админку.**
4.  **Проверьте ссылку на документацию API** на странице `/docs`. Она должна вести на `https://фермер-бот.рф/main-api-docs/` и отображать Swagger UI вашего FarmerBot API.
5.  **Используйте Инструменты Разработчика (F12) в браузере:**
    *   **Консоль:** Ищите ошибки JavaScript.
    *   **Сеть:** Проверяйте URL запросов (`/auth/login`, `/proxy/...`), статусы ответов. При переходе на `/main-api-docs/` все ресурсы (CSS, JS, swagger.json) должны загружаться с этого же пути.
6.  **Анализируйте логи на всех уровнях при возникновении проблем:**
    *   Браузер (Консоль, Сеть).
    *   Nginx VPS (`/var/log/nginx/фермер-бот.рф.access.log` и `.error.log`).
    *   autossh на Pi (`sudo journalctl -u farmerbot-tunnel.service`).
    *   Nginx на Pi (`/var/log/nginx/farmerbot-pi.access.log` и `.error.log`).
    *   BFF на Pi (`pm2 logs farmerbot-bff`).
    *   FarmerBot API на Pi (`pm2 logs farmerbot-api`).