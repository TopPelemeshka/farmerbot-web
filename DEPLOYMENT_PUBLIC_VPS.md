# Инструкция по развертыванию публичного Веб-интерфейса FarmerBot

В этой инструкции описывается процесс развертывания веб-интерфейса (React Frontend) для FarmerBot API. Предполагается следующая архитектура:

*   **Raspberry Pi (или другой Linux-сервер):**
    *   На нем работает основной FarmerBot API (например, на порту 3000 с HTTPS).
    *   На нем собирается и размещается веб-интерфейс (React app).
    *   На нем работает Nginx, который обслуживает *локально* собранный веб-интерфейс (например, на порту 8081).
    *   С него устанавливается обратный SSH-туннель (autossh) на VPS.
*   **VPS (публичный сервер с белым IP):**
    *   На нем работает Nginx.
    *   Он принимает внешние HTTPS запросы на ваш домен (например, `фермер-бот.рф`).
    *   Он получает содержимое веб-интерфейса через SSH-туннель от Raspberry Pi.
    *   Он проксирует все запросы (включая `/api`) через этот туннель на Nginx Raspberry Pi.

**Предпосылки:**

1.  FarmerBot API установлен, настроен и запущен на Raspberry Pi согласно `Setup_FarmerBot-API.md` (включая PM2 для автозапуска). Убедитесь, что API доступен локально на Pi (например, `https://localhost:3000`).
2.  На Raspberry Pi создан пользователь (например, `farmerbot`), от имени которого работает API и будет настраиваться туннель.
3.  На Raspberry Pi установлены `git`, `node`, `npm`, `nginx`, `autossh`.
4.  На VPS установлен `nginx` и `certbot` (`python3-certbot-nginx`).
5.  У вас есть доменное имя, DNS A-запись которого указывает на IP-адрес вашего VPS.

---

## Часть 1: Настройка на Raspberry Pi

### 1.1. Клонирование и сборка Веб-интерфейса

```bash
# Переключитесь на пользователя, под которым работает API
# Пример: su - farmerbot
# (Если вы уже под этим пользователем, пропустите)

# Перейдите в директорию проектов
cd ~/projects

# Клонируйте репозиторий веб-интерфейса (замените URL на ваш)
git clone https://intst.ru/farmerbot/farmerbot-react-web farmerbot-web
cd farmerbot-web

# Установите зависимости
npm install

# Настройте переменные окружения для сборки
cp .env.example .env
nano .env
```

**Важно:** В файле `.env` установите `VITE_API_BASE_URL` так, чтобы он указывал на относительный путь к API *относительно вашего домена*. Поскольку VPS будет проксировать все запросы, включая `/api`, на Pi, используйте относительный путь:

```dotenv
# Пример содержимого .env
VITE_API_BASE_URL=/api
# Другие переменные, если они есть (например, ключи для разработки, но они не нужны для сборки)
```

Сохраните файл (`Ctrl+O`, `Enter`) и выйдите (`Ctrl+X`).

```bash
# Соберите приложение для продакшена
npm run build
```

Файлы сборки появятся в директории `dist`.

### 1.2. Настройка Nginx на Raspberry Pi (для обслуживания статики локально)

Этот Nginx будет слушать *локальный* порт (например, 8081) и отдавать собранное приложение через туннель на VPS. Он также будет проксировать API-запросы к вашему локально запущенному API-серверу.

```bash
# Остановите и отключите стандартный автозапуск Nginx, если он был включен
sudo systemctl stop nginx
sudo systemctl disable nginx

# Создайте конфигурационный файл для локального веб-сервера
sudo nano /etc/nginx/sites-available/farmerbot-local
```

Вставьте следующую конфигурацию (замените `/home/farmerbot` на актуальный путь к домашней директории вашего пользователя):

