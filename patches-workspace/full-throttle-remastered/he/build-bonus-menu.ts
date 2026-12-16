import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PNG } from "pngjs";
import {
  centeredText,
  inPolygon,
  type Pixel,
  type Point,
  paint,
  pixel,
  type Rect,
} from "./artwork.ts";
import { visualOrder } from "./render-hebrew.ts";
import type { RgbaImage } from "./ui-atlas.ts";

interface Label {
  box: Rect;
  text: string;
  points: number;
  background: Pixel;
  ink: "dark" | "light";
  angle?: number;
  polygon?: Point[];
  solid?: boolean;
}

const pale = [179, 164, 171, 255] as const;
const dark = [25, 22, 25, 255] as const;
const mauve = [116, 101, 107, 255] as const;
const white = [224, 215, 216, 255] as const;

function redraw(image: RgbaImage, label: Label) {
  const { box, background, ink, polygon } = label;
  for (let y = box[1]; y < box[3]; y++) {
    for (let x = box[0]; x < box[2]; x++) {
      if (polygon && !inPolygon(polygon, x, y)) continue;
      const [r, g, b, a] = pixel(image, x, y);
      const level = (r + g + b) / 3;
      if (a > 160 && (label.solid || (ink === "dark" ? level < 147 : level > 112))) {
        paint(image, x, y, [background[0], background[1], background[2], a]);
      }
    }
  }
  centeredText(image, box, [visualOrder(label.text)], {
    points: label.points,
    angle: label.angle,
    fill: ink === "dark" ? "#1f191c" : "#e4d9de",
  });
}

const jacket: Label[] = [
  {
    box: [572, 80, 1250, 348],
    text: "תוספות",
    points: 155,
    angle: -13,
    background: pale,
    ink: "dark",
    polygon: [
      [572, 111],
      [701, 80],
      [866, 83],
      [1015, 120],
      [1141, 173],
      [1250, 246],
      [1162, 346],
      [1043, 294],
      [912, 247],
      [763, 236],
      [602, 265],
    ],
  },
  { box: [692, 343, 784, 400], text: "כבוי", points: 41, angle: 7, background: mauve, ink: "dark" },
  { box: [478, 511, 660, 566], text: "אמנות", points: 48, angle: 6, background: pale, ink: "dark" },
  {
    box: [516, 580, 641, 711],
    text: "קונספט",
    points: 39,
    angle: 5,
    background: pale,
    ink: "dark",
  },
  {
    box: [958, 600, 1113, 679],
    text: "תיבת",
    points: 55,
    angle: 12,
    background: mauve,
    ink: "light",
    polygon: [
      [956, 629],
      [1005, 610],
      [1061, 600],
      [1114, 599],
      [1107, 651],
      [1033, 657],
      [970, 684],
    ],
  },
  {
    box: [1020, 793, 1157, 867],
    text: "נגינה",
    points: 53,
    angle: 12,
    background: mauve,
    ink: "light",
    polygon: [
      [1020, 819],
      [1082, 809],
      [1144, 790],
      [1158, 842],
      [1094, 861],
      [1024, 867],
    ],
  },
  {
    box: [620, 825, 829, 916],
    text: "חזרה",
    points: 81,
    angle: -12,
    background: pale,
    ink: "dark",
    polygon: [
      [620, 826],
      [685, 819],
      [755, 835],
      [829, 868],
      [805, 916],
      [730, 888],
      [624, 886],
    ],
  },
];

const buttons: Label[] = [
  {
    box: [115, 1138, 275, 1213],
    text: "תיבת",
    points: 55,
    angle: 12,
    background: mauve,
    ink: "dark",
    solid: true,
    polygon: [
      [114, 1167],
      [176, 1140],
      [270, 1135],
      [274, 1184],
      [193, 1196],
      [133, 1217],
    ],
  },
  {
    box: [186, 1322, 327, 1401],
    text: "נגינה",
    points: 53,
    angle: 12,
    background: mauve,
    ink: "dark",
    solid: true,
    polygon: [
      [184, 1347],
      [248, 1335],
      [313, 1318],
      [327, 1376],
      [259, 1394],
      [187, 1402],
    ],
  },
  {
    box: [1090, 1147, 1309, 1240],
    text: "חזרה",
    points: 81,
    angle: -12,
    background: dark,
    ink: "light",
    polygon: [
      [1091, 1147],
      [1171, 1144],
      [1236, 1157],
      [1306, 1189],
      [1284, 1238],
      [1207, 1213],
      [1102, 1208],
    ],
  },
  {
    box: [1594, 1136, 1692, 1193],
    text: "כבוי",
    points: 41,
    angle: 7,
    background: mauve,
    ink: "dark",
  },
  {
    box: [62, 1504, 247, 1562],
    text: "אמנות",
    points: 48,
    angle: 6,
    background: dark,
    ink: "light",
    solid: true,
  },
  {
    box: [105, 1571, 222, 1705],
    text: "קונספט",
    points: 37,
    angle: 5,
    background: dark,
    ink: "light",
    solid: true,
  },
  {
    box: [357, 1513, 464, 1561],
    text: "חדש!",
    points: 41,
    angle: 7,
    background: [225, 104, 40, 255],
    ink: "light",
  },
  {
    box: [39, 1818, 116, 1877],
    text: "פעיל",
    points: 37,
    angle: 8,
    background: white,
    ink: "dark",
  },
];

function commentaryBadge(image: RgbaImage, center: Point, hover: boolean) {
  const [cx, cy] = center;
  for (let y = cy - 135; y <= cy + 135; y++) {
    for (let x = cx - 135; x <= cx + 135; x++) {
      const distance = Math.hypot(x - cx, y - cy);
      if (distance < 93 || distance > 132) continue;
      const [, , , a] = pixel(image, x, y);
      const fill = hover ? pale : dark;
      paint(image, x, y, [fill[0], fill[1], fill[2], a]);
    }
  }
  const fill = hover ? "#211c20" : "#e4d9de";
  centeredText(image, [cx - 75, cy - 132, cx + 75, cy - 89], [visualOrder("הערות")], {
    points: 37,
    fill,
  });
  centeredText(image, [cx - 90, cy + 86, cx + 90, cy + 129], [visualOrder("המפתחים")], {
    points: 34,
    fill,
  });
}

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error("Usage: bun build-bonus-menu.ts ATLAS_EXPORT OUTPUT");
const directory = "ui/bonusmenu/en";
mkdirSync(join(output, directory), { recursive: true });
for (let i = 0; i < 2; i++) {
  const name = `en_bonusmenu_bundle_pk_a0${i}.png`;
  const image = PNG.sync.read(readFileSync(join(input, directory, name)));
  for (const label of jacket) {
    if (i === 0 || label.text !== "כבוי") redraw(image, label);
  }
  if (i === 0) {
    for (const label of buttons) redraw(image, label);
    commentaryBadge(image, [636, 1254], true);
  } else {
    redraw(image, {
      box: [702, 343, 778, 400],
      text: "פעיל",
      points: 39,
      angle: 7,
      background: white,
      ink: "dark",
    });
  }
  commentaryBadge(image, [885, 467], false);
  writeFileSync(join(output, directory, name), PNG.sync.write(image));
}
