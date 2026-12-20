'use client';

import { useState } from 'react';

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="focus-ring rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-muted hover:text-ink"
      aria-label={copied ? 'Copied' : label}
    >
      {copied ? 'copied' : label}
    </button>
  );
}