```nginx
server {
    # Слушаем порт, который будет использоваться для туннеля
    listen 127.0.0.1:8081 default_server;
    listen [::1]:8081 default_server;

    # Путь к собранному веб-интерфейсу
    root /home/farmerbot/projects/farmerbot-web/dist;
    index index.html index.htm;

    server_name localhost; # Имя сервера не так важно для локального прокси

    # Настройка для статических файлов React-приложения
    location / {
        try_files $uri $uri/ /index.html; # Для поддержки React Router
    }

    # Проксирование API запросов на локальный API сервер FarmerBot
    location /api/ {
        proxy_pass https://localhost:3000; # <--- Укажите URL вашего API сервера на Pi

        # Важно для HTTPS бэкенда с самоподписанным сертификатом
        proxy_ssl_server_name on;
        proxy_ssl_verify off; # Отключаем проверку, если сертификат самоподписанный

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme; # Передаем исходный протокол (http/https)
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade"; # Для поддержки WebSocket, если нужно
        proxy_read_timeout 86400; # Увеличиваем таймаут, если нужны долгие операции
    }

    # Логи (опционально, но полезно для отладки)
    access_log /var/log/nginx/farmerbot-local.access.log;
    error_log /var/log/nginx/farmerbot-local.error.log;
}
```

Сохраните (`Ctrl+O`, `Enter`) и закройте (`Ctrl+X`).

```bash
# Удалите символическую ссылку на дефолтный конфиг (если существует)
sudo rm /etc/nginx/sites-enabled/default

# Создайте символическую ссылку на вашу конфигурацию
sudo ln -s /etc/nginx/sites-available/farmerbot-local /etc/nginx/sites-enabled/

# Настройте права доступа для Nginx (пользователь www-data) к директории сборки
# Добавьте пользователя www-data в группу вашего пользователя (farmerbot)
sudo usermod -a -G farmerbot www-data
# Выдайте права на выполнение для группы на все родительские директории
chmod g+x /home/farmerbot
chmod g+x /home/farmerbot/projects
chmod g+x /home/farmerbot/projects/farmerbot-web
# Выдайте права на чтение и выполнение для группы на директорию dist и ее содержимое
chmod -R g+rx /home/farmerbot/projects/farmerbot-web/dist
find /home/farmerbot/projects/farmerbot-web/dist -type f -exec chmod g+r {} \;

# Проверьте конфигурацию Nginx
sudo nginx -t

# Если тест прошел успешно, запустите Nginx
sudo systemctl start nginx
# Включите автозапуск Nginx, если хотите (но он будет работать локально)
# sudo systemctl enable nginx

# Проверьте, что Nginx слушает порт 8081
sudo ss -tulpn | grep 8081
# Должна быть строка с LISTEN на 127.0.0.1:8081 и/или [::1]:8081
```

### 1.3. Настройка SSH-ключа и Обратного Туннеля (autossh)

Туннель позволит VPS "видеть" Nginx, запущенный на Pi на порту 8081, как будто он запущен на порту 8080 самого VPS.

```bash
# Убедитесь, что вы под пользователем farmerbot

# Сгенерируйте SSH-ключ, если его еще нет (нажимайте Enter на все вопросы)
ssh-keygen -t rsa -b 4096

# Скопируйте ваш ПУБЛИЧНЫЙ ключ
cat ~/.ssh/id_rsa.pub
# Выделите и скопируйте весь вывод (начинается с ssh-rsa...)

# Подключитесь к вашему VPS по SSH (как root)
ssh root@<IP_АДРЕС_ВАШЕГО_VPS>

# На VPS: Откройте файл authorized_keys (он будет создан, если не существует)
nano ~/.ssh/authorized_keys

# На VPS: Вставьте скопированный ПУБЛИЧНЫЙ ключ с Raspberry Pi в этот файл.
# Если файл не пустой, вставьте ключ на новой строке.
# Сохраните (Ctrl+O, Enter) и закройте (Ctrl+X).

# На VPS: Установите правильные права доступа
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys

# На VPS: Отключитесь от VPS
exit

# Вернитесь на Raspberry Pi

# Проверьте SSH-соединение с VPS без пароля (должно сработать сразу)
ssh root@<IP_АДРЕС_ВАШЕГО_VPS> 'echo "SSH connection successful!"'
# Если запросит подтвердить ключ хоста, введите 'yes'.
# Если запросит пароль, что-то пошло не так с копированием ключа или правами на VPS.

# Установите autossh, если еще не установлен
sudo apt update
sudo apt install autossh -y

# Создайте файл systemd-сервиса для туннеля
sudo nano /etc/systemd/system/farmerbot-tunnel.service
```

