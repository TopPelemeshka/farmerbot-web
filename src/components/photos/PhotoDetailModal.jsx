// src/components/photos/PhotoDetailModal.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import * as api from '../../services/api';
import Spinner from '../Spinner';
import useAuthStore from '../../store/authStore';
import { IconX, IconDownload, IconEdit, IconTrash, IconDeviceFloppy, IconCalendarEvent, IconPhoto, IconFileDescription, IconRulerMeasure, IconCamera, IconTags } from '@tabler/icons-react';

const PhotoDetailModal = ({ photoId, isOpen, onClose, onPhotoDeleted }) => {
  const [photoDetails, setPhotoDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [description, setDescription] = useState('');
  const [isSavingDesc, setIsSavingDesc] = useState(false);

  const user = useAuthStore((state) => state.user);
  const canManage = user?.role === 'admin' || user?.role === 'management';

  const fetchDetails = useCallback(async () => {
    if (!photoId) return;
    setIsLoading(true);
    try {
      const response = await api.getPhotoById(photoId);
      setPhotoDetails(response.data);
      setDescription(response.data.description || '');
    } catch (error) {
      toast.error("Ошибка загрузки деталей фотографии.");
      console.error("Ошибка деталей фото:", error);
      onClose(); // Закрыть модалку при ошибке
    } finally {
      setIsLoading(false);
    }
  }, [photoId, onClose]);

  useEffect(() => {
    if (isOpen) {
      fetchDetails();
    } else {
      // Сброс состояния при закрытии
      setPhotoDetails(null);
      setIsEditingDesc(false);
      setDescription('');
    }
  }, [isOpen, fetchDetails]);

  const handleSaveDescription = async () => {
    if (!canManage || !photoDetails) return;
    setIsSavingDesc(true);
    try {
      await api.updatePhotoDescription(photoDetails.id, description);
      setPhotoDetails(prev => ({ ...prev, description: description }));
      toast.success("Описание обновлено.");
      setIsEditingDesc(false);
    } catch (error) {
      toast.error("Ошибка обновления описания.");
    } finally {
      setIsSavingDesc(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (!canManage || !photoDetails) return;
    if (window.confirm(`Вы уверены, что хотите удалить эту фотографию? ID: ${photoDetails.id}`)) {
      try {
        await api.deletePhoto(photoDetails.id);
        toast.success("Фотография удалена.");
        onPhotoDeleted(photoDetails.id);
        onClose();
      } catch (error) {
        toast.error("Ошибка удаления фотографии.");
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-900 bg-opacity-80 flex items-center justify-center p-4 z-[100] transition-opacity duration-300 ease-in-out">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-white">Детали фотографии</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <IconX size={24} />
          </button>
        </div>

        {isLoading || !photoDetails ? (
          <div className="flex-grow flex justify-center items-center p-10"><Spinner size="h-12 w-12" /></div>
        ) : (
          <div className="flex-grow overflow-y-auto p-3 md:p-5 space-y-4">
            <div className="text-center bg-gray-100 dark:bg-gray-900 p-2 rounded-md max-h-[60vh] overflow-hidden">
              <img 
                src={api.getPhotoMediumUrl(photoDetails.id)} // или getPhotoViewUrl для оригинала
                alt={photoDetails.description || `Фото ${photoDetails.id}`}
                className="max-w-full max-h-[inherit] h-auto mx-auto rounded object-contain"
              />
            </div>

            <div className="text-sm">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5">
                <p><IconCalendarEvent size={16} className="inline mr-1.5 text-primary" /><strong>Дата:</strong> {new Date(photoDetails.timestamp).toLocaleString('ru-RU')}</p>
                <p><IconCamera size={16} className="inline mr-1.5 text-primary" /><strong>Камера:</strong> {photoDetails.device?.name || 'N/A'} ({photoDetails.device?.location || 'N/A'})</p>
                <p><IconPhoto size={16} className="inline mr-1.5 text-primary" /><strong>Файл:</strong> {photoDetails.filename}</p>
                <p><IconRulerMeasure size={16} className="inline mr-1.5 text-primary" /><strong>Разрешение:</strong> {photoDetails.resolution}</p>
                <p><IconTags size={16} className="inline mr-1.5 text-primary" /><strong>Формат:</strong> {photoDetails.format}</p>
                <p><IconFileDescription size={16} className="inline mr-1.5 text-primary" /><strong>Размер:</strong> {(photoDetails.size / (1024*1024)).toFixed(2)} MB</p>
              </div>
              
              <div className="mt-3">
                <strong className="flex items-center"><IconFileDescription size={16} className="inline mr-1.5 text-primary" />Описание:</strong>
                {isEditingDesc ? (
                  <div className="mt-1">
                    <textarea 
                      value={description} 
                      onChange={(e) => setDescription(e.target.value)}
                      rows="3"
                      className="form-textarea w-full text-sm"
                    />
                    <div className="flex justify-end space-x-2 mt-1.5">
                      <button onClick={() => setIsEditingDesc(false)} className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-600 rounded hover:bg-gray-300 dark:hover:bg-gray-500">Отмена</button>
                      <button onClick={handleSaveDescription} disabled={isSavingDesc} className="text-xs px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-70">
                        {isSavingDesc ? <Spinner size="h-3 w-3 inline mr-1" /> : <IconDeviceFloppy size={14} className="inline mr-1"/>} Сохранить
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between mt-0.5">
                    <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words flex-grow pr-2">{description || <span className="italic text-gray-400 dark:text-gray-500">Нет описания</span>}</p>
                    {canManage && 
                      <button onClick={() => setIsEditingDesc(true)} className="text-yellow-500 hover:text-yellow-600 p-0.5 rounded" title="Редактировать описание">
                        <IconEdit size={16}/>
                      </button>
                    }
                  </div>
                )}
              </div>
                {photoDetails.metadata && Object.keys(photoDetails.metadata).length > 0 && (
                     <details className="mt-3 text-xs">
                        <summary className="cursor-pointer text-gray-500 dark:text-gray-400 hover:text-primary">Дополнительные метаданные</summary>
                        <pre className="mt-1 bg-gray-100 dark:bg-gray-700 p-2 rounded text-gray-600 dark:text-gray-300 overflow-x-auto text-[10px] leading-tight">
                           {JSON.stringify(photoDetails.metadata, null, 2)}
                        </pre>
                    </details>
                )}
            </div>
          </div>
        )}

        <div className="p-3 md:p-4 border-t dark:border-gray-700 flex flex-col sm:flex-row justify-end items-center space-y-2 sm:space-y-0 sm:space-x-3">
           {photoDetails && (
              <a 
                href={api.getPhotoViewUrl(photoDetails.id)} 
                target="_blank" 
                rel="noopener noreferrer"
                download={photoDetails.filename} // Предлагает имя файла для скачивания
                className="w-full sm:w-auto text-center px-4 py-2 text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-md flex items-center justify-center"
              >
                <IconDownload size={16} className="mr-1.5"/> Скачать оригинал
              </a>
           )}
           {canManage && photoDetails && (
              <button 
                onClick={handleDeletePhoto}
                className="w-full sm:w-auto px-4 py-2 text-sm font-medium text-white bg-red-500 hover:bg-red-600 rounded-md flex items-center justify-center"
              >
                <IconTrash size={16} className="mr-1.5"/> Удалить фото
              </button>
           )}
        </div>
      </div>
    </div>
  );
};

export default PhotoDetailModal;