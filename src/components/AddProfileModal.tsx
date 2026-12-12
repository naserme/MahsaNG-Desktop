import React, { useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  onImport: (text: string) => void;
}

export const AddProfileModal: React.FC<Props> = ({ open, onClose, onImport }) => {
  const [text, setText] = useState('');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#2B2B2B] border border-neutral-700 rounded-lg w-full max-w-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Add Config (URI / Base64 / Xray JSON)</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <textarea
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste vless://, vmess://, trojan://, ss://, socks://, wireguard://, hysteria2://, or raw Xray JSON..."
          className="w-full bg-[#1e1e1e] border border-neutral-600 rounded p-2.5 text-xs font-mono text-white"
        />
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 rounded bg-neutral-700 text-xs text-white cursor-pointer">
            Cancel
          </button>
          <button
            onClick={() => {
              if (text.trim()) {
                onImport(text);
                setText('');
                onClose();
              }
            }}
            className="px-4 py-1.5 rounded bg-[#009966] hover:bg-[#00b377] text-xs text-white font-medium cursor-pointer"
          >
            Import
          </button>
        </div>
      </div>
    </div>
  );
};
