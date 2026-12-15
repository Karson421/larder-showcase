import { ImageSourcePropType } from 'react-native';

export const recipeImages: { [key: string]: ImageSourcePropType } = {
  '1046ab29-6462-4b3b-93a2-85b1e7e70207': require('../../assets/recipes/1046ab29-6462-4b3b-93a2-85b1e7e70207.jpg'),
  '21ef6983-7dac-4aea-b2e5-dbef750ff0da': require('../../assets/recipes/21ef6983-7dac-4aea-b2e5-dbef750ff0da.jpg'),
  '2f9662a2-1bdb-42cb-8255-2b6359812421': require('../../assets/recipes/2f9662a2-1bdb-42cb-8255-2b6359812421.jpg'),
  '3ae44cc7-0737-44f9-932e-e6218893f2da': require('../../assets/recipes/3ae44cc7-0737-44f9-932e-e6218893f2da.jpg'),
  '77831200-69de-4c34-96f5-bbe0f405a97c': require('../../assets/recipes/77831200-69de-4c34-96f5-bbe0f405a97c.jpg'),
  'a2a75101-f6e5-4e65-b462-0f8bc17cdf15': require('../../assets/recipes/a2a75101-f6e5-4e65-b462-0f8bc17cdf15.jpg'),
  'd1b6ea6c-b763-452c-9021-0bc8bdb8ad8f': require('../../assets/recipes/d1b6ea6c-b763-452c-9021-0bc8bdb8ad8f.jpg'),
  'f93467c0-dd33-4c2d-8978-e19756bea0f9': require('../../assets/recipes/f93467c0-dd33-4c2d-8978-e19756bea0f9.jpg'),
};

export const getRecipeImage = (imageName: string): ImageSourcePropType => {
  return recipeImages[imageName] || recipeImages['1046ab29-6462-4b3b-93a2-85b1e7e70207'];
};
