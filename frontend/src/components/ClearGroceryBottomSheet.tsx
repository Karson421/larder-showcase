import React from 'react';
import { ConfirmationBottomSheet } from './ConfirmationBottomSheet';

interface ClearGroceryBottomSheetProps {
  isVisible: boolean;
  itemCount: number;
  onClose: () => void;
  onClear: () => void;
}

export function ClearGroceryBottomSheet({
  isVisible,
  itemCount,
  onClose,
  onClear,
}: ClearGroceryBottomSheetProps) {
  return (
    <ConfirmationBottomSheet
      isVisible={isVisible}
      title="Clear Groceries"
      subtitle={`${itemCount} item${itemCount !== 1 ? 's' : ''} will be removed from your grocery list.`}
      confirmButtonText="Clear All"
      onClose={onClose}
      onConfirm={onClear}
    />
  );
}
