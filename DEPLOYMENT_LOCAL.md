# Локальное развертывание Веб-интерфейса FarmerBot (Доступ в Локальной Сети)

Эта инструкция описывает, как развернуть веб-интерфейс FarmerBot так, чтобы он был доступен с других устройств в вашей локальной сети (например, с компьютера или телефона, подключенного к тому же Wi-Fi роутеру, что и Raspberry Pi).

**Предпосылки:**

1.  FarmerBot API установлен, настроен (включая HTTPS с самоподписанным сертификатом, если используется) и **запущен** на Raspberry Pi (или Linux-сервере) согласно `Setup_FarmerBot-API.md`. API должен быть доступен локально (например, `https://localhost:3000`).
2.  На Raspberry Pi установлены `git`, `node`, `npm`, `nginx`.
3.  Вы знаете IP-адрес вашего Raspberry Pi в локальной сети.

---

## Шаг 1: Сборка Веб-интерфейса

```bash
# Войдите под пользователем, от имени которого работает API (например, farmerbot)
# cd ~/projects/farmerbot-web # Перейдите в директорию проекта, если еще не там

# Установите зависимости (если не делали ранее)
# npm install

# Настройте переменные окружения для сборки
cp .env.example .env
nano .env
```

**Важно:** В файле `.env` убедитесь, что `VITE_API_BASE_URL` указывает на относительный путь `/api`. Nginx на Pi сам будет проксировать эти запросы к локальному API-серверу.

```dotenv
# Пример содержимого .env
VITE_API_BASE_URL=/api
# Другие переменные (если есть)
```

Сохраните файл (`Ctrl+O`, `Enter`) и выйдите (`Ctrl+X`).

```bash
# Соберите приложение для продакшена
npm run build
```

Файлы сборки появятся в директории `dist`.

## Шаг 2: Настройка Nginx на Raspberry Pi

Этот Nginx будет слушать порт 80 на IP-адресе Raspberry Pi, доступном в локальной сети, и отдавать собранное веб-приложение.

```bash
# Создайте конфигурационный файл Nginx для веб-интерфейса
sudo nano /etc/nginx/sites-available/farmerbot-local-web
```

Вставьте следующую конфигурацию (замените `/home/farmerbot` на путь к домашней директории вашего пользователя):

```nginx
server {
    # Слушаем порт 80 на всех доступных IP-адресах Pi
    listen 80 default_server;
    listen [::]:80 default_server;

    # Можно указать IP-адрес Pi или оставить _ (любое имя хоста)
    server_name _;

    # Путь к собранному веб-интерфейсу
    root /home/farmerbot/projects/farmerbot-web/dist;
    index index.html index.htm;

    # Настройка для статических файлов React-приложения (поддержка React Router)
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Проксирование API запросов на локальный API сервер FarmerBot
    location /api/ {
        # Замените на URL вашего API: https если есть сертификат, http если нет
        proxy_pass https://localhost:3000; # <--- URL вашего API на Pi

        # Если API использует HTTPS с самоподписанным сертификатом:
        proxy_ssl_server_name on;
        proxy_ssl_verify off; # Отключаем проверку самоподписанного сертификата

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        # Устанавливаем http, т.к. Nginx слушает порт 80
        proxy_set_header X-Forwarded-Proto http;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }

    # Логи (опционально)
    access_log /var/log/nginx/farmerbot-local-web.access.log;
    error_log /var/log/nginx/farmerbot-local-web.error.log;
}
```

Сохраните (`Ctrl+O`, `Enter`) и закройте (`Ctrl+X`).

```bash
# Удалите символическую ссылку на дефолтный конфиг (если она есть)
sudo rm /etc/nginx/sites-enabled/default

# Создайте символическую ссылку на вашу конфигурацию
sudo ln -s /etc/nginx/sites-available/farmerbot-local-web /etc/nginx/sites-enabled/

# Проверьте конфигурацию Nginx
sudo nginx -t
```

## Шаг 3: Настройка Прав Доступа

Нужно разрешить пользователю `www-data` (от имени которого работает Nginx) читать файлы собранного веб-приложения.

```bash
# Добавьте пользователя www-data в группу вашего пользователя (например, farmerbot)
sudo usermod -a -G farmerbot www-data

# Выдайте права на выполнение для группы на все родительские директории
chmod g+x /home/farmerbot
chmod g+x /home/farmerbot/projects
chmod g+x /home/farmerbot/projects/farmerbot-web

# Выдайте права на чтение и выполнение для группы на директорию dist и ее содержимое
chmod -R g+rx /home/farmerbot/projects/farmerbot-web/dist
find /home/farmerbot/projects/farmerbot-web/dist -type f -exec chmod g+r {} \;
```

## Шаг 4: Запуск Nginx

```bash
# Перезапустите Nginx, чтобы применить изменения и права
sudo systemctl restart nginx

# Включите автозапуск Nginx при старте системы
sudo systemctl enable nginx

# Проверьте статус Nginx
sudo systemctl status nginx
```

## Шаг 5: Доступ к Веб-интерфейсу

1.  **Узнайте IP-адрес** вашего Raspberry Pi в локальной сети:
    ```bash
    hostname -I
    ```
    (Обычно это адрес вида `192.168.X.Y` или `10.X.X.X`)

2.  На **другом устройстве** (компьютер, телефон), подключенном к той же сети, откройте веб-браузер.

3.  Введите в адресную строку: `http://<IP_АДРЕС_ВАШЕГО_RASPBERRY_PI>` (замените `<IP_АДРЕС_ВАШЕГО_RASPBERRY_PI>` на адрес, полученный на шаге 1).

4.  Должен загрузиться веб-интерфейс FarmerBot. Вы можете войти в систему и взаимодействовать с API.

## Шаг 6 (Опционально): Настройка HTTPS с Самоподписанным Сертификатом

Если вы хотите, чтобы трафик между вашим браузером и Nginx на Pi в локальной сети также был зашифрован (рекомендуется, если в сети могут быть недоверенные устройства):

1.  **Сгенерируйте самоподписанный сертификат** на Raspberry Pi, как описано в **разделе 4.5** инструкции `Setup_FarmerBot-API.md` ("Настройка HTTPS с самоподписанным сертификатом"). Поместите файлы `server.key` и `server.crt` в директорию `/etc/ssl/private/` или `/etc/nginx/ssl/` (предварительно создав её).
2.  **Отредактируйте конфигурацию Nginx** (`/etc/nginx/sites-available/farmerbot-local-web`):
    *   Замените `listen 80;` на `listen 443 ssl;` (и `listen [::]:443 ssl;`).
    *   Добавьте строки с путями к вашему сертификату и ключу:
        ```nginx
        ssl_certificate /etc/nginx/ssl/server.crt; # Путь к вашему сертификату
        ssl_certificate_key /etc/nginx/ssl/server.key; # Путь к вашему ключу
        # Можно добавить стандартные параметры SSL:
        # include /etc/letsencrypt/options-ssl-nginx.conf; # Если есть от certbot
        # ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;  # Если есть от certbot
        ```
    *   В секции `location /api/ { ... }` измените `proxy_set_header X-Forwarded-Proto http;` на `proxy_set_header X-Forwarded-Proto https;`.
3.  **Проверьте и перезапустите Nginx:** `sudo nginx -t` и `sudo systemctl restart nginx`.
4.  **Доступ:** Теперь используйте `https://<IP_АДРЕС_ВАШЕГО_RASPBERRY_PI>` в браузере. Браузер выдаст **предупреждение о безопасности** (т.к. сертификат самоподписанный). Вам нужно будет вручную добавить исключение безопасности, чтобы продолжить.