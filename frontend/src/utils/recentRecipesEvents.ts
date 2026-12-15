import type { Recipe } from '../types';

export type RecentRecipeEvent = {
  type: 'viewed' | 'cooked';
  recipe: Recipe;
};

type Listener = (event: RecentRecipeEvent) => void;

const listeners = new Set<Listener>();

export function emitRecentRecipes(event: RecentRecipeEvent): void {
  listeners.forEach((listener) => listener(event));
}

export function subscribeRecentRecipes(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
