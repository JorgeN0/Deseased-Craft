// Writes 16x16 item textures for the gore items. Usage: node gore_textures.js <textures/item folder>
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const out = process.argv[2];

function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(rows, palette) {
  const h = rows.length, w = 16, raw = Buffer.alloc(h * (1 + w * 4));
  rows.forEach((row, y) => {
    row = (row + '................').slice(0, 16);
    raw[y * (1 + w * 4)] = 0;
    for (let x = 0; x < w; x++) {
      const c = palette[row[x]] || [0, 0, 0, 0], o = y * (1 + w * 4) + 1 + x * 4;
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = c.length > 3 ? c[3] : 255;
    }
  });
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BLOOD = { r: hex('#7a0e0e'), R: hex('#b81616'), w: hex('#ece4d0') };

const items = {
  intestines: {
    pal: Object.assign({ d: hex('#5a1418'), p: hex('#c25a66'), l: hex('#e3949c'), h: hex('#f6c9cd') }, BLOOD),
    rows: [
      '................',
      '.....dddddd.....',
      '...ddpppppldd...',
      '..dpplhhllppd...',
      '..dpldddddlpd...',
      '.dplddpppddlpd..',
      '.dpldpllhpdlpd..',
      '.dpldplddpdlpd..',
      '.dpldpdrrdpdlpd.',
      '..dpldppppdlpd..',
      '..dplddddddlpd..',
      '...dpplllllpd...',
      '....ddpppppd.r..',
      '...r..ddddd.rR..',
      '..rR.........r..',
      '................'
    ]
  },
  severed_arm: {
    pal: Object.assign({ s: hex('#d6a57c'), S: hex('#a8774f'), b: hex('#3c5a78'), B: hex('#273d55') }, BLOOD),
    rows: [
      '................',
      '.............rr.',
      '...........rRwr.',
      '..........bRwRr.',
      '.........bbBRr..',
      '........bbBBr...',
      '.......sbbB.....',
      '......sssB......',
      '.....sssS.......',
      '....sssS........',
      '...sssS.........',
      '..sssSS.........',
      '.ssssS..........',
      'sSsSS...........',
      '.s.S............',
      '................'
    ]
  },
  severed_leg: {
    pal: Object.assign({ p: hex('#4d4a38'), P: hex('#36342a'), k: hex('#3b2a1a'), K: hex('#21170d') }, BLOOD),
    rows: [
      '................',
      '............rr..',
      '..........rRwRr.',
      '.........pRwRr..',
      '........ppPr....',
      '.......ppPP.....',
      '......ppPP......',
      '.....ppPP.......',
      '....ppPP........',
      '...ppPP.........',
      '..kkkK..........',
      '.kkkkK..........',
      'kkkkkKK.........',
      'kkkkkkK.........',
      '.KKKKKK.........',
      '................'
    ]
  }
};
fs.mkdirSync(out, { recursive: true });
for (const [name, it] of Object.entries(items)) {
  const file = path.join(out, name + '.png');
  fs.writeFileSync(file, png(it.rows, it.pal));
  console.log('wrote ' + file + ' (' + fs.statSync(file).size + ' bytes)');
}
