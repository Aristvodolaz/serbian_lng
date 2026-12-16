'use client';

import { useState } from 'react';
import { adminJson } from '@/lib/client-api';

export function UpdateUserForm({
  userId,
  role,
  banned,
}: {
  userId: string;
  role: string;
  banned: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const formData = new FormData(e.currentTarget);
    const newRole = formData.get('role') as string;
    const newBanned = formData.get('banned') === 'on';

    const res = await adminJson(
      `/admin/users/${userId}`,
      { role: newRole, banned: newBanned },
      'PATCH',
    );
    if (!res.ok) {
      setError(res.message || 'Failed to save changes');
    } else {
      window.location.reload();
    }
    setLoading(false);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Role</label>
        <select
          name="role"
          defaultValue={role}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <div className="flex items-center gap-2">
        <input type="checkbox" name="banned" defaultChecked={banned} id="banned" />
        <label htmlFor="banned" className="text-sm text-gray-700">Banned</label>
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full py-2 px-4 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm font-medium"
      >
        {loading ? 'Saving...' : 'Save Changes'}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
