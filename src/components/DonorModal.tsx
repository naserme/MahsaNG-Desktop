import React, { useState } from 'react';
import { ExternalLink, Gift, X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onNotify: (msg: string) => void;
}

export const DonorModal: React.FC<Props> = ({ open, onClose, onSuccess, onNotify }) => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleFetch = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      const res = await window.mahsaApi.fetchDonorConfigs(input);
      if (res.profiles.length > 0) {
        onSuccess();
        onNotify(`Imported ${res.profiles.length} config(s) from ${res.source}`);
        setInput('');
        onClose();
      } else {
        onNotify(res.error || 'No configs found for this donor code/link');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#2B2B2B] border border-neutral-700 rounded-lg w-full max-w-md p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#f97910]" /> دریافت کانفیگ اهداکننده (Donor Config)
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-neutral-400" dir="rtl">
          کد اهداکننده، لینک سابسکریپشن اهداکننده، یا متن کانفیگ‌های اهداشده را وارد کنید:
        </p>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Donor Code, https://... sub link, or vless://..."
          className="w-full bg-[#1e1e1e] border border-neutral-600 rounded px-3 py-2 text-xs text-white"
        />
        <div className="flex items-center justify-between pt-1">
          <div className="flex gap-2">
            <button
              onClick={() => window.mahsaApi.openExternal('https://www.mahsaserver.com/top-donors/')}
              className="text-[11px] text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" /> Top Donors
            </button>
            <button
              onClick={() => window.mahsaApi.openExternal('https://www.mahsaserver.com/')}
              className="text-[11px] text-[#f97910] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" /> Donate Config
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-3 py-1.5 rounded bg-neutral-700 text-xs text-white cursor-pointer">
              Cancel
            </button>
            <button
              disabled={loading}
              onClick={handleFetch}
              className="px-4 py-1.5 rounded bg-[#f97910] hover:bg-orange-500 text-xs text-white font-medium cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Fetching...' : 'Get Donor Configs'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
