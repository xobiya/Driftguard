'use client';

import { ServerOff } from 'lucide-react';
import { EmptyState } from './StateViews';

/** Honest empty state for capabilities that require backend APIs not yet present. */
export function UnavailablePanel({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <EmptyState
      icon={ServerOff}
      title={title}
      description={description}
      action={action}
      className="border-dashed"
    />
  );
}
