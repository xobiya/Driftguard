'use client';

import { InventoryView } from '@/components/ui/InventoryView';

export default function ContainersPage() {
  return (
    <InventoryView
      title="Containers"
      subtitle="Container image references and tags observed in the latest snapshot of each service environment."
      category="container"
    />
  );
}
