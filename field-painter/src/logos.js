// Midfield logos. Each is painted in layers, one stencil per colour, bottom
// layer first. A layer's draw() fills its shape in unit space: the logo spans
// -0.5..0.5 on its widest side, with +y toward the far sideline (the stands),
// so it reads upright to the crowd.

const C = { navy: '#1f3a68', white: '#f6f7f1', maroon: '#8a1c2b', gold: '#f2c14e', brown: '#7a4a26' };

function star(g, R, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r : R;
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  g.closePath();
  g.fill();
}

function poly(g, pts) {
  g.beginPath();
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.closePath();
  g.fill();
}

function ellipse(g, x, y, rx, ry, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}

export const LOGOS = [
  {
    id: 'star', name: 'Star',
    layers: [
      { name: 'Navy', color: C.navy, draw: (g) => ellipse(g, 0, 0, 0.5, 0.5) },
      { name: 'White', color: C.white, draw: (g) => star(g, 0.37, 0.15) },
    ],
  },
  {
    id: 'paw', name: 'Paw',
    layers: [
      {
        name: 'Maroon', color: C.maroon, draw: (g) => {
          ellipse(g, 0, 0.17, 0.26, 0.22);
          ellipse(g, -0.34, -0.1, 0.1, 0.14, -0.4);
          ellipse(g, -0.13, -0.3, 0.1, 0.14, -0.12);
          ellipse(g, 0.13, -0.3, 0.1, 0.14, 0.12);
          ellipse(g, 0.34, -0.1, 0.1, 0.14, 0.4);
        },
      },
    ],
  },
  {
    id: 'bolt', name: 'Bolt',
    layers: [
      {
        name: 'Navy', color: C.navy, draw: (g) => {
          g.beginPath();
          g.moveTo(-0.4, -0.46); g.lineTo(0.4, -0.46); g.lineTo(0.4, 0);
          g.quadraticCurveTo(0.4, 0.34, 0, 0.5);
          g.quadraticCurveTo(-0.4, 0.34, -0.4, 0);
          g.closePath();
          g.fill();
        },
      },
      { name: 'Gold', color: C.gold, draw: (g) => poly(g, [[0.1, -0.38], [-0.2, 0.06], [-0.02, 0.06], [-0.12, 0.4], [0.22, -0.09], [0.04, -0.09], [0.16, -0.38]]) },
    ],
  },
  {
    id: 'ball', name: 'Football',
    layers: [
      {
        name: 'Brown', color: C.brown, draw: (g) => {
          g.beginPath();
          g.moveTo(-0.5, 0);
          g.quadraticCurveTo(0, -0.44, 0.5, 0);
          g.quadraticCurveTo(0, 0.44, -0.5, 0);
          g.fill();
        },
      },
      {
        name: 'White', color: C.white, draw: (g) => {
          g.fillRect(-0.17, -0.025, 0.34, 0.05);
          for (const x of [-0.12, -0.04, 0.04, 0.12]) g.fillRect(x - 0.016, -0.07, 0.032, 0.14);
          for (const x of [-0.31, 0.27]) g.fillRect(x, -0.12, 0.04, 0.24);
        },
      },
    ],
  },
];

export const logoById = (id) => LOGOS.find((l) => l.id === id) || LOGOS[0];

// Draw a finished logo (all layers, solid) into a 2D context, unit space.
export function drawLogo(g, logo) {
  for (const l of logo.layers) {
    g.fillStyle = l.color;
    l.draw(g);
  }
}
