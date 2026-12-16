'use client';

import { useState } from 'react';
import { adminJson } from '@/lib/client-api';

export function CreateBadgeForm() {
  const [error, setError] = useState('');

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        setError('');
        const res = await adminJson('/admin/badges', {
          code: formData.get('code'),
          titleCyrillic: formData.get('titleCyrillic'),
          titleLatin: formData.get('titleLatin'),
          description: formData.get('description'),
        });
        if (!res.ok) {
          setError(res.message || 'Failed to create badge');
          return;
        }
        window.location.reload();
      }}
      className="flex gap-2 flex-wrap"
    >
      <input
        name="code"
        placeholder="Code"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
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
        name="description"
        placeholder="Description"
        required
        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
      />
      <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
        Add Badge
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </form>
  );
}
