'use client';
import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import {
  type Workspace,
  WORKSPACE_COLORS,
  WORKSPACE_EMOJIS,
  WORKSPACE_INDUSTRIES,
} from '@/lib/workspaces';

interface Props {
  workspace?: Workspace | null;
  onSave: (data: Partial<Workspace>) => Promise<void>;
  onClose: () => void;
}

export default function WorkspaceModal({ workspace, onSave, onClose }: Props) {
  const isEdit = !!workspace;
  const [name, setName] = useState(workspace?.name ?? '');
  const [description, setDescription] = useState(workspace?.description ?? '');
  const [industry, setIndustry] = useState(workspace?.industry ?? 'general');
  const [color, setColor] = useState(workspace?.color ?? WORKSPACE_COLORS[0]);
  const [emoji, setEmoji] = useState(workspace?.emoji ?? '🏢');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [professionalProfiles, setProfessionalProfiles] = useState({
    linkedIn: workspace?.professionalProfiles?.linkedIn ?? '',
    instagram: workspace?.professionalProfiles?.instagram ?? '',
    tiktok: workspace?.professionalProfiles?.tiktok ?? '',
    facebook: workspace?.professionalProfiles?.facebook ?? '',
    x: workspace?.professionalProfiles?.x ?? '',
    pinterest: workspace?.professionalProfiles?.pinterest ?? '',
    substack: workspace?.professionalProfiles?.substack ?? '',
    website: workspace?.professionalProfiles?.website ?? '',
    whatsapp: workspace?.professionalProfiles?.whatsapp ?? '',
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError('');
    try {
      await onSave({ name: name.trim(), description: description.trim(), industry, color, emoji, professionalProfiles });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save workspace.');
    } finally {
      setSaving(false);
    }
  };

  const updateProfile = (key: keyof typeof professionalProfiles, value: string) => {
    setProfessionalProfiles((current) => ({ ...current, [key]: value }));
  };

  return (
    <>
    <div className="app-modal-backdrop" onClick={onClose} />
    <div className="app-modal-shell">
      <div
        className="app-modal-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-white/[0.08]">
          <h2 className="text-base font-semibold text-white">
            {isEdit ? 'Workspace Settings' : 'Create Workspace'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.04] text-[#7f8da3] transition-colors hover:bg-white/[0.08] hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Emoji + Color preview */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="relative w-14 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl transition-all hover:scale-105"
              style={{ backgroundColor: color + '25', borderColor: color + '70' }}
              title="Change icon"
            >
              {emoji}
              {showEmojiPicker && (
                <div
                  className="app-popover absolute top-16 left-0 rounded-xl p-2 grid grid-cols-6 gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {WORKSPACE_EMOJIS.map((em) => (
                    <button
                      key={em}
                      onClick={() => { setEmoji(em); setShowEmojiPicker(false); }}
                      className={`w-8 h-8 flex items-center justify-center rounded-lg text-lg hover:bg-white/10 transition-colors ${em === emoji ? 'bg-white/15' : ''}`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </button>
            <div className="flex-1">
              <p className="text-xs text-white/40 mb-2 font-medium uppercase tracking-wider">Workspace Color</p>
              <div className="flex flex-wrap gap-1.5">
                {WORKSPACE_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className="w-6 h-6 rounded-full border-2 transition-all hover:scale-110"
                    style={{
                      backgroundColor: c,
                      borderColor: color === c ? 'white' : 'transparent',
                      boxShadow: color === c ? `0 0 0 1px ${c}` : undefined,
                    }}
                    title={c}
                  >
                    {color === c && <Check className="w-3 h-3 text-white mx-auto" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/50 uppercase tracking-wider">
              Workspace Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. My Brand, Client A, Fashion Store"
              autoFocus
              className="app-field w-full rounded-lg px-3 py-2.5 text-sm placeholder-white/25 focus:outline-none focus:border-cyan-500/50 transition-colors"
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/50 uppercase tracking-wider">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of this workspace..."
              className="app-field w-full rounded-lg px-3 py-2.5 text-sm placeholder-white/25 focus:outline-none focus:border-cyan-500/50 transition-colors"
            />
          </div>

          {/* Industry */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/50 uppercase tracking-wider">Industry</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="app-field w-full rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-cyan-500/50 transition-colors"
            >
              {WORKSPACE_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind} className="bg-slate-900 capitalize">
                  {ind.replace(/-/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Professional Profiles</p>
              <p className="mt-1 text-xs leading-5 text-white/35">
                Optional links and handles for share captions, contact details, and future social integrations.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['linkedIn', 'LinkedIn profile'],
                ['instagram', 'Instagram handle'],
                ['tiktok', 'TikTok handle'],
                ['facebook', 'Facebook page'],
                ['x', 'X handle'],
                ['pinterest', 'Pinterest profile'],
                ['substack', 'Substack URL'],
                ['website', 'Website'],
                ['whatsapp', 'WhatsApp business number'],
              ].map(([key, label]) => (
                <label key={key} className="space-y-1">
                  <span className="text-[0.68rem] font-medium uppercase tracking-wider text-white/45">{label}</span>
                  <input
                    type="text"
                    value={professionalProfiles[key as keyof typeof professionalProfiles]}
                    onChange={(e) => updateProfile(key as keyof typeof professionalProfiles, e.target.value)}
                    className="app-field w-full rounded-lg px-3 py-2.5 text-sm placeholder-white/25 focus:outline-none focus:border-cyan-500/50 transition-colors"
                    placeholder={key === 'whatsapp' ? '+27...' : key === 'website' || key === 'substack' ? 'https://...' : '@profile or URL'}
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        {error && <p className="px-6 pb-3 text-sm text-red-400">{error}</p>}
        <div className="app-modal-footer flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white/50 hover:text-white rounded-lg hover:bg-white/8 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim() || saving}
            className="px-5 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            {saving ? 'Saving...' : (isEdit ? 'Save changes' : 'Create workspace')}
          </button>
        </div>
      </div>
    </div>
    </>
  );
}
