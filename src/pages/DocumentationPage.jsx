import React from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function DocumentationPage() {
  return (
    <div className="w-screen min-h-screen flex flex-col bg-gray-50">
      <Header />
      <div className="my-container flex-1 py-6 text-gray-800">
        <h2 className="text-2xl font-bold mb-4">Документация</h2>
        <p className="mb-2">
          Добро пожаловать в документацию по проекту <strong>ФермерБот</strong>.
          Здесь вы найдёте информацию о том, как пользоваться веб-интерфейсом,
          настраивать устройства и работать с API.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">1. Вход в систему</h3>
        <p className="mb-4">
          Для входа в систему вам понадобится действующий API-ключ. Введите его на странице авторизации, после чего вы попадёте в личный кабинет.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">2. Главная страница</h3>
        <p className="mb-4">
          На главной странице отображаются основные панели:
          <ul className="list-disc list-inside pl-4">
            <li>Количество устройств (активные / всего)</li>
            <li>Сводка по статистике (температура, влажность, CO2)</li>
            <li>Суммарные данные по поливу, освещению, вентиляции</li>
          </ul>
          Нажмите на соответствующие панели, чтобы перейти к подробной информации.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">3. Управление устройствами</h3>
        <p className="mb-4">
          В разделе <strong>Девайсы</strong> (или /devices) вы можете:
          <ul className="list-disc list-inside pl-4">
            <li>Просматривать список устройств</li>
            <li>Добавлять новые (тип, модуль, порт, локация, и т.д.)</li>
            <li>Активировать / деактивировать / удалять устройства</li>
            <li>Настраивать расписания сенсоров (периодичность)</li>
          </ul>
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">4. Статистика</h3>
        <p className="mb-4">
          В разделе <strong>Статистика</strong> (/statistics) вы можете выбрать диапазон дат и параметр группировки (минуты, часы, дни). Результаты визуализируются графиками. Также доступен экспорт в Excel.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">5. Полив, Освещение и Вентиляция</h3>
        <p className="mb-4">
          В соответствующих разделах (/irrigation, /lighting, /ventilation) можно управлять расписаниями для устройств каждого типа. 
          Например, для полива выбрать периодический или интервальный режим, указать объёмы воды, а для освещения — временные промежутки и мощность, и т.д.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">6. Управление ключами (Админ)</h3>
        <p className="mb-4">
          Пользователи с ролью <strong>admin</strong> могут заходить в раздел /keys и создавать новые ключи, удалять и изменять роли.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">7. Фото</h3>
        <p className="mb-4">
          На странице /photos отображаются снимки, сделанные камерами. Можно посмотреть информацию об их времени и устройстве.
        </p>

        <h3 className="text-xl font-semibold mt-4 mb-2">8. API</h3>
        <p className="mb-4">
          Проект предоставляет REST API. Запросы выполняются к endpoint’ам <code>/api/devices</code>, <code>/api/statistics</code> и т.д.  
          В большинстве случаев для аутентификации достаточно передавать заголовок <code>x-api-key</code> с вашим ключом.
        </p>

        <p className="mt-6">
          При возникновении проблем или вопросов обратитесь к разработчикам или смотрите расширенную документацию.
        </p>
      </div>
      <Footer />
    </div>
  );
}
