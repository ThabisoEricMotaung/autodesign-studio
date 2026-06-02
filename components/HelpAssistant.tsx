'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';

type HelperMessage = {
  role: 'user' | 'helper';
  text: string;
};

const QUICK_PROMPTS = [
  'How do I generate a design?',
  'How do I use the calendar?',
  'How do I export?',
  'How do brand kits work?',
  'How do I share designs?',
];

const getHelpAnswer = (question: string) => {
  const q = question.toLowerCase();
  if (q.includes('calendar')) {
    return 'Open content calendar, describe the campaign goal, choose your date range, then generate the plan. Select any day or item to review the caption, visual direction, and the button to generate a design from that item.';
  }
  if (q.includes('export') || q.includes('download')) {
    return 'In live preview, choose the export format first, then use Download PNG or Download PDF. The campaign set also has per-format download buttons and a package download.';
  }
  if (q.includes('brand')) {
    return 'Use Brand Kits to keep business name, colors, logo, tone, and style consistent. Pick or edit a kit before generating so new designs start with the right identity.';
  }
  if (q.includes('share')) {
    return 'Use Share design or the Share button on campaign formats. You can copy a link, download the design, copy the caption, and open social platforms that need manual upload.';
  }
  if (q.includes('campaign')) {
    return 'Generate a main design first, then open the campaign set to create matching posts, stories, banners, tickets, email headers, and print formats from the same creative direction.';
  }
  return 'Start in Design Studio with a plain-language brief. Use Auto Fill or Enhance brief if you want help shaping it, generate the design, then refine text, colors, preview controls, exports, and sharing from the editor.';
};

export default function HelpAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<HelperMessage[]>([
    {
      role: 'helper',
      text: 'Hi, I can help with generating designs, using the calendar, exports, brand kits, sharing, and campaign formats.',
    },
  ]);

  const helperLabel = useMemo(() => (open ? 'Close Design Helper' : 'Open Design Helper'), [open]);

  const sendQuestion = (question = input) => {
    const clean = question.trim();
    if (!clean) return;
    setMessages((current) => [
      ...current,
      { role: 'user', text: clean },
      { role: 'helper', text: getHelpAnswer(clean) },
    ]);
    setInput('');
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="help-assistant-root" aria-live="polite">
      {open && (
        <section className="help-assistant-panel help-assistant-panel--flex" aria-label="Design Helper">
          {/* Fixed header */}
          <div className="help-assistant-header">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-200">Design Helper</p>
              <h2 className="mt-1 text-base font-semibold text-white">How can I help?</h2>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="help-assistant-icon-button" aria-label="Close Design Helper">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button key={prompt} type="button" onClick={() => sendQuestion(prompt)} className="help-assistant-chip">
                {prompt}
              </button>
            ))}
          </div>
          </div>{/* end fixed header */}

          {/* Scrollable messages */}
          <div className="help-assistant-messages custom-scrollbar">
            {messages.map((message, index) => (
              <div key={`${message.role}-${index}`} className={message.role === 'user' ? 'help-assistant-user' : 'help-assistant-helper'}>
                {message.text}
              </div>
            ))}
            <div ref={messagesEndRef} aria-hidden />
          </div>

          {/* Fixed footer */}
          <div className="help-assistant-footer">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              sendQuestion();
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="help-assistant-input"
              placeholder="Ask about using the app..."
            />
            <button type="submit" className="help-assistant-send" aria-label="Send question">
              <Send className="h-4 w-4" />
            </button>
          </form>
          </div>{/* end fixed footer */}
        </section>
      )}

      <button type="button" onClick={() => setOpen((value) => !value)} className="help-assistant-button" aria-label={helperLabel}>
        <MessageCircle className="h-5 w-5" />
        <span>Help</span>
      </button>
    </div>
  );
}
