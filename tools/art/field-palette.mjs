// Apply the same material mapping as the game to a private page copy.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { paintFieldPng } from '../../src/rendering/fieldMaterials.js';

export function paintedSheet(fileName) {
  const png = readFileSync('public/sprites/field/' + fileName);
  assert(paintFieldPng(fileName, png), fileName);
  return png;
}
