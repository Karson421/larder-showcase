import { API_CONFIG } from '../config/api';

const covers = new Map<string, Promise<string>>();
export const pendingCover = (id: string) => covers.get(id);

export function generateCover(recipe: { id: string; title: string; ingredients: {name:string}[] }) {
  const url = API_CONFIG.BASE_URL + '/api/kitchen/covers';
  const request = (async () => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
          title: recipe.title,
          ingredients: recipe.ingredients.slice(0, 10).map(i => i.name),
        }),
      });
      if (!response.ok) return '';
      const {id} = await response.json();
      return /^[A-F0-9]{64}$/.test(id) ? url + '/' + id : '';
    } catch { return ''; }
  })();
  covers.set(recipe.id, request);
  if (covers.size > 50) covers.delete([...covers.keys()][0]);
  return request;
}
