import { Check, Copy, Download, X } from 'lucide-react';
import { useState } from 'react';
import { RUST_SOURCE_FILES, type RustSourceFile } from '../data/rustSources';

interface RustCodeModalProps {
  open: boolean;
  onClose: () => void;
}

export function RustCodeModal({ open, onClose }: RustCodeModalProps) {
  const [activeId, setActiveId] = useState<RustSourceFile['id']>('main');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeFile =
    RUST_SOURCE_FILES.find((f) => f.id === activeId) ?? RUST_SOURCE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownloadFile = (file: RustSourceFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() ?? file.path;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rust-code-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B0E]/90 p-3 sm:p-6"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#384152] bg-[#14181F] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#272D38] px-5 py-4">
          <div>
            <h2
              id="rust-code-title"
              className="font-display text-lg font-bold text-[#F1EDE4] sm:text-xl"
            >
              Исходный код на Rust (macroquad)
            </h2>
            <p className="mt-0.5 text-xs text-[#9BA3B4]">
              Скопируйте или скачайте файлы проекта и запустите локально командой cargo run --release
            </p>
          </div>
          <button
            type="button"
            aria-label="Закрыть окно кода"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#384152] bg-[#1B202A] text-[#CBD5E1] transition-colors hover:border-[#E05A2B] hover:text-white shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* File tabs + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#272D38] bg-[#11141A] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {RUST_SOURCE_FILES.map((file) => {
              const selected = file.id === activeFile.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveId(file.id);
                    setCopied(false);
                  }}
                  className={`cursor-pointer rounded-md px-3 py-1.5 font-mono-code text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-[#E05A2B] text-white'
                      : 'text-[#9BA3B4] hover:bg-[#1C212B] hover:text-[#F1EDE4]'
                  }`}
                >
                  {file.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[#384152] bg-[#1B202A] px-3 py-1.5 text-xs font-semibold text-[#E5E0D5] transition-colors hover:border-[#525E75] hover:bg-[#232936] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Копировать</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleDownloadFile(activeFile)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[#384152] bg-[#1B202A] px-3 py-1.5 text-xs font-semibold text-[#E5E0D5] transition-colors hover:border-[#E05A2B] hover:text-white whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span>Скачать {activeFile.path.split('/').pop()}</span>
            </button>
          </div>
        </div>

        {/* Code Viewer */}
        <div className="flex-1 overflow-auto bg-[#0D1015] p-5">
          <pre className="font-mono-code text-xs leading-relaxed text-[#E2E8F0]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
