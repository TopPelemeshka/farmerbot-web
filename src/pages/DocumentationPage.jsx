// src/pages/DocumentationPage.jsx
import React from 'react';
import { IconBook, IconExternalLink, IconInfoCircle, IconUsers, IconSettings, IconLockAccess } from '@tabler/icons-react';

const DocumentationPage = () => {
  // Теперь ссылка указывает на наш BFF, который сделает редирект
  const bffApiDocsRedirectUrl = `/proxy/api-docs-redirect`; 

  return (
    <div className="p-6 space-y-8">
      <h1 className="text-3xl font-semibold text-gray-800 dark:text-white mb-6 flex items-center">
        <IconBook size={30} className="mr-3 text-primary" /> Документация
      </h1>

      <section className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
          <IconInfoCircle size={24} className="mr-2 text-primary" /> Об этом приложении
        </h2>
        <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
          Добро пожаловать в веб-интерфейс системы "ФермерБот"! Это приложение предназначено для удобного управления и мониторинга
          вашим FarmerBot API сервером.
        </p>
        <p className="text-gray-600 dark:text-gray-300 leading-relaxed mt-2">
          <strong>Архитектура:</strong> Веб-интерфейс взаимодействует не напрямую с основным FarmerBot API, а через специальный
          промежуточный сервер-посредник (BFF - Backend For Frontend). BFF обеспечивает дополнительный уровень безопасности,
          управляет аутентификацией пользователей (JWT) и инкапсулирует логику использования API-ключей для доступа к основному API.
          Это означает, что ваши API-ключи основного FarmerBot API не хранятся и не передаются в браузер.
        </p>
      </section>

      <section className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
          <IconUsers size={24} className="mr-2 text-primary" /> Как пользоваться: Роли и возможности
        </h2>
        <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          Доступ к различным функциям веб-интерфейса определяется ролью вашего пользователя:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 dark:text-gray-300">
          <li>
            <strong>Пользователь (read_only):</strong>
            <ul className="list-circle list-inside ml-4 text-sm">
              <li>Просмотр списка устройств, их деталей, статусов и истории.</li>
              <li>Просмотр списка сценариев и их деталей.</li>
              <li>Просмотр фотогалереи и статистики сенсоров.</li>
              <li>Просмотр системной информации (модули, интерфейсы, порты, веб-камеры, расписания).</li>
              <li>Не может создавать, редактировать или удалять сущности, отправлять команды.</li>
            </ul>
          </li>
          <li>
            <strong>Управляющий (management):</strong>
            <ul className="list-circle list-inside ml-4 text-sm">
              <li>Все возможности роли "Пользователь".</li>
              <li>Создание, редактирование, активация/деактивация, удаление устройств.</li>
              <li>Отправка команд устройствам.</li>
              <li>Создание, редактирование, активация/деактивация, удаление сценариев.</li>
              <li>Управление фотографиями (удаление, редактирование описаний).</li>
              <li>Управление хранилищем фотографий (очистка, просмотр настроек).</li>
              <li>Создание и удаление расписаний для устройств.</li>
              <li><strong className="font-semibold text-yellow-600 dark:text-yellow-400">Не имеет доступа</strong> к управлению API-ключами, пользователями системы, просмотру логов сервера и глобальным настройкам хранения данных.</li>
            </ul>
          </li>
          <li>
            <strong>Администратор (admin):</strong>
            <ul className="list-circle list-inside ml-4 text-sm">
              <li>Все возможности роли "Управляющий".</li>
              <li>Полный доступ ко всем разделам администрирования:
                <ul className="list-disc list-inside ml-4 text-xs">
                    <li>Управление API-ключами основного FarmerBot API (через BFF).</li>
                    <li>Управление пользователями веб-интерфейса (создание, роли, пароли).</li>
                    <li>Просмотр журналов сервера FarmerBot API (через BFF).</li>
                    <li>Просмотр и управление системными уведомлениями.</li>
                    <li>Управление глобальными настройками системы (например, сроки хранения данных).</li>
                </ul>
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <section className="bg-white dark:bg-gray-800 shadow-lg rounded-lg p-6">
        <h2 className="text-2xl font-semibold text-gray-700 dark:text-gray-200 mb-3 flex items-center">
          <IconExternalLink size={24} className="mr-2 text-primary" /> Документация основного API
        </h2>
        <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
          Полная интерактивная документация (Swagger UI) для основного сервера FarmerBot API доступна по следующей ссылке.
          При переходе по ней вы будете перенаправлены на актуальный адрес документации.
        </p>
        <a 
          href={bffApiDocsRedirectUrl} // Используем URL к BFF
          target="_blank" 
          rel="noopener noreferrer"
          className="mt-2 inline-block text-primary hover:text-primary-dark dark:text-primary-light dark:hover:text-primary-darker font-medium underline break-all"
        >
          Открыть документацию FarmerBot API <IconExternalLink size={16} className="inline-block ml-1" />
        </a>
        <p className="text-sm text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/30 p-3 rounded-md mt-3 leading-relaxed">
          <IconInfoCircle size={18} className="inline-block mr-1.5 align-text-bottom"/>
          <strong>Важно:</strong> Данный веб-интерфейс работает через BFF (Backend For Frontend). Прямое взаимодействие из браузера с основным FarmerBot API 
          не требуется и не предполагается для обычного использования этого веб-приложения. Все запросы отсюда идут через BFF.
        </p>
      </section>
    </div>
  );
};

export default DocumentationPage;