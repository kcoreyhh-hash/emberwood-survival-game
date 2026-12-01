// Crafting, as the HUD sees it: what each recipe costs, whether the player can
// afford it right now, and the one-line text the recipe panel shows. The world
// itself (world.js) applies the recipe once it is chosen.
import { RECIPES } from './config.js';

/** The recipes in HUD order, each with its key, name and cost. */
export function listRecipes() {
  return RECIPES;
}

/** True when the inventory covers the recipe's cost. */
export function canAfford(inventory, recipe) {
  for (const [key, amount] of Object.entries(recipe.cost)) {
    if ((inventory[key] ?? 0) < amount) return false;
  }
  return true;
}

/** "4 wood + 2 stone" — the cost line the recipe panel shows. */
export function costText(recipe) {
  return Object.entries(recipe.cost).map(([key, amount]) => `${amount} ${key}`).join(' + ');
}

/** Find a recipe by its keyboard key ('1'..'6'), or null. */
export function recipeForKey(key) {
  return RECIPES.find((recipe) => recipe.key === key) ?? null;
}

/** Find a recipe by its id, or null. */
export function recipeForId(id) {
  return RECIPES.find((recipe) => recipe.id === id) ?? null;
}
