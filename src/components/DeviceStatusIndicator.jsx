// src/pages/devices/components/DeviceStatusIndicator.jsx
import React from 'react';
import {
  IconPointFilled,
  IconCircleCheckFilled,
  IconAlertTriangleFilled,
  IconClockExclamation,
  IconRefresh, // Для состояния загрузки (простой спиннер)
} from '@tabler/icons-react';
import Spinner from './Spinner.jsx'; // Предполагаем, что Spinner.jsx находится в src/components

const DeviceStatusIndicator = ({ statusInfo, onRefresh }) => {
  if (!statusInfo) {
    statusInfo = { state: 'idle', message: 'Статус не проверялся' };
  }

  const { state, message, timestamp } = statusInfo;

  let icon;
  let title = message || '';
  if (timestamp) {
    title += ` (Обновлено: ${new Date(timestamp).toLocaleString('ru-RU')})`;
  }

  switch (state) {
    case 'loading':
      icon = <Spinner size="h-5 w-5" color="text-yellow-500" />;
      title = message || 'Проверка статуса...';
      break;
    case 'success':
      icon = <IconCircleCheckFilled size={20} className="text-green-500" />;
      title = message || 'Устройство доступно и отвечает';
      break;
    case 'error_command':
    case 'error_data':
      icon = <IconAlertTriangleFilled size={20} className="text-red-500" />;
      break;
    case 'error_timeout':
    case 'error_api':
      icon = <IconClockExclamation size={20} className="text-yellow-500" />;
      break;
    case 'idle':
    default:
      icon = <IconPointFilled size={20} className="text-gray-400" />;
      break;
  }

  return (
    <div className="flex items-center" title={title}>
      {icon}
      {onRefresh && state !== 'loading' && (
        <button
            onClick={onRefresh}
            className="ml-1 p-0.5 text-gray-500 hover:text-blue-600"
            title="Проверить статус этого устройства"
        >
            <IconRefresh size={16} />
        </button>
      )}
    </div>
  );
};

export default DeviceStatusIndicator;