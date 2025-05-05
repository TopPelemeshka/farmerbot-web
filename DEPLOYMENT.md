# Инструкция по развертыванию FarmerBot Web на Linux сервере

Это руководство описывает шаги по развертыванию **собранной** версии веб-приложения FarmerBot (React/Vite) на вашем Linux-сервере (например, Raspberry Pi) с использованием Nginx в качестве веб-сервера и реверс-прокси. Инструкция также включает настройку доступа через ваш домен при **динамическом IP-адресе** с помощью DDNS и получение бесплатного SSL-сертификата от Let's Encrypt.

**Предполагается, что:**
*   У вас есть работающий Linux-сервер (например, Raspberry Pi с Raspberry Pi OS / Debian / Ubuntu).
*   На сервере установлен Node.js и npm (нужны только для **сборки** фронтенда, если вы собираете прямо на сервере).
*   У вас есть доступ к серверу по SSH и права `sudo`.
*   У вас зарегистрирован домен (например, `vashdomen.com`).
*   У вас есть доступ к настройкам DNS вашего домена.
*   Ваш сервер подключен к интернету через роутер, и у вас есть доступ к настройкам роутера.
*   **FarmerBot API** уже установлен, настроен (включая HTTPS) и запущен на этом же сервере (слушает `https://localhost:3000/api/`).

## Шаг 1: Сборка Фронтенда для Продакшена

Перед развертыванием необходимо собрать оптимизированную версию вашего React-приложения.

1.  **Перейдите в директорию проекта `farmerbot-web`** на вашем компьютере или прямо на сервере, если вы клонировали репозиторий туда.
2.  **Важно: Настройте API Base URL для продакшена.** Откройте файл `.env` и убедитесь, что `VITE_API_BASE_URL` установлен в **относительный путь `/api`**. Это необходимо, так как Nginx будет проксировать запросы к API.
    ```dotenv
    # farmerbot-web/.env
    VITE_API_BASE_URL=/api
    # Остальные переменные (API ключи) также должны быть здесь
    ```
3.  **Установите зависимости (если не установлены):**
    ```bash
    npm install
    ```
4.  **Запустите команду сборки:**
    ```bash
    npm run build
    ```
5.  Эта команда создаст папку `dist` в корне проекта. Содержимое этой папки (`index.html`, папки `assets` и т.д.) - это то, что мы будем развертывать.
6.  **Перенесите папку `dist` на ваш сервер**, если вы собирали проект на другом компьютере (например, с помощью `scp`). Разместите ее в удобном месте, например: `/home/farmerbot/farmerbot-web-build` (создайте эту папку, если нужно). Далее в инструкции мы будем использовать `/var/www/farmerbot-web` как пример пути для Nginx.

## Шаг 2: Настройка Динамического DNS (DDNS)

Так как у вас динамический публичный IP-адрес, нам нужен сервис DDNS, чтобы ваш домен всегда указывал на актуальный IP.

