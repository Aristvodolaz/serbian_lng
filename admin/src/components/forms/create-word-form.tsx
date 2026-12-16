'use client';

import { useState } from 'react';
import { adminJson } from '@/lib/client-api';

export function CreateWordForm() {
  const [error, setError] = useState('');

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        const imageUrl = String(formData.get('imageUrl') || '').trim();
        const audioUrl = String(formData.get('audioUrl') || '').trim();
        setError('');
        const res = await adminJson('/admin/words', {
          cyrillic: formData.get('cyrillic'),
          latin: formData.get('latin'),
          translationRu: formData.get('translationRu'),
          translationEn: formData.get('translationEn'),
          ...(imageUrl && { imageUrl }),
          ...(audioUrl && { audioUrl }),
        });
        if (!res.ok) {
          setError(res.message || 'Failed to create word');
          return;
        }
        window.location.reload();
      }}
      className="flex gap-2"
    >
      <input
        name="cyrillic"
        placeholder="Cyrillic"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="latin"
        placeholder="Latin"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="translationRu"
        placeholder="Translation RU"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="translationEn"
        placeholder="Translation EN"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="imageUrl"
        placeholder="Image URL"
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <input
        name="audioUrl"
        placeholder="Audio URL"
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
        Add Word
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}
