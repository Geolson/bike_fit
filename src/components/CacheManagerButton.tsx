import React, { useState } from 'react';
import { HardDrive, Trash2, CheckCircle2 } from 'lucide-react';

export const CacheManagerButton: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<{
    supported: boolean;
    cacheNames: string[];
    sizeMb: number;
    entryCount: number;
    cleared: boolean;
  } | null>(null);

  const inspectCache = async () => {
    if (!('caches' in window)) {
      setInfo({
        supported: false,
        cacheNames: [],
        sizeMb: 0,
        entryCount: 0,
        cleared: false,
      });
      return;
    }

    const keys = await caches.keys();
    let totalBytes = 0;
    let entryCount = 0;
    for (const key of keys) {
      const cache = await caches.open(key);
      const reqs = await cache.keys();
      entryCount += reqs.length;
      for (const req of reqs) {
        const res = await cache.match(req);
        if (res) {
          const buf = await res.clone().arrayBuffer();
          totalBytes += buf.byteLength;
        }
      }
    }

    setInfo({
      supported: true,
      cacheNames: keys,
      sizeMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      entryCount,
      cleared: false,
    });
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void inspectCache();
  };

  const handleClear = async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    setInfo({
      supported: true,
      cacheNames: [],
      sizeMb: 0,
      entryCount: 0,
      cleared: true,
    });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-300 cursor-pointer"
        title="Local Offline Cache & Privacy Controls"
      >
        <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
        <span className="hidden xl:inline">Cache</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-700 bg-[#0b1019] shadow-2xl p-3 z-50 text-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">Local Offline Cache</span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
              <CheckCircle2 className="w-3 h-3" />
              100% Local
            </span>
          </div>

          {!info ? (
            <div className="text-slate-400 text-[11px]">Inspecting cache...</div>
          ) : !info.supported ? (
            <div className="text-slate-400 text-[11px]">
              Cache API unavailable in this browser mode.
            </div>
          ) : (
            <div className="space-y-1.5 text-[11px] text-slate-300 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-400">Cached entries</span>
                <span>{info.entryCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Local size</span>
                <span>{info.sizeMb} MB</span>
              </div>
              <div className="text-[10px] text-slate-500 leading-snug">
                App shell, MediaPipe WASM, and the pose model stay cached strictly in this browser.
              </div>
              {info.cleared && (
                <div className="text-emerald-300 text-[10px] font-medium">
                  Local cache cleared. Reload to re-cache assets.
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleClear}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-semibold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear Cache</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
