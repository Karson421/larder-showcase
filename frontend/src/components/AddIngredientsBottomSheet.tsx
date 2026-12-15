import React from 'react';
import { ConfirmationBottomSheet } from './ConfirmationBottomSheet';

interface AddIngredientsBottomSheetProps {
    isVisible: boolean;
    ingredientCount: number;
    onClose: () => void;
    onAdd: () => void;
}

export function AddIngredientsBottomSheet({
    isVisible,
    ingredientCount,
    onClose,
    onAdd,
}: AddIngredientsBottomSheetProps) {
    return (
        <ConfirmationBottomSheet
            isVisible={isVisible}
            title="Add Ingredients"
            subtitle={`${ingredientCount} ingredient${ingredientCount !== 1 ? 's' : ''} will be added to your grocery list.`}
            confirmButtonText="Add to Groceries"
            onClose={onClose}
            onConfirm={onAdd}
        />
    );
}

