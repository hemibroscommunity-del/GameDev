/* v2.3.7500: allocate once per scene. Each mote knows its point in the
   original painting. Projection uses the very same box as drawImage. */
const TAU = 2 * Math.PI;
const rand = (a, b) => a + Math.random() * (b - a);
const make = () => ({ u: 0, v: 0, age: 0, life: 1, size: 0, angle: 0, dx: 0, dy: 0 });

function seed(p, kind) {
  p.age = 0;
  p.angle = rand(0, TAU);
  if (kind === 0) {
    p.u = rand(.24, .43);
    p.v = p.u < .36 ? rand(.59, .72) : rand(.70, .86);
    p.size = rand(.65, 1.8);
    p.life = rand(1.2, 3.4);
  } else if (kind === 1) {
    p.u = rand(.18, .28); p.v = rand(.742, .768);
    p.size = rand(1.3, 4); p.life = rand(1.4, 3.3);
  } else if (kind === 2) {
    p.u = Math.random() < .6 ? rand(.52, .60) : rand(.70, .81);
    p.v = p.u < .6 ? rand(.76, .84) : rand(.73, .79);
    p.size = rand(16, 45); p.life = rand(2, 4.6);
  } else {
    p.u = .98; p.v = rand(.54, .78);
    p.size = rand(3, 7); p.life = rand(7, 14);
  }
}

function cloud(ctx, color) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  return g;
}

function puff(ctx, color, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size * .74);
  ctx.fillStyle = color;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function createParticles(ctx, world) {
  const mist = cloud(ctx, '#dbf8ff');
  const sand = cloud(ctx, '#ffdd97');
  const pools = [28, 16, 18, 10].map((count, kind) =>
    Array.from({ length: world ? count / 2 : count }, () => {
      const p = make();
      seed(p, kind);
      p.age = rand(0, p.life);
      return p;
    }));
  const dust = Array.from({ length: world ? 0 : 18 }, make);
  let bursting = false;
  return {
    valley(box, dt, alpha) {
      const s = Math.max(.55, Math.min(box.h / 864, box.w / 1200));
      ctx.save();
      for (let k = 0; k < pools.length; k++) {
        const pool = pools[k];
        for (let i = 0; i < pool.length; i++) {
          const p = pool[i];
          p.age += dt;
          if (p.age > p.life) seed(p, k);
          const t = p.age / p.life;
          const phase = p.angle + t * 8;
          const x = box.x + (p.u + Math.sin(phase) * .004 - (k === 3 ? t * .53 : 0)) * box.w;
          const y = box.y + (p.v + (k === 3 ? .035 * Math.sin(phase) : -t * (k === 0 ? .15 : .062))) * box.h;
          const r = p.size * s;
          if (x < -r || x > ctx.canvas.width + r) continue;
          ctx.globalAlpha = alpha * Math.sin(Math.PI * t);
          if (k === 2) {
            ctx.globalAlpha *= .32;
            puff(ctx, mist, x, y, r * (1 + t));
          } else if (k === 1) {
            ctx.beginPath();
            ctx.arc(x, y, r * (.4 + t), 0, TAU);
            ctx.strokeStyle = '#ccff73';
            ctx.lineWidth = s;
            ctx.stroke();
            ctx.fillStyle = '#e3ffae';
            ctx.fillRect(x - r * .5, y - r * .4, s, s);
          } else if (k === 0) {
            ctx.fillStyle = i % 2 ? '#ffcf62' : '#ff7d25';
            ctx.fillRect(x, y, r, r * 1.65);
          } else {
            ctx.beginPath();
            ctx.ellipse(x, y, r, r * (.13 + .36 * Math.abs(Math.sin(phase))), phase, 0, TAU);
            ctx.fillStyle = i % 2 ? '#ffd677' : '#d99737';
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },
    land() {
      bursting = true;
      for (let i = 0; i < dust.length; i++) {
        const p = dust[i];
        p.age = 0; p.life = rand(.38, .8); p.size = rand(.026, .083);
        p.dx = rand(.22, .74) * (i % 2 ? 1 : -1);
        p.dy = rand(.035, .13);
      }
    },
    dust(x, y, height, dt) {
      if (!bursting) return;
      bursting = false;
      ctx.save();
      for (let i = 0; i < dust.length; i++) {
        const p = dust[i];
        const t = p.age / p.life;
        p.age += dt;
        if (t >= 1) continue;
        bursting = true;
        ctx.globalAlpha = .8 * (1 - t);
        puff(ctx, sand, x + height * p.dx * Math.sqrt(t), y - height * p.dy * Math.sin(t * 2.6), height * p.size * (1 + t));
      }
      ctx.restore();
    },
  };
}
