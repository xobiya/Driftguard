'use client';

import { InventoryView } from '@/components/ui/InventoryView';

export default function DependenciesPage() {
  return (
    <InventoryView
      title="Dependencies"
      subtitle="Ecosystem package versions observed in the latest snapshot of each service environment."
      category="dependency"
    />
  );
}
