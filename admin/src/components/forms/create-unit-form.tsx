'use client';

import { useState } from 'react';
import { adminJson } from '@/lib/client-api';

export function CreateUnitForm() {
  const [error, setError] = useState('');

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        setError('');
        const res = await adminJson('/admin/units', {
          titleCyrillic: formData.get('titleCyrillic'),
          titleLatin: formData.get('titleLatin'),
          titleTranslationRu: formData.get('titleTranslationRu'),
          titleTranslationEn: formData.get('titleTranslationEn'),
        });
        if (!res.ok) {
          setError(res.message || 'Failed to create unit');
          return;
        }
        window.location.reload();
      }}
      className="flex gap-2 flex-wrap"
    >
      <input
        name="titleCyrillic"
        placeholder="Cyrillic"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="titleLatin"
        placeholder="Latin"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="titleTranslationRu"
        placeholder="Translation RU"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="titleTranslationEn"
        placeholder="Translation EN"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
        Add Unit
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}
