// Original procedural placeholder art for the M1 experiment.
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { PNG } = require('pngjs');

for (const night of [false, true]) {
  const png = new PNG({ width: 512, height: 256 });
  const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
  const paint = (colorAt) => {
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        const color = colorAt(x + 0.5, y + 0.5);
        if (!color) continue;
        const offset = (y * png.width + x) * 4;
        const [r, g, b, alpha = 1] = color;
        for (const [i, channel] of [r, g, b].entries()) {
          png.data[offset + i] = Math.round(png.data[offset + i] * (1 - alpha) + channel * alpha);
        }
        png.data[offset + 3] = 255;
      }
    }
  };
  const oval = (cx, cy, rx, ry, light, shade = light) =>
    paint((x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const edge = Math.hypot(dx, dy);
      if (edge >= 1.02) return;
      const gradient = Math.min(1, Math.hypot(dx + 0.32, dy + 0.43) / 1.46);
      return [...mix(light, shade, gradient), Math.min(1, (1.02 - edge) * Math.min(rx, ry))];
    });
  const warm = [255, 190, 113];
  const amber = [172, 75, 38];
  const cream = [255, 234, 202];
  const shadow = [209, 146, 104];
  const ink = [58, 33, 37];

  paint((x, y) => {
    if (y > 203) return mix([179, 105, 61], [83, 48, 47], (y - 203) / 53);
    if (Math.abs(x - 256) < 4 || Math.abs(y - 72) < 4 || y > 193) return [143, 85, 60];
    if (x < 43 || x > 469) {
      return (Math.floor(x / 14) + Math.floor(y / 14)) % 2 ? [207, 123, 100] : [238, 167, 127];
    }
    if (y > 136 + 15 * Math.sin(x / 52)) return night ? [39, 57, 91] : [116, 158, 111];
    return night
      ? mix([25, 38, 84], [88, 98, 148], y / 204)
      : mix([81, 170, 223], [223, 237, 199], y / 204);
  });
  if (night) {
    for (const [x, y] of [
      [85, 27],
      [120, 55],
      [156, 19],
      [308, 44],
      [338, 23],
      [449, 23],
    ]) {
      oval(x, y, 2, 2, cream);
    }
    oval(412, 43, 16, 16, cream, [236, 201, 140]);
    oval(406, 37, 13, 13, [38, 51, 96]);
  } else {
    oval(396, 42, 20, 20, [255, 248, 195], [253, 195, 106]);
    oval(122, 53, 39, 10, [253, 250, 229], [209, 232, 233]);
    oval(110, 45, 17, 15, [253, 250, 229], [209, 232, 233]);
  }
  oval(256, 229, 140, 21, [91, 61, 58]);
  oval(256, 215, 136, 24, [164, 176, 128], [63, 83, 68]);
  oval(95, 205, 18, 19, [197, 123, 79], [107, 60, 49]);
  oval(86, 178, 15, 11, [127, 163, 91], [59, 96, 65]);
  oval(105, 169, 16, 14, [145, 172, 88], [69, 108, 65]);
  if (night) {
    oval(231, 173, 68, 42, warm, amber);
    oval(270, 192, 51, 19, cream, shadow);
    oval(252, 202, 63, 13, warm, amber);
  } else {
    oval(193, 169, 25, 44, warm, amber);
    oval(253, 162, 46, 52, warm, amber);
    oval(257, 172, 25, 36, cream, shadow);
    oval(224, 202, 19, 12, cream, shadow);
    oval(279, 202, 19, 12, cream, shadow);
    oval(299, 150, 18, 29, warm, amber);
    oval(304, 136, 15, 15, cream, shadow);
  }
  const cx = night ? 271 : 251;
  const cy = night ? 151 : 113;
  for (const direction of [-1, 1]) {
    const ear = cx + 37 * direction;
    oval(ear, cy - 33, 17, 25, warm, amber);
    oval(ear, cy - 35, 10, 15, [242, 165, 146], [187, 91, 91]);
  }
  oval(cx, cy, 60, 43, warm, amber);
  for (const direction of [-1, 1]) {
    const eye = cx + 23 * direction;
    oval(cx + 18 * direction, cy + 18, 24, 16, cream, shadow);
    if (night) {
      oval(eye, cy - 1, 11, 3, ink);
    } else {
      oval(eye, cy - 4, 12, 14, ink);
      oval(eye - 3, cy - 8, 4, 4, [255, 249, 235]);
    }
  }
  oval(cx, cy + 11, 7, 5, [222, 112, 110], [159, 76, 80]);
  const name = night ? 'night' : 'day';
  writeFileSync(join(__dirname, '../assets', `pet_${name}.png`), PNG.sync.write(png));
}
