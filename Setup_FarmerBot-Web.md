# Инструкция по Публичному Развертыванию FarmerBot (Frontend + BFF + API + VPS)

Эта инструкция описывает полный процесс развертывания **веб-интерфейса FarmerBot (Frontend)**, **веб-сервера-посредника (BFF)** и их интеграции с **FarmerBot API** для публичного доступа через **VPS (Виртуальный Частный Сервер)**. Мы будем использовать Nginx для проксирования запросов и обратный SSH-туннель для безопасного доступа к локально развернутому FarmerBot API.

**Перед началом убедитесь, что у вас уже установлены и работают:**

1.  **[FarmerBot API](https://intst.ru/farmerbot/farmerbot-api):** На вашем локальном сервере (например, Raspberry Pi) согласно инструкции `Setup_FarmerBot-API.md`.
    *   API должен быть доступен локально, **настоятельно рекомендуется по HTTPS** (например, `https://localhost:3000/api` или `https://192.168.X.X:3000/api`).
    *   Значение `JWT_SECRET` в `.env` файле API должно быть установлено и сохранено – оно понадобится для BFF.
2.  **[Веб-сервер (BFF)](https://intst.ru/farmerbot/farmerbot-web-server):** На вашем локальном сервере (например, Raspberry Pi) согласно инструкции `Setup_FarmerBot-Web-Server.md`.
    *   BFF должен быть доступен локально (например, `http://localhost:4000`).
    *   Файл `.env` BFF должен быть настроен для взаимодействия с вашим FarmerBot API (включая `FARMERBOT_API_URL`, API-ключи и **идентичный `JWT_SECRET`**).
    *   Крайне важно, чтобы в `.env` файле BFF параметр `CORS_ALLOWED_ORIGINS` был правильно настроен для приема запросов от вашего публичного домена (например, `https://фермер-бот.рф`).

## Архитектура Развертывания

1.  **Браузер Пользователя:** Обращается к вашему публичному домену по HTTPS (например, `https://фермер-бот.рф`).
2.  **VPS (Nginx):**
    *   Принимает HTTPS-запросы на порт `443`.
    *   Терминирует SSL (используя сертификат Let's Encrypt).
    *   Проксирует **все** запросы (включая статику фронтенда, запросы к BFF и запросы к `/main-api-docs/` для Swagger UI основного API) на локальный порт VPS, например, `8080`. Этот порт будет "слушать" конец SSH-туннеля.
3.  **SSH-Туннель (`autossh`):**
    *   Устанавливается с вашего локального сервера (Raspberry Pi) на VPS.
    *   Пробрасывает порт `8080` (на VPS, куда приходят запросы от Nginx VPS) на порт `8081` (или другой свободный) **локально** на Raspberry Pi.
4.  **Локальный Сервер (Raspberry Pi - Nginx):**
    *   Слушает порт `8081` **локально** (принимает запросы из SSH-туннеля).
    *   **Для запросов к BFF** (например, `/auth/login`, `/proxy/*`): Проксирует их на локальный **Веб-сервер (BFF)** (например, `http://localhost:4000`).
    *   **Для запросов к Swagger UI основного API** (например, `/main-api-docs/*`): Проксирует их на локальный **FarmerBot API** (например, `https://localhost:3000/api-docs/`).
    *   **Для всех остальных запросов** (`/`, `/assets/*` и т.д.): Отдает статические файлы собранного **Веб-интерфейса (Frontend)** из его директории сборки (например, `~/projects/farmerbot-web/dist`).
5.  **Локальный Сервер (Raspberry Pi - Веб-сервер BFF):**
    *   Работает, например, на `http://localhost:4000`.
    *   Принимает запросы от локального Nginx.
    *   Обрабатывает запросы на аутентификацию (`/auth/login`), обращаясь к FarmerBot API.
    *   Для запросов `/proxy/*`: Валидирует JWT пользователя, убирает `/proxy/` из пути и делает запрос к **FarmerBot API** (например, `https://localhost:3000/api`), используя свои API-ключи.
6.  **Локальный Сервер (Raspberry Pi - FarmerBot API):**
    *   Работает, например, на `https://localhost:3000/api`.
    *   Принимает запросы от BFF и от локального Nginx (для `/api-docs/`).
    *   Проверяет API-ключ (предоставленный BFF) или отдает Swagger UI.

## Предпосылки

1.  **FarmerBot API:** Установлен и запущен на локальном сервере (Raspberry Pi) по HTTPS. `JWT_SECRET` в `.env` API установлен.
2.  **Веб-сервер (BFF):** Установлен и запущен на локальном сервере. Файл `.env` BFF настроен (включая `CORS_ALLOWED_ORIGINS=https://фермер-бот.рф,https://xn----btbka8apjcvl.xn--p1ai`).
3.  **Веб-интерфейс (Frontend):** Проект `farmerbot-web` (или ваш фронтенд) скопирован на локальный сервер (например, в `~/projects/farmerbot-web`), зависимости установлены (`npm install`).
4.  **Пользователь на локальном сервере:** Существует пользователь (например, `farmerbot`), от имени которого будут работать API, BFF и `autossh`.
5.  **ПО на локальном сервере (Pi):** Установлены `git`, `node` (LTS), `npm`, `pm2`, `nginx`, `autossh`.
6.  **VPS:** Доступен Виртуальный Частный Сервер с публичным IP-адресом.
7.  **ПО на VPS:** Установлены `nginx`, `certbot` (например, `python3-certbot-nginx`).
8.  **Домен и DNS:** Ваш домен (например, `фермер-бот.рф` и его punycode `xn----btbka8apjcvl.xn--p1ai`) настроен так, что DNS A-запись указывает на **публичный IP-адрес вашего VPS**.
9.  **Доступ SSH:** SSH-доступ к локальному серверу и к VPS (как `root` или пользователь с `sudo`). SSH-ключи настроены для беспарольного входа с локального сервера на VPS для `autossh`.

---

## Часть 1: Настройка на Локальном Сервере (например, Raspberry Pi)

*(Эта часть дополняет уже выполненные установки API и BFF)*

### 1.1. Проверка Запущенных Сервисов (API и BFF)

Убедитесь, что FarmerBot API и Веб-сервер (BFF) запущены через PM2 (или другим способом) и работают корректно локально.

*   **FarmerBot API:**
    ```bash
    # (От имени пользователя farmerbot)
    pm2 status farmerbot-api 
    pm2 logs farmerbot-api --lines 20 
    # Ожидаем "Сервер HTTPS запущен на порту 3000" или ваш порт
    ```
*   **Веб-сервер (BFF):**
    ```bash
    pm2 status farmerbot-bff
    pm2 logs farmerbot-bff --lines 20
    # Ожидаем "Сервер запущен на порту 4000" или ваш порт
    ```
    **Критически важная настройка `.env` для BFF (напоминание):**
    В файле `~/projects/farmerbot-web-server/.env`:
    ```dotenv
    PORT=4000 # Или ваш порт BFF
    FARMERBOT_API_URL=https://localhost:3000/api # <--- Локальный адрес API (HTTPS!)
    FARMERBOT_ADMIN_KEY=ВАШ_ADMIN_КЛЮЧ_ОТ_API
    FARMERBOT_MANAGEMENT_KEY=ВАШ_MANAGEMENT_КЛЮЧ_ОТ_API
    FARMERBOT_READ_ONLY_KEY=ВАШ_READ_ONLY_КЛЮЧ_ОТ_API
    JWT_SECRET=ТОЧНО_ТАКОЙ_ЖЕ_СЕКРЕТ_КАК_В_API_ENV
    CORS_ALLOWED_ORIGINS=https://фермер-бот.рф,https://xn----btbka8apjcvl.xn--p1ai # ВАШ_ПУБЛИЧНЫЙ_ДОМЕН_ФРОНТЕНДА
    ```

### 1.2. Настройка и Сборка Веб-интерфейса (Frontend)

1.  **(Если еще не сделано) Перейдите в общую директорию для проектов и клонируйте репозиторий веб-интерфейса:**
    ```bash
    # (От имени пользователя farmerbot)
    cd ~/projects 
    # Если директория farmerbot-web уже существует от предыдущих попыток,
    # вы можете ее удалить (rm -rf farmerbot-web) или переименовать перед клонированием.
    git clone https://intst.ru/farmerbot/farmerbot-react-web farmerbot-web
    cd farmerbot-web
    ```
    Если у вас нет Git-репозитория или вы предпочитаете копировать файлы вручную, просто убедитесь, что все файлы проекта фронтенда находятся в директории `~/projects/farmerbot-web`.

2.  **Создайте или обновите файл `.env` для фронтенда:**
    Файл: `~/projects/farmerbot-web/.env`
    ```bash
    nano .env
    ```
    Содержимое должно быть следующим:
    ```dotenv
    # URL вашего FarmerBot API (через BFF)
    # При развертывании с Nginx, который проксирует все с одного домена,
    # это поле ДОЛЖНО БЫТЬ ПУСТЫМ. Запросы будут относительными.
    VITE_API_BASE_URL=

    # Порт для сервера разработки Vite (по умолчанию 5173, не используется для сборки)
    # DEV_PORT=5173
    ```
    **Объяснение `VITE_API_BASE_URL=` (пустое значение):**
    Поскольку Nginx на VPS будет проксировать все запросы с вашего публичного домена (например, `https://фермер-бот.рф`) на локальный Nginx на Raspberry Pi (через SSH-туннель), а тот, в свою очередь, будет маршрутизировать запросы к BFF или отдавать статику фронтенда, все API-запросы из фронтенда должны быть *относительными* к текущему домену.
    Например, запрос на `/auth/login` из фронтенда, открытого по `https://фермер-бот.рф`, превратится в `https://фермер-бот.рф/auth/login`. Nginx на VPS перенаправит его, и в итоге он попадет на BFF.

3.  **Установите/обновите зависимости и соберите проект для продакшена:**
    Находясь в директории `~/projects/farmerbot-web`:
    ```bash
    # Рекомендуется удалить старые артефакты для чистой сборки
    rm -rf dist node_modules package-lock.json yarn.lock 
    npm install
    npm run build 
    ```
    Убедитесь, что команда `npm run build` прошла без ошибок и создала директорию `dist` в корне проекта фронтенда (`~/projects/farmerbot-web/dist`).

### 1.3. Настройка Nginx на Локальном Сервере (Raspberry Pi)

Этот Nginx будет слушать локальный порт (например, `8081`), на который будет пробрасываться трафик из SSH-туннеля с VPS. Он будет распределять запросы:
*   Отдавать статические файлы собранного фронтенда.
*   Проксировать запросы к BFF (для аутентификации и API основного сервера).
*   Проксировать запросы к Swagger UI основного FarmerBot API.

**1. Убедитесь, что Nginx установлен на вашем локальном сервере (Raspberry Pi):**

   Выполните команду:
   ```bash
   nginx -v
   ```
   Если вы видите версию Nginx, переходите к шагу 2. Если команда не найдена или выдает ошибку, установите Nginx:
   ```bash
   sudo apt update
   sudo apt install -y nginx
   ```
   После установки проверьте его статус и включите автозапуск:
   ```bash
   sudo systemctl status nginx 
   # Если не активен: sudo systemctl start nginx
   sudo systemctl enable nginx
   ```
   Теперь директория `/etc/nginx/sites-available/` должна существовать.

**2. Создайте или отредактируйте файл конфигурации Nginx для вашего сайта:**
   ```bash
   sudo nano /etc/nginx/sites-available/farmerbot-local-proxy
   ```
   *(Nano создаст файл, если он не существует)*

**3. Используйте следующую конфигурацию** (адаптируйте пути и порты, если нужно):
    ```nginx
    server {
        # Слушаем порт, на который настроен SSH-туннель с VPS
        listen 127.0.0.1:8081 default_server; 
        listen [::1]:8081 default_server;

        # Путь к собранным файлам вашего фронтенд-приложения
        # Замените /home/farmerbot/ на актуальный путь к домашней директории вашего пользователя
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
            # Убираем /main-api-docs/ из пути и добавляем /api-docs/
            rewrite ^/main-api-docs/(.*)$ /api-docs/$1 break; 
            
            proxy_pass https://localhost:3000; # Проксируем на локальный FarmerBot API (HTTPS!)
            
            # Настройки для HTTPS бэкенда с самоподписанным сертификатом
            proxy_ssl_server_name on; 
            proxy_ssl_verify off; # Отключаем проверку сертификата для localhost (ВАЖНО для самоподписанных)
            
            proxy_set_header Host localhost:3000; # Передаем хост, который ожидает API
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            # X-Forwarded-Proto будет 'https' (от Nginx на VPS, который терминирует SSL)
            proxy_set_header X-Forwarded-Proto $scheme; 
            proxy_set_header X-Forwarded-Host $http_host; # Оригинальный хост от клиента (фермер-бот.рф)
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
        }
        # Редирект для /main-api-docs (без слеша) на /main-api-docs/ для корректной работы Swagger UI
        location = /main-api-docs {
            return 301 /main-api-docs/;
        }

        # Проксирование запросов аутентификации (/auth/*) на BFF
        location /auth/ { # Обрабатываем все пути, начинающиеся с /auth/
            proxy_pass http://localhost:4000; # URL вашего BFF (например, порт 4000)
            proxy_set_header Host $host; 
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Проксирование остальных запросов API (через /proxy/) на BFF
        location /proxy/ {
            proxy_pass http://localhost:4000; # URL вашего BFF
            # BFF ожидает путь без /proxy/, поэтому убираем его
            rewrite ^/proxy/(.*)$ /$1 break;  
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Обслуживание статических файлов фронтенда и обработка React Router
        # Все, что не попало под /main-api-docs/, /auth/, /proxy/, будет обработано здесь
        location / {
            try_files $uri $uri/ /index.html;
        }
    }
    ```
**4. Создайте символическую ссылку** для активации этой конфигурации:
    ```bash
    # Рекомендуется сначала удалить стандартный сайт, если он есть и может мешать
    # sudo rm -f /etc/nginx/sites-enabled/default 
    sudo ln -sfn /etc/nginx/sites-available/farmerbot-local-proxy /etc/nginx/sites-enabled/farmerbot-local-proxy
    ```
**5. Убедитесь, что пользователь `www-data` (под которым обычно работает Nginx) имеет права на чтение директории `dist` вашего фронтенда:**
    ```bash
    # Замените /home/farmerbot/ на актуальный путь к домашней директории вашего пользователя
    sudo chown -R farmerbot:www-data /home/farmerbot/projects/farmerbot-web/dist
    sudo chmod -R 775 /home/farmerbot/projects/farmerbot-web/dist 
    ```
    *(Или используйте более строгие права, главное, чтобы `www-data` мог читать файлы)*

**6. Проверьте конфигурацию Nginx и перезапустите его:**
    ```bash
    sudo nginx -t 
    sudo systemctl restart nginx
    sudo systemctl status nginx 
    # Убедитесь, что Nginx слушает порт 8081 локально:
    sudo ss -tulpn | grep 8081 
    ```

### 1.4. Настройка и Запуск SSH-Туннеля (`autossh`)

Этот шаг критически важен для безопасной связи VPS с вашим локальным сервером (Raspberry Pi). `autossh` будет поддерживать SSH-туннель активным и перезапускать его при обрывах.

1.  **Убедитесь, что SSH-ключ сгенерирован на локальном сервере** (например, `~/.ssh/id_rsa`) и публичный ключ (`~/.ssh/id_rsa.pub`) добавлен в файл `~/.ssh/authorized_keys` на **VPS** для пользователя, под которым будет устанавливаться туннель на VPS (обычно `root` или другой привилегированный пользователь).
    *   Проверьте возможность беспарольного входа с локального сервера (Pi) на VPS: `ssh root@<IP_АДРЕС_VPS>` должен проходить без запроса пароля.
2.  **Создайте сервис `systemd` для `autossh` (если еще не создан):**
    Файл: `/etc/systemd/system/farmerbot-reverse-tunnel.service` (создается с `sudo`)
    ```bash
    sudo nano /etc/systemd/system/farmerbot-reverse-tunnel.service
    ```
    Вставьте следующее содержимое (замените `<IP_АДРЕС_VPS>` и `<ПУТЬ_К_SSH_КЛЮЧУ_НА_PI>`):
    ```ini
    [Unit]
    Description=FarmerBot AutoSSH Reverse Tunnel to VPS
    After=network.target sshd.service
    StartLimitIntervalSec=0 # Позволяет неограниченное количество перезапусков

    [Service]
    User=farmerbot # Пользователь, от имени которого запускается autossh на Pi
    Environment="AUTOSSH_GATETIME=0" # Отключает проверку шлюза autossh, полагаемся на SSH KeepAlive
    # Опции SSH для поддержания соединения и быстрого переподключения
    # ServerAliveInterval: отправлять keep-alive пакеты каждые 30 секунд
    # ServerAliveCountMax: считать соединение разорванным после 3 неотвеченных keep-alive
    # ExitOnForwardFailure=yes: завершить autossh, если туннель не удалось установить (важно для systemd)
    # BatchMode=yes: не запрашивать пароли (требует настроенных SSH-ключей)
    ExecStart=/usr/bin/autossh -M 0 -o "ServerAliveInterval 30" -o "ServerAliveCountMax 3" -o "BatchMode=yes" -o "ExitOnForwardFailure=yes" -N -R <ВПС_ПОРТ_ТУННЕЛЯ>:localhost:<PI_NGINX_ПОРТ> root@<IP_АДРЕС_VPS> -i <ПУТЬ_К_SSH_КЛЮЧУ_НА_PI>
    # Пример:
    # ExecStart=/usr/bin/autossh -M 0 -o "ServerAliveInterval 30" -o "ServerAliveCountMax 3" -o "BatchMode=yes" -o "ExitOnForwardFailure=yes" -N -R 8080:localhost:8081 root@123.45.67.89 -i /home/farmerbot/.ssh/id_rsa

    RestartSec=10    # Задержка перед перезапуском
    Restart=always  # Всегда перезапускать

    [Install]
    WantedBy=multi-user.target
    ```
    **Замените:**
    *   `<ВПС_ПОРТ_ТУННЕЛЯ>`: порт на VPS, который будет "слушать" туннель (например, `8080`). Nginx на VPS будет проксировать на него.
    *   `<PI_NGINX_ПОРТ>`: порт на локальном сервере (Pi), который слушает локальный Nginx (например, `8081`).
    *   `root@<IP_АДРЕС_VPS>`: на имя пользователя (с доступом к порту туннеля) и IP-адрес вашего VPS.
    *   `<ПУТЬ_К_SSH_КЛЮЧУ_НА_PI>`: на абсолютный путь к приватному SSH-ключу пользователя `farmerbot` (например, `/home/farmerbot/.ssh/id_rsa`).
    **Пояснение команды `autossh`:**
    *   `-M 0`: Отключает мониторинг порта `autossh` (используем SSH KeepAlive).
    *   `-N`: Не выполнять удаленную команду на VPS (только проброс портов).
    *   `-R <ВПС_ПОРТ_ТУННЕЛЯ>:localhost:<PI_NGINX_ПОРТ>`: Пробросить удаленный порт `<ВПС_ПОРТ_ТУННЕЛЯ>` (на VPS) на `localhost:<PI_NGINX_ПОРТ>` (на локальном сервере Pi).

3.  **Перезагрузите демоны `systemd`, включите и запустите сервис `autossh`:**
    ```bash
    sudo systemctl daemon-reload
    sudo systemctl enable farmerbot-reverse-tunnel.service
    sudo systemctl restart farmerbot-reverse-tunnel.service
    ```
4.  **Проверьте статус туннеля:**
    ```bash
    sudo systemctl status farmerbot-reverse-tunnel.service
    # Ожидаем "active (running)"
    sudo journalctl -u farmerbot-reverse-tunnel.service -n 50 --no-pager 
    # Проверьте логи на предмет ошибок подключения или установки туннеля.
    # На VPS вы можете проверить, слушается ли порт туннеля:
    # ss -tulpn | grep <ВПС_ПОРТ_ТУННЕЛЯ> (например, ss -tulpn | grep 8080)
    # Должен слушать 127.0.0.1:<ВПС_ПОРТ_ТУННЕЛЯ> или *:<ВПС_ПОРТ_ТУННЕЛЯ>
    ```

---

## Часть 2: Настройка на VPS

### 2.1. Установка Nginx и Certbot

Если еще не установлены:
```bash
sudo apt update
sudo apt install -y nginx python3-certbot-nginx
```

### 2.2. Базовая настройка Nginx на VPS (для HTTP и получения сертификата)

Создайте файл конфигурации Nginx для вашего сайта (например, `/etc/nginx/sites-available/фермер-бот.рф`):
```bash
sudo nano /etc/nginx/sites-available/фермер-бот.рф
```
Вставьте следующее, заменив `фермер-бот.рф` и `www.фермер-бот.рф` на ваш домен и его www-поддомен (если используете):
```nginx
server {
    listen 80;
    listen [::]:80;

    server_name фермер-бот.рф www.фермер-бот.рф; # ВАШ_ДОМЕН и www.ВАШ_ДОМЕН

    # Путь для верификации Let's Encrypt
    location /.well-known/acme-challenge/ {
        root /var/www/certbot; 
    }

    # Временно для всех остальных запросов можно возвращать ошибку или пустую страницу
    # Это нужно только на момент получения сертификата
    location / {
        return 404; # Или любая другая заглушка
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
# sudo rm -f /etc/nginx/sites-enabled/default # Если есть стандартный сайт и он мешает
sudo nginx -t
sudo systemctl reload nginx
```

### 2.3. Получение SSL-сертификата Let's Encrypt

Убедитесь, что DNS A-записи для вашего домена (`фермер-бот.рф` и `www.фермер-бот.рф`) уже указывают на публичный IP-адрес вашего VPS.
```bash
sudo certbot --nginx -d фермер-бот.рф -d www.фермер-бот.рф 
# Замените на ваш домен и www-поддомен.
# Если www-поддомен не используется, укажите только основной домен:
# sudo certbot --nginx -d фермер-бот.рф
```
Следуйте инструкциям Certbot. Он должен автоматически обновить вашу конфигурацию Nginx для использования HTTPS и настроить редирект с HTTP на HTTPS.

### 2.4. Финальная настройка Nginx на VPS (для HTTPS и проксирования на SSH-туннель)

После того как Certbot отработал, ваш файл `/etc/nginx/sites-available/фермер-бот.рф` будет изменен. Проверьте и при необходимости скорректируйте его, чтобы он выглядел примерно так.
**Ключевые изменения:**
*   Добавлен блок `listen 443 ssl http2`.
*   Добавлены пути к SSL-сертификатам.
*   Весь трафик (`location /`) проксируется на порт SSH-туннеля (например, `http://127.0.0.1:8080`).
*   Путь `/main-api-docs/` также проксируется на SSH-туннель, сохраняя этот путь.

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name фермер-бот.рф www.фермер-бот.рф; # ВАШ_ДОМЕН

    # Certbot обычно добавляет редирект на HTTPS
    location / {
        return 301 https://$host$request_uri;
    }

    # Путь для Certbot (остается)
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name фермер-бот.рф www.фермер-бот.рф; # ВАШ_ДОМЕН

    # --- SSL Configuration - Certbot обычно добавляет это автоматически ---
    ssl_certificate /etc/letsencrypt/live/фермер-бот.рф/fullchain.pem; # ЗАМЕНИТЕ НА ВАШ ПУТЬ
    ssl_certificate_key /etc/letsencrypt/live/фермер-бот.рф/privkey.pem; # ЗАМЕНИТЕ НА ВАШ ПУТЬ
    include /etc/letsencrypt/options-ssl-nginx.conf; # Стандартные безопасные настройки SSL
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem; # Параметры Диффи-Хеллмана
    # --- Конец SSL Configuration ---

    access_log /var/log/nginx/фермер-бот.рф.access.log;
    error_log /var/log/nginx/фермер-бот.рф.error.log;

    # Проксирование запросов к Swagger UI основного API через туннель
    # Запросы вида https://фермер-бот.рф/main-api-docs/...
    location /main-api-docs/ {
        # Проксируем на локальный порт SSH-туннеля, СОХРАНЯЯ путь /main-api-docs/
        # Локальный Nginx на Pi затем преобразует его в /api-docs/
        proxy_pass http://127.0.0.1:8080/main-api-docs/; # ЗАМЕНИТЕ 8080 НА ВАШ <ВПС_ПОРТ_ТУННЕЛЯ>
        
        proxy_set_header Host $host; # Оригинальный хост (фермер-бот.рф)
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme; # $scheme будет 'https'
        proxy_set_header X-Forwarded-Host $host; 
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade"; # Для WebSocket (если понадобится Swagger UI)
        proxy_read_timeout 300s; # Увеличим таймаут на всякий случай
        proxy_send_timeout 300s;
    }
    # Редирект для /main-api-docs (без слеша) на /main-api-docs/
    location = /main-api-docs {
        return 301 /main-api-docs/;
    }

    # Проксирование всех остальных запросов (фронтенд и запросы к BFF)
    # на локальный порт SSH-туннеля
    location / {
        proxy_pass http://127.0.0.1:8080; # ЗАМЕНИТЕ 8080 НА ВАШ <ВПС_ПОРТ_ТУННЕЛЯ>
        
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host; 
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade"; # Для WebSocket (если фронтенд будет их использовать)
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```
Проверьте конфигурацию Nginx на VPS и перезагрузите его:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## Часть 3: Финальная Проверка и Отладка

1.  **Проверьте статус всех служб:**
    *   На локальном сервере (Pi): `pm2 status farmerbot-api`, `pm2 status farmerbot-bff`, `sudo systemctl status nginx`, `sudo systemctl status farmerbot-reverse-tunnel.service`.
    *   На VPS: `sudo systemctl status nginx`.
2.  **Проверьте доступность вашего сайта:**
    Откройте в браузере `https://фермер-бот.рф` (или ваш домен). Должен загрузиться ваш веб-интерфейс.
3.  **Протестируйте функциональность:**
    *   **Вход в систему:** Попробуйте войти с учетными данными, созданными для веб-интерфейса.
    *   **Основные разделы:** Перейдите по разделам (Устройства, Сценарии, Фото и т.д.). Данные должны загружаться.
    *   **Разделы администрирования** (если у пользователя есть права).
4.  **Проверьте доступ к документации API (Swagger UI):**
    Перейдите по ссылке `https://фермер-бот.рф/main-api-docs/`. Должен открыться Swagger UI вашего основного FarmerBot API.
5.  **Используйте Инструменты Разработчика (F12) в браузере:**
    *   **Вкладка "Консоль":** Ищите ошибки JavaScript.
    *   **Вкладка "Сеть":** Проверяйте URL запросов (должны быть вида `/auth/login`, `/proxy/...`), статусы ответов (200, 201, 401, 403 и т.д.). При переходе на `/main-api-docs/` все ресурсы (CSS, JS, `swagger.json`) должны загружаться с этого же пути.
6.  **Анализируйте логи на всех уровнях при возникновении проблем:**
    *   **Локальный сервер (Pi):**
        *   Логи Nginx: `/var/log/nginx/farmerbot-pi.access.log` и `.error.log`.
        *   Логи `autossh`: `sudo journalctl -u farmerbot-reverse-tunnel.service`.
        *   Логи BFF: `pm2 logs farmerbot-bff`.
        *   Логи FarmerBot API: `pm2 logs farmerbot-api`.
    *   **VPS:**
        *   Логи Nginx: `/var/log/nginx/фермер-бот.рф.access.log` и `.error.log` (или как назван ваш файл логов).

Поздравляем! Если все настроено правильно, ваша система FarmerBot должна быть доступна публично через ваш домен с использованием HTTPS.