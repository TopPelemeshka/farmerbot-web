// src/pages/DocumentationPage.jsx
import React from 'react';
import { Link as RouterLink } from 'react-router-dom'; // Для внутренних ссылок
import { IconBook, IconExternalLink, IconInfoCircle, IconUsers, IconSettings, IconLockAccess, IconDeviceDesktopCog, IconScript, IconPhoto, IconChartLine, IconListCheck, IconAlertTriangle, IconTerminal2, IconKey } from '@tabler/icons-react';

const DocumentationPage = () => {
  const bffApiDocsRedirectUrl = `/proxy/api-docs-redirect`; 

  const Section = ({ title, icon: IconComponent, children }) => (
    <section className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6 mb-8">
      <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-4 pb-2 border-b border-gray-200 dark:border-gray-700 flex items-center">
        {IconComponent && <IconComponent size={26} className="mr-3 text-primary" />}
        {title}
      </h2>
      <div className="space-y-3 text-gray-600 dark:text-gray-300 leading-relaxed">
        {children}
      </div>
    </section>
  );

  const SubSection = ({ title, children }) => (
    <div className="mt-4">
      <h3 className="text-xl font-medium text-gray-700 dark:text-gray-200 mb-2">{title}</h3>
      <div className="pl-2 text-sm space-y-2 border-l-2 border-gray-200 dark:border-gray-600">
        {children}
      </div>
    </div>
  );

  const ListItem = ({ children }) => (
    <li className="flex">
      <IconListCheck size={18} className="mr-2 mt-1 text-green-500 flex-shrink-0" />
      <span>{children}</span>
    </li>
  );

  return (
    <div className="p-4 md:p-6">
      <h1 className="text-3xl md:text-4xl font-bold text-gray-800 dark:text-white mb-8 flex items-center">
        <IconBook size={36} className="mr-4 text-primary" /> Документация Пользователя
      </h1>

      <Section title="Об этом приложении" icon={IconInfoCircle}>
        <p>
          Добро пожаловать в веб-интерфейс системы "ФермерБот"! Это приложение разработано для удобного и централизованного
          управления всеми аспектами вашего сервера FarmerBot API. Через этот интерфейс вы можете отслеживать состояние
          подключенных устройств, автоматизировать процессы с помощью сценариев, просматривать данные и многое другое.
        </p>
        <p>
          <strong>Ключевая особенность архитектуры:</strong> Данный веб-интерфейс взаимодействует с вашим основным сервером FarmerBot API 
          не напрямую, а через специализированный сервер-посредник, называемый **BFF (Backend For Frontend)**.
        </p>
        <ul className="list-disc list-inside space-y-1 text-sm mt-2 pl-4">
          <li>BFF обеспечивает дополнительный уровень безопасности.</li>
          <li>Он управляет аутентификацией пользователей веб-интерфейса (через логин/пароль и JWT).</li>
          <li>BFF безопасно хранит и использует API-ключи для взаимодействия с основным FarmerBot API, избавляя от необходимости передавать их в браузер.</li>
        </ul>
      </Section>

      <Section title="Как пользоваться: Основные разделы" icon={IconTerminal2}>
        <SubSection title="Панель управления (Главная)">
          <p>Начальная страница, предоставляющая общий обзор состояния системы (в перспективе будет содержать ключевые виджеты и сводную информацию).</p>
        </SubSection>
        <SubSection title="Устройства">
          <p>
            Центральный раздел для управления всем оборудованием, подключенным к FarmerBot API.
            Позволяет <RouterLink to="/devices" className="text-primary hover:underline">просматривать список устройств</RouterLink>, 
            их текущие статусы, детальную информацию, историю операций. Вы можете добавлять новые устройства, 
            редактировать существующие, а также активировать или деактивировать их.
          </p>
          <p className="text-xs mt-1">
            Для устройств типа "камера" доступен просмотр сделанных фотографий прямо со страницы деталей устройства.
            Настройки индивидуальных интервалов опроса статуса и данных также задаются здесь.
          </p>
        </SubSection>
        <SubSection title="Сценарии">
          <p>
            Мощный инструмент для автоматизации. <RouterLink to="/scenarios" className="text-primary hover:underline">Создавайте сложные сценарии</RouterLink> с
            различными условиями срабатывания (по данным с датчиков, по времени, по интервалам, с логикой И/ИЛИ)
            и последовательностями действий (отправка команд устройствам, установка задержек).
          </p>
        </SubSection>
        <SubSection title="Фотографии">
          <p>
            <RouterLink to="/photos" className="text-primary hover:underline">Просмотр всех фотографий</RouterLink>, сделанных камерами системы. 
            Включает фильтрацию по камере и дате, сортировку, а также просмотр метаданных каждого снимка.
          </p>
        </SubSection>
        <SubSection title="Статистика">
          <p>
            <RouterLink to="/statistics" className="text-primary hover:underline">Анализируйте данные с сенсоров</RouterLink> за выбранные периоды.
            Система позволяет агрегировать показания (например, средняя температура, влажность) и отображать их на графиках
            с группировкой по минутам, часам или дням.
          </p>
        </SubSection>
        <SubSection title="Система (Информационные разделы)">
          <p>Эти разделы предоставляют справочную информацию о конфигурации FarmerBot API:</p>
          <ul className="list-disc list-inside space-y-1 text-sm mt-1 pl-4">
            <li><RouterLink to="/system/modules" className="text-primary hover:underline">Модули устройств</RouterLink>: Список всех доступных программных модулей, их описание и поддерживаемые команды.</li>
            <li><RouterLink to="/system/interfaces" className="text-primary hover:underline">Интерфейсы</RouterLink>: Описание поддерживаемых физических интерфейсов (USB, COM, GPIO и т.д.) и их конфигурационных полей.</li>
            <li><RouterLink to="/system/ports" className="text-primary hover:underline">Порты</RouterLink>: Информация о доступных и занятых системных портах (COM, USB-устройства и т.д.).</li>
            <li><RouterLink to="/system/webcams" className="text-primary hover:underline">Веб-камеры</RouterLink>: Список обнаруженных в системе USB веб-камер, их статус и возможности.</li>
          </ul>
        </SubSection>
      </Section>

      <Section title="Роли пользователей и уровни доступа" icon={IconUsers}>
        <p className="mb-2">
          В веб-интерфейсе FarmerBot предусмотрено несколько ролей пользователей, каждая из которых имеет свой набор разрешений.
          Ваша роль определяется администратором системы при создании учетной записи.
        </p>
        <SubSection title="Пользователь (read_only)">
          <p>Эта роль предназначена для мониторинга системы. Пользователи с этой ролью могут:</p>
          <ul className="mt-1 space-y-1">
            <ListItem>Просматривать список всех устройств, их детальную информацию, актуальные статусы и историю операций.</ListItem>
            <ListItem>Просматривать список сценариев автоматизации и их конфигурацию.</ListItem>
            <ListItem>Просматривать галерею фотографий и данные статистики сенсоров.</ListItem>
            <ListItem>Получать доступ к системной информации (модули, интерфейсы, порты, веб-камеры).</ListItem>
          </ul>
          <p className="mt-2 font-semibold text-sm">Не могут: создавать, изменять или удалять какие-либо данные или конфигурации, отправлять команды устройствам.</p>
        </SubSection>
        <SubSection title="Управляющий (management)">
          <p>Эта роль позволяет активно управлять устройствами и автоматизацией. Включает все возможности роли "Пользователь", а также:</p>
           <ul className="mt-1 space-y-1">
            <ListItem>Полное управление устройствами: создание, редактирование (включая интервалы опроса), активация/деактивация, удаление.</ListItem>
            <ListItem>Отправка команд любым активным устройствам.</ListItem>
            <ListItem>Полное управление сценариями: создание, редактирование, активация/деактивация, удаление.</ListItem>
            <ListItem>Управление фотографиями: удаление отдельных снимков, редактирование их описаний.</ListItem>
            <ListItem>Доступ к странице "Хранилище Фото" для просмотра статистики и настроек (но <strong className="text-red-600 dark:text-red-400">не может изменять</strong> настройки и запускать ручную очистку).</ListItem>
            <ListItem>Доступ к странице "Настройки Системы" для просмотра конфигурации хранения данных и движка (но <strong className="text-red-600 dark:text-red-400">не может изменять</strong> эти настройки).</ListItem>
          </ul>
          <p className="mt-2 font-semibold text-sm">Не могут: управлять API-ключами, пользователями системы, просматривать серверные журналы.</p>
        </SubSection>
        <SubSection title="Администратор (admin)">
          <p>Эта роль предоставляет полный доступ ко всем функциям веб-интерфейса и системы. Включает все возможности роли "Управляющий", а также эксклюзивный доступ к разделам администрирования:</p>
           <ul className="mt-1 space-y-1">
            <ListItem><RouterLink to="/admin/keys" className="text-primary hover:underline">Управление API-ключами</RouterLink>: Создание, редактирование (роль, описание), включение/отключение и удаление API-ключей, используемых BFF для связи с основным FarmerBot API.</ListItem>
            <ListItem><RouterLink to="/admin/users" className="text-primary hover:underline">Управление Пользователями</RouterLink>: Создание, редактирование (роль, статус активности), смена пароля и удаление учетных записей пользователей веб-интерфейса.</ListItem>
            <ListItem><RouterLink to="/admin/logs" className="text-primary hover:underline">Просмотр Журналов Сервера</RouterLink>: Доступ к логам сервера FarmerBot API с возможностью фильтрации по дате и уровню.</ListItem>
            <ListItem><RouterLink to="/admin/notifications" className="text-primary hover:underline">Управление Уведомлениями</RouterLink>: Просмотр системных уведомлений, отметка их как прочитанных, удаление.</ListItem>
            <ListItem><RouterLink to="/admin/settings" className="text-primary hover:underline">Настройки Системы</RouterLink>: Изменение глобальных параметров, таких как сроки хранения исторических данных и настройки движка сценариев/опроса.</ListItem>
            <ListItem><RouterLink to="/admin/storage" className="text-primary hover:underline">Полное управление Хранилищем Фото</RouterLink>: Включая изменение настроек и запуск ручной очистки.</ListItem>
          </ul>
        </SubSection>
      </Section>

      <Section title="Документация основного FarmerBot API" icon={IconExternalLink}>
        <p>
          Для разработчиков и продвинутых пользователей, желающих глубже понять возможности серверной части,
          доступна полная интерактивная документация (Swagger UI) основного FarmerBot API.
        </p>
        <p className="mt-2">
          Ссылка для доступа (откроется в новой вкладке):
        </p>
        <a 
          href={bffApiDocsRedirectUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="mt-1 inline-block bg-primary hover:bg-primary-dark text-white font-medium py-2 px-4 rounded-md transition-colors text-sm"
        >
          Открыть Swagger UI для FarmerBot API <IconExternalLink size={16} className="inline-block ml-1.5 mb-0.5" />
        </a>
        <div className="mt-4 p-3 bg-yellow-50 dark:bg-gray-700 border-l-4 border-yellow-400 dark:border-yellow-500 text-yellow-700 dark:text-yellow-200 text-sm">
          <div className="flex">
            <div className="flex-shrink-0">
              <IconAlertTriangle className="h-5 w-5 text-yellow-500 dark:text-yellow-300" aria-hidden="true" />
            </div>
            <div className="ml-3">
              <p>
                <strong>Обратите внимание:</strong> Данный веб-интерфейс работает через BFF. 
                Прямое взаимодействие из вашего браузера с Swagger UI основного API может быть ограничено настройками CORS сервера API
                или требовать ручного добавления `x-api-key` в заголовки запросов внутри Swagger UI.
                Для обычного использования этого веб-приложения прямой доступ к Swagger UI API не требуется.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Устранение Неполадок" icon={IconAlertTriangle}>
        <ul className="list-disc list-inside space-y-1 text-sm">
            <li><strong>Ошибка "Too Many Requests (429)":</strong> Если вы видите эту ошибку, возможно, вы слишком часто обновляли страницы или выполняли много запросов. Подождите некоторое время (обычно до 15 минут) и попробуйте снова. Администратор системы может настроить лимиты запросов на BFF сервере.</li>
            <li><strong>Не загружаются данные или фотографии:</strong> Проверьте консоль разработчика в браузере (F12) на наличие ошибок. Возможные причины: проблемы с сетевым подключением к BFF, ошибки на стороне BFF или основного API, проблемы со смешанным контентом (HTTP/HTTPS).</li>
            <li><strong>Некорректное отображение статусов устройств:</strong> Попробуйте обновить статус устройства вручную на его детальной странице или статус всех устройств на странице списка.</li>
            <li><strong>Проблемы с входом:</strong> Убедитесь, что вы правильно вводите логин и пароль. Если проблема сохраняется, обратитесь к администратору.</li>
        </ul>
        <p className="mt-3">
            При возникновении других проблем, рекомендуется проверить логи BFF сервера и основного FarmerBot API сервера для получения более детальной информации.
        </p>
      </Section>

    </div>
  );
};

export default DocumentationPage;