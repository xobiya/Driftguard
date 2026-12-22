'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { GateBadge, SeverityBadge, StatusBadge } from './ui/StatusPrimitives';

export { GateBadge, SeverityBadge, StatusBadge };

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be unavailable in restricted contexts.
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="focus-ring inline-flex items-center gap-1 rounded border border-hairline px-2 py-0.5 font-mono text-[11px] text-muted transition hover:bg-hover hover:text-ink"
      title={`Copy ${value}`}
      aria-label={copied ? 'Copied' : `Copy ${label}`}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}