1.  **Выберите DDNS-сервис:** Популярные бесплатные варианты: [Duck DNS](https://duckdns.org/), [No-IP](https://www.noip.com/) (с ограничениями в бесплатном плане), [Dynu](https://www.dynu.com/).
2.  **Зарегистрируйтесь** в выбранном сервисе.
3.  **Создайте имя хоста** в панели управления DDNS (например, `myfarmerbot.duckdns.org` или `myfarmerbot.noip.me`).
4.  **Настройте DDNS-клиент на Raspberry Pi:**
    *   **Duck DNS:** Следуйте их [инструкциям](https://www.duckdns.org/install.jsp). Обычно это добавление простого `curl` запроса в `cron` для регулярного обновления IP.
        *   Пример добавления в cron (отредактируйте `crontab -e`):
          ```cron
          */5 * * * * curl "https://www.duckdns.org/update?domains=myfarmerbot&token=ВАШ_ТОКЕН_ЗДЕСЬ&ip=" | true
          ```
          (Замените `myfarmerbot` и `ВАШ_ТОКЕН_ЗДЕСЬ`).
    *   **No-IP:** Установите и настройте их клиент `noip2` (см. шаг 2 в предыдущем ответе или их официальную документацию).
    *   **Другие сервисы:** Следуйте их инструкциям.
    *   **Проверка:** Убедитесь, что IP-адрес, отображаемый в панели управления вашего DDNS-сервиса для вашего хостнейма, соответствует вашему текущему публичному IP (можно узнать, например, командой `curl ifconfig.me` на Pi).

## Шаг 3: Настройка Домена (DNS)

Теперь нужно связать ваш купленный домен с DDNS-хостнеймом.

1.  Войдите в панель управления вашего **доменного регистратора**.
2.  Перейдите в раздел управления **DNS-записями** для вашего домена (`vashdomen.com`).
3.  Создайте новую запись типа **`CNAME`**:
    *   **Имя/Хост/Поддомен:**
        *   `@` или оставьте пустым (для основного домена `vashdomen.com`)
        *   `www` (для `www.vashdomen.com`)
        *   `farmerbot` (или другое имя поддомена для `farmerbot.vashdomen.com`)
    *   **Тип:** `CNAME`
    *   **Значение/Указывает на:** Ваше полное DDNS-имя хоста (например, `myfarmerbot.duckdns.org.` **Некоторые регистраторы требуют точку в конце!**).
4.  **Удалите** конфликтующие `A` или `AAAA` записи для того же имени/хоста, для которого вы создали `CNAME`.
5.  Сохраните изменения. Обновление DNS может занять от нескольких минут до 48 часов.

## Шаг 4: Настройка Проброса Портов (Port Forwarding) на Роутере

Чтобы запросы из интернета достигали вашего Raspberry Pi, настройте проброс портов на вашем домашнем роутере.

1.  **Определите локальный IP-адрес Raspberry Pi:**
    ```bash
    ip addr show | grep "inet "
    ```
    Найдите адрес вида `192.168.x.x` или `10.x.x.x`.
2.  **Сделайте локальный IP статическим (рекомендуется):** В настройках DHCP вашего роутера зарезервируйте этот IP-адрес для MAC-адреса вашего Pi, чтобы он не менялся.
3.  **Войдите в веб-интерфейс роутера.**
4.  **Найдите раздел "Port Forwarding", "Проброс портов", "Виртуальный сервер".**
5.  **Создайте два правила:**
    *   **Правило 1 (HTTP):**
        *   Имя: `FarmerBot-HTTP` (или любое)
        *   Внешний порт (WAN): `80`
        *   Внутренний порт (LAN): `80`
        *   Внутренний IP (LAN IP): Статический локальный IP вашего Raspberry Pi (из п.1/2).
        *   Протокол: `TCP`
        *   Включить/Enable: Да
    *   **Правило 2 (HTTPS):**
        *   Имя: `FarmerBot-HTTPS` (или любое)
        *   Внешний порт (WAN): `443`
        *   Внутренний порт (LAN): `443`
        *   Внутренний IP (LAN IP): Статический локальный IP вашего Raspberry Pi.
        *   Протокол: `TCP`
        *   Включить/Enable: Да
6.  Сохраните настройки роутера.

## Шаг 5: Установка и Настройка Веб-сервера Nginx

Nginx будет обслуживать файлы вашего React-приложения и перенаправлять запросы к API на ваш работающий FarmerBot API сервер.

1.  **Установите Nginx:**
    ```bash
    sudo apt update
    sudo apt install nginx -y
    sudo systemctl start nginx
    sudo systemctl enable nginx # Автозапуск при старте системы
    ```
2.  **Создайте директорию для веб-файлов (если используете `/var/www/`):**
    ```bash
    # Пример пути, замените farmerbot на ваше имя пользователя, если нужно
    sudo mkdir -p /var/www/farmerbot-web
    # Установите владельца на вашего пользователя и группу www-data (или пользователя nginx)
    sudo chown -R $USER:www-data /var/www/farmerbot-web
    # Или, если вы разместили dist в домашней директории:
    # sudo chown -R farmerbot:www-data /home/farmerbot/farmerbot-web-build
    ```
3.  **Скопируйте содержимое папки `dist`** (собранной на Шаге 1) в созданную директорию (например, `/var/www/farmerbot-web/`).
4.  **Создайте файл конфигурации Nginx для вашего сайта:**
    ```bash
    sudo nano /etc/nginx/sites-available/farmerbot-web
    ```
5.  **Вставьте и отредактируйте следующую конфигурацию:** Замените `vashdomen.com`, `www.vashdomen.com` на ваш домен(ы) и `/var/www/farmerbot-web` на **реальный путь** к папке, куда вы скопировали содержимое `dist`.

    ```nginx
    server {
        listen 80;
        listen [::]:80;
        server_name vashdomen.com www.vashdomen.com; # <--- ЗАМЕНИТЕ НА ВАШ(И) ДОМЕН(Ы)

        # Настройка для Let's Encrypt верификации (позже Certbot может добавить это сам)
        location ~ /.well-known/acme-challenge/ {
            root /var/www/html; # Стандартная папка для временных файлов Certbot
            allow all;
        }

        # Перенаправление всего остального на HTTPS (после получения сертификата)
        location / {
             # Раскомментируйте после получения сертификата:
             # return 301 https://$host$request_uri;
             # А пока можно временно обслуживать по HTTP для проверки Nginx:
             root /var/www/farmerbot-web; # <--- ПУТЬ К ВАШЕЙ ПАПКЕ DIST
             index index.html index.htm;
             try_files $uri $uri/ /index.html; # Для React Router
        }
    }

    # Конфигурация HTTPS будет добавлена/изменена Certbot'ом
    # Но можно подготовить основу (закомментировано):
    # server {
    #     listen 443 ssl http2;
    #     listen [::]:443 ssl http2;
    #     server_name vashdomen.com www.vashdomen.com; # <--- ЗАМЕНИТЕ НА ВАШ(И) ДОМЕН(Ы)

    #     # Пути к сертификатам (Certbot добавит их)
    #     # ssl_certificate /etc/letsencrypt/live/vashdomen.com/fullchain.pem;
    #     # ssl_certificate_key /etc/letsencrypt/live/vashdomen.com/privkey.pem;
    #     # include /etc/letsencrypt/options-ssl-nginx.conf;
    #     # ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    #     root /var/www/farmerbot-web; # <--- ПУТЬ К ВАШЕЙ ПАПКЕ DIST
    #     index index.html index.htm;

    #     location / {
    #         try_files $uri $uri/ /index.html; # Важно для React Router!
    #     }

    #     # Реверс-прокси для API
    #     location /api/ {
    #         # Проксируем на локальный FarmerBot API (HTTPS, т.к. он использует сертификат)
    #         proxy_pass https://localhost:3000/api/;
    #         proxy_set_header Host $host;
    #         proxy_set_header X-Real-IP $remote_addr;
    #         proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    #         proxy_set_header X-Forwarded-Proto $scheme;
    #         proxy_http_version 1.1;
    #         proxy_set_header Upgrade $http_upgrade;
    #         proxy_set_header Connection "upgrade"; # Для поддержки WebSocket, если API их использует

    #         # ВАЖНО: Если API использует САМОПОДПИСАННЫЙ сертификат, Nginx не сможет его проверить.
    #         # Это НЕ рекомендуется для продакшена. Лучше выдать API нормальный сертификат (можно тоже Let's Encrypt)
    #         # или использовать HTTP между Nginx и API, если они на одной машине.
    #         # Если все же нужно отключить проверку (КРАЙНЕ НЕ РЕКОМЕНДУЕТСЯ):
    #         # proxy_ssl_verify off;
    #     }

    #     # access_log /var/log/nginx/farmerbot-web.access.log;
    #     # error_log /var/log/nginx/farmerbot-web.error.log;
    # }
    ```
6.  **Активируйте конфигурацию и проверьте синтаксис:**
    ```bash
    sudo ln -s /etc/nginx/sites-available/farmerbot-web /etc/nginx/sites-enabled/
    # Удалите дефолтный сайт, если он мешает
    sudo rm /etc/nginx/sites-enabled/default
    sudo nginx -t
    ```
    Если `syntax is ok`, перезапустите Nginx:
    ```bash
    sudo systemctl restart nginx
    ```
7.  **Проверка HTTP:** Попробуйте открыть ваш домен в браузере по `http://vashdomen.com`. Вы должны увидеть ваше React-приложение (возможно, без работающего API, так как прокси для API еще не настроен или закомментирован).

## Шаг 6: Настройка HTTPS с Let's Encrypt

1.  **Установите Certbot:**
    ```bash
    sudo apt update
    sudo apt install certbot python3-certbot-nginx -y
    ```
2.  **Получите сертификат:**
    *   Убедитесь, что ваш домен уже указывает на ваш публичный IP (через DDNS и CNAME) и Nginx запущен и отвечает на порту 80.
    *   Запустите Certbot (замените домены на ваши):
        ```bash
        sudo certbot --nginx -d vashdomen.com -d www.vashdomen.com
        ```
    *   Следуйте инструкциям: введите email, согласитесь с условиями.
    *   Выберите опцию **2: Redirect** - для автоматического перенаправления всех HTTP-запросов на HTTPS.
    *   Certbot автоматически получит сертификат и изменит вашу конфигурацию Nginx в `/etc/nginx/sites-available/farmerbot-web`, добавив секцию `listen 443 ssl`, пути к сертификатам и настройку редиректа.
3.  **Проверьте автоматическое продление:**
    ```bash
    sudo certbot renew --dry-run
    ```
    Команда должна завершиться успешно. Certbot добавит задачу в cron или systemd timer для автоматического продления.
4.  **Перезапустите Nginx (на всякий случай):**
    ```bash
    sudo systemctl restart nginx
    ```

## Шаг 7: Финальная проверка

1.  Откройте ваш домен в браузере по `https://vashdomen.com`.
2.  Вы должны увидеть ваше React-приложение, загруженное по HTTPS (замочек в адресной строке).
3.  Попробуйте войти в систему. Запросы к `/api/auth/login` и другим эндпоинтам API должны успешно проходить через Nginx на ваш локальный API-сервер. Проверьте это в инструментах разработчика браузера (вкладка "Сеть").

Теперь ваше React-приложение должно быть доступно через ваш домен по HTTPS, даже при динамическом IP-адресе, и взаимодействовать с вашим локальным FarmerBot API.