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
  onSave: (data: Partial<Workspace>) => void;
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

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), description: description.trim(), industry, color, emoji });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <h2 className="text-base font-semibold text-white">
            {isEdit ? 'Edit Workspace' : 'New Workspace'}
          </h2>
          <button
            onClick={onClose}
            className="text-white/40 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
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
                  className="absolute top-16 left-0 z-10 bg-slate-800 border border-white/10 rounded-xl p-2 grid grid-cols-6 gap-1 shadow-xl"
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
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-cyan-500/50 focus:bg-white/8 transition-colors"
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
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:border-cyan-500/50 focus:bg-white/8 transition-colors"
            />
          </div>

          {/* Industry */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-white/50 uppercase tracking-wider">Industry</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-cyan-500/50 focus:bg-white/8 transition-colors"
            >
              {WORKSPACE_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind} className="bg-slate-900 capitalize">
                  {ind.replace(/-/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/8 bg-white/[0.02]">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white/50 hover:text-white rounded-lg hover:bg-white/8 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-5 py-2 text-sm font-semibold text-white rounded-lg bg-gradient-to-r from-cyan-500 to-violet-500 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            {isEdit ? 'Save Changes' : 'Create Workspace'}
          </button>
        </div>
      </div>
    </div>
  );
}
