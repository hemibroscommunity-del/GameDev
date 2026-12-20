#!/usr/bin/env node
/* v2.3.7170: the mannequin's Step 8B. Pack the existing, arrow-free bow
   frames into three square slots. From the repo root, run this file with
   Node and ImageMagick 7. --check verifies the shipped copies. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const output = 'public/tools/mannequin/';
const cell = 1024, scale = 3;
const magick = args => execFileSync('magick', args, { maxBuffer: 16 << 20 });
function save(name, args) {
  const bytes = magick([...args, '-depth', '8', '-strip', '-define', 'png:exclude-chunks=date,time', 'png:-']);
  publish(name, bytes);
}
function publish(name, bytes) {
  const file = output + name;
  if (process.argv.includes('--check')) {
    if (!readFileSync(file).equals(bytes)) throw new Error('Rebuild ' + file);
  } else writeFileSync(file, bytes);
  console.log(file, bytes.length);
}

// effectsRenderer._bowCfg has three cells per facing. The feet anchor is
// six rows above the bottom of every cell. Keep that anchor at y=880,
// including the lift of the rear heel during the southwest shot.
for (const facing of ['east', 'south', 'southwest', 'northwest', 'north']) {
  // v2.3.7170: the approved painting is a separate input to the armor step.
  // Preserve the original JPEG bytes, including each artist's cell size.
  const shot = 'bow-shot-' + facing + '.jpg';
  publish(shot, readFileSync('docs/design/owner-2026-12-08-mannequin/' + shot));
  const strip = 'public/sprites/player/bow-' + facing + '.png';
  const [w, h] = magick(['identify', '-format', '%w %h', strip]).toString().split(' ').map(Number);
  const fw = w / 3, x = (cell - fw * scale) / 2, y = 880 - (h - 6) * scale;
  if (!Number.isInteger(fw) || !Number.isInteger(x) || x < 120 || y < 96) throw Error('Check layout for ' + facing);
  const args = ['-size', '3072x1024', 'xc:white'];
  for (let i = 0; i < 3; i++) {
    args.push('(', strip, '-crop', fw + 'x' + h + '+' + i * fw + '+0', '+repage',
      '-sample', '300%', ')', '-geometry', '+' + (i * cell + x) + '+' + y, '-composite');
  }
  save('bow-guide-' + facing + '.png', args);
}
// The style reference points where the bow does. Only the look is flipped.
// The game already has the northwest motion and mirrors it for northeast.
save('bow-look-northwest.png', [output + 'hit-look-northeast.png', '-flop']);