Вставьте следующее содержимое (**без комментариев на русском внутри!**):

```ini
[Unit]
Description=FarmerBot Reverse SSH Tunnel Service
# Запускать после поднятия сети и старта локального Nginx
After=network-online.target nginx.service
Wants=network-online.target

[Service]
# Запускать от имени пользователя farmerbot
User=farmerbot
# Укажите путь к приватному ключу, если он не стандартный ~/.ssh/id_rsa
# Environment="AUTOSSH_GATETIME=0"

# Команда autossh:
# -M 0: Не использовать порт мониторинга
# -o *: Опции SSH
# -N: Не выполнять удаленных команд
# -R <VPS_PORT>:<PI_HOST>:<PI_PORT>: Пробросить порт 8080 VPS на localhost:8081 Pi
# root@<IP_АДРЕС_ВАШЕГО_VPS>: Целевой хост и пользователь на VPS
ExecStart=/usr/bin/autossh -M 0 -o "ServerAliveInterval=60" -o "ServerAliveCountMax=3" -o "StrictHostKeyChecking=no" -o "ExitOnForwardFailure=yes" -N -R 8080:localhost:8081 root@<IP_АДРЕС_ВАШЕГО_VPS>

# Перезапуск через 10 секунд при сбое
RestartSec=10
# Всегда перезапускать
Restart=always

[Install]
# Запускать при обычном старте системы
WantedBy=multi-user.target
```

**Обязательно замените `<IP_АДРЕС_ВАШЕГО_VPS>` на реальный IP вашего VPS!** Сохраните (`Ctrl+O`, `Enter`) и закройте (`Ctrl+X`).

```bash
# Перезагрузите конфигурацию systemd
sudo systemctl daemon-reload

# Включите автозапуск сервиса туннеля
sudo systemctl enable farmerbot-tunnel.service

# Запустите сервис туннеля
sudo systemctl start farmerbot-tunnel.service

# Проверьте статус сервиса
sudo systemctl status farmerbot-tunnel.service
# Должен быть 'Active: active (running)'. Проверьте логи на наличие ошибок.
# Журнал можно посмотреть командой: sudo journalctl -u farmerbot-tunnel.service -f
```

---

## Часть 2: Настройка на VPS

### 2.1. Настройка Nginx на VPS (для обслуживания сайта и проксирования)

Этот Nginx будет принимать внешние запросы, получать контент через туннель (порт 8080) и обслуживать сайт по HTTPS.

```bash
# Подключитесь к VPS по SSH (как root)

# Создайте конфигурационный файл для вашего сайта
sudo nano /etc/nginx/sites-available/farmerbot-web
```

Вставьте следующую конфигурацию (замените доменные имена на ваши):

```nginx
server {
    listen 80;
    listen [::]:80;

    # ---> Укажите ВАШЕ реальное доменное имя (включая www, если нужно) <---
    server_name xn----btbka8apjcvl.xn--p1ai www.xn----btbka8apjcvl.xn--p1ai;

    # Эта секция нужна для первоначальной проверки Certbot
    location ~ /.well-known/acme-challenge/ {
        # Можно указать стандартную директорию, если она существует
        root /var/www/html;
        allow all;
    }

    # Certbot добавит сюда редирект на HTTPS после получения сертификата
    location / {
        # Временно можно вернуть ошибку или пустую страницу до настройки HTTPS
        return 404;
    }
}
```

Сохраните (`Ctrl+O`, `Enter`) и закройте (`Ctrl+X`).

```bash
# Удалите символическую ссылку на дефолтный конфиг (если есть)
sudo rm /etc/nginx/sites-enabled/default

# Создайте символическую ссылку на вашу конфигурацию
sudo ln -s /etc/nginx/sites-available/farmerbot-web /etc/nginx/sites-enabled/

# Проверьте конфигурацию Nginx
sudo nginx -t

# Перезагрузите Nginx, чтобы применить изменения
sudo systemctl reload nginx
```

### 2.2. Получение SSL-сертификата Let's Encrypt

