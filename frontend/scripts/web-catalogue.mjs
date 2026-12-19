import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
const source = readFileSync('src/data/recipes.ts','utf8');
const recipes = JSON.parse(source.slice(source.indexOf('= [')+2, source.indexOf('\n];')+2));
const ids = new Set(readdirSync('assets/generated').filter(name=>/^\d+\.png$/.test(name)).map(name=>name.slice(0,-4)));
const initial = recipes.filter(recipe=>ids.has(recipe.id));
if (!initial.length) throw Error('Missing initial recipes');
writeFileSync('src/data/recipes.web.ts', "import type { Recipe } from '../types';\nexport const recipes: Recipe[] = "+JSON.stringify(initial)+";\n");
mkdirSync('public/catalogue',{recursive:true});
const parts = new Map();
for (const recipe of recipes) {
  const part = Number(recipe.id)%64;
  if (!parts.has(part)) parts.set(part,[]);
  parts.get(part).push(recipe);
}
for (const [part, rows] of parts) writeFileSync('public/catalogue/'+part+'.json', JSON.stringify(rows));

// Load the hand model from our own origin, only on explicit opt-in.
import {copyFileSync} from 'node:fs';
mkdirSync('public/hands',{recursive:true});
for(const file of readdirSync('node_modules/@mediapipe/hands')) {
  if (/\.(js|data|wasm|binarypb|tflite)$/.test(file))
    copyFileSync('node_modules/@mediapipe/hands/'+file,'public/hands/'+file);
}
