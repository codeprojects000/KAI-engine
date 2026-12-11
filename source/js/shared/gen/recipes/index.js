// Rejestr przepisów gier. Nowa gra = nowy plik w tym katalogu + jedna linia tutaj.
import { collectRecipe } from './collect.js';
import { raceRecipe } from './race.js';
import { houseRecipe } from './house.js';
import { defendRecipe } from './defend.js';
import { parkourRecipe } from './parkour.js';
import { mazeRecipe } from './maze.js';
import { huntRecipe } from './hunt.js';
import { escapeRecipe } from './escape.js';
import { bossRecipe } from './boss.js';
import { survivalRecipe } from './survival.js';
import { arenaRecipe } from './arena.js';
import { courierRecipe } from './courier.js';
import { stealthRecipe } from './stealth.js';
import { rescueRecipe } from './rescue.js';
import { relicRecipe } from './relic.js';

export const RECIPES = [collectRecipe, raceRecipe, houseRecipe, defendRecipe, parkourRecipe, mazeRecipe, huntRecipe, escapeRecipe, bossRecipe, survivalRecipe, arenaRecipe, courierRecipe, stealthRecipe, rescueRecipe, relicRecipe];
export const getRecipe = (id) => RECIPES.find(r => r.id === id) || RECIPES[0];
