import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const ids = new Set(readdirSync('../frontend/assets/generated').filter(n=>/^\d+\.png$/.test(n)).map(n=>n.slice(0,-4)));
const source = readFileSync('../frontend/src/data/recipes.ts','utf8');
const recipes = JSON.parse(source.slice(source.indexOf('= [')+2,source.indexOf('\n];')+2)).filter(r=>ids.has(r.id));
if (!recipes.length) throw Error('No local recipes found');
writeFileSync('.preview-recipes.json',JSON.stringify(recipes));
