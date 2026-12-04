'use client';

import React, { useState } from 'react';
import { Profile } from '@/lib/supabase';
import { REALISTIC_AVATARS, getPlayerAvatar } from '@/lib/avatars';
import { updateUserProfileInfo } from '@/app/actions/authActions';

interface ProfileEditModalProps {
  profile: Profile;
  onClose: () => void;
  onSaved: (updated: Profile) => void;
  addToast: (msg: string, type: 'success' | 'error' | 'warning') => void;
  lang?: 'ar' | 'en';
}

export function ProfileEditModal({
  profile,
  onClose,
  onSaved,
  addToast,
  lang = 'ar',
}: ProfileEditModalProps) {
  const [nameInput, setNameInput] = useState(profile.username);
  const [avatarInput, setAvatarInput] = useState(getPlayerAvatar(profile.username, profile.avatar_url));
  const [saving, setSaving] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        setAvatarInput(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateUserProfileInfo(profile.id, nameInput, avatarInput);
    setSaving(false);
    if (res.success && res.profile) {
      onSaved(res.profile);
      addToast(res.message || (lang === 'ar' ? '✅ تم حفظ التعديلات!' : '✅ Profile updated!'), 'success');
      onClose();
    } else {
      addToast(res.message || (lang === 'ar' ? 'تعذر حفظ التعديلات' : 'Failed to save'), 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-3xl bg-slate-900 border border-indigo-500/40 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <span>👤</span>
            <span>{lang === 'ar' ? 'تعديل الملف الشخصي' : 'Edit Profile'}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Avatar Preview + Upload Button */}
          <div className="flex flex-col items-center gap-3">
            <img
              src={avatarInput}
              alt={nameInput}
              className="w-20 h-20 rounded-full object-cover border-2 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.35)]"
            />
            <label className="px-3.5 py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/50 text-xs font-bold text-indigo-200 cursor-pointer transition">
              <span>📷 {lang === 'ar' ? 'رفع صورة من جهازك' : 'Upload Photo'}</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          {/* Realistic AI Avatar Picker */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300 block">
              {lang === 'ar' ? 'أو اختر صورة جاهزة:' : 'Or choose an avatar:'}
            </label>
            <div className="grid grid-cols-4 gap-2.5">
              {REALISTIC_AVATARS.map((av) => {
                const selected = avatarInput === av;
                return (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setAvatarInput(av)}
                    className={`rounded-2xl overflow-hidden border-2 transition cursor-pointer aspect-square ${
                      selected
                        ? 'border-amber-400 ring-2 ring-amber-400/40 scale-105'
                        : 'border-slate-800 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={av} alt="Avatar" className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Username Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 block">
              {lang === 'ar' ? 'اسم العرض:' : 'Display Name:'}
            </label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={30}
              required
              className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none focus:border-amber-400"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-sm shadow-lg cursor-pointer transition disabled:opacity-50"
          >
            {saving
              ? (lang === 'ar' ? 'جاري الحفظ...' : 'Saving...')
              : (lang === 'ar' ? 'حفظ التعديلات ✅' : 'Save Changes ✅')}
          </button>
        </div>
      </form>
    </div>
  );
}