```bash
# Запустите Certbot (замените домены на ваши)
sudo certbot --nginx -d xn----btbka8apjcvl.xn--p1ai -d www.xn----btbka8apjcvl.xn--p1ai

# Ответьте на вопросы Certbot:
# - Введите email для уведомлений.
# - Согласитесь с условиями (Agree).
# - Откажитесь от рассылки EFF (No), если не хотите.
# - Выберите '2: Redirect' для автоматического перенаправления HTTP на HTTPS.
```

Certbot должен успешно получить сертификат и автоматически обновить вашу конфигурацию Nginx (`/etc/nginx/sites-available/farmerbot-web`), добавив секцию `listen 443 ssl` и настроив проксирование.

### 2.3. Настройка проксирования в обновленной конфигурации Nginx

Certbot мог не добавить `proxy_pass` или добавить его неправильно. Откройте файл снова и убедитесь, что секция `server` для порта 443 выглядит примерно так:

```bash
sudo nano /etc/nginx/sites-available/farmerbot-web
```

Найдите блок `server`, который начинается с `listen 443 ssl;` и `listen [::]:443 ssl;`. Внутри этого блока должен быть `location /`. Приведите его к следующему виду:

```nginx
    # ... (директивы listen 443, server_name, ssl_certificate и т.д., добавленные Certbot)

    location / {
        # ---> Проксируем все запросы на локальный порт, куда ведет туннель <---
        proxy_pass http://127.0.0.1:8080;

        # Важные заголовки для проксирования
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        # Передаем протокол HTTPS, так как VPS терминирует SSL
        proxy_set_header X-Forwarded-Proto https;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade"; # Для WebSocket
        proxy_read_timeout 86400; # Увеличиваем таймаут
    }

    # ... (остальные настройки SSL от Certbot)
}
```

Сохраните (`Ctrl+O`, `Enter`) и закройте (`Ctrl+X`).

```bash
# Снова проверьте конфигурацию Nginx
sudo nginx -t

# Перезагрузите Nginx для применения финальной конфигурации
sudo systemctl reload nginx
```

---

## Часть 3: Обработка Динамического IP (Замечание)

Поскольку SSH-туннель инициируется с Raspberry Pi (у которого может быть динамический IP) на VPS (у которого статический IP), туннель должен автоматически переподключаться с помощью `autossh` при смене IP-адреса на Pi, если Pi имеет доступ в интернет.

Если вам нужен прямой доступ *к самому Raspberry Pi* извне (например, для SSH без VPS), вам потребуется настроить сервис динамического DNS (DDNS), такой как No-IP или DuckDNS, на Raspberry Pi. Однако для работы веб-интерфейса через описанную схему с туннелем это обычно не требуется.

---

## Часть 4: Проверка и Отладка

1.  **Проверка Доступности:** Откройте ваш домен (`https://фермер-бот.рф` или `https://xn----btbka8apjcvl.xn--p1ai`) в браузере. Должен загрузиться ваш веб-интерфейс FarmerBot. Проверьте работу API через интерфейс (например, вход в систему, просмотр устройств).
2.  **Проверка Туннеля (на Pi):** `sudo systemctl status farmerbot-tunnel.service` (должен быть `active (running)`).
3.  **Проверка Nginx (на Pi):**
    *   Статус: `sudo systemctl status nginx`
    *   Логи ошибок: `sudo tail -n 50 /var/log/nginx/farmerbot-local.error.log`
    *   Логи доступа: `sudo tail -n 50 /var/log/nginx/farmerbot-local.access.log`
4.  **Проверка Nginx (на VPS):**
    *   Статус: `sudo systemctl status nginx`
    *   Логи ошибок: `sudo tail -n 50 /var/log/nginx/error.log`
    *   Логи доступа сайта: `sudo tail -n 50 /var/log/nginx/access.log` (или специфичные для вашего сайта, если Certbot их создал).
5.  **Проверка API Сервера (на Pi):** `pm2 status farmerbot-api` и `pm2 logs farmerbot-api`.
6.  **Консоль Браузера:** Откройте инструменты разработчика (F12) на странице вашего сайта и проверьте вкладку "Консоль" на наличие ошибок JavaScript или сетевых ошибок (например, 404 или 5xx при запросах к `/api`).

---

Теперь ваш веб-интерфейс должен быть доступен публично через VPS по HTTPS, при этом фактически обслуживаясь с вашего Raspberry Pi через защищенный SSH-туннель.