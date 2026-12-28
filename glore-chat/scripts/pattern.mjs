import * as icons from "lucide-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { writeFileSync } from "node:fs";
const names =
  "Rocket Heart Headphones Cat Send Sun CloudMoon Pizza Cherry Fish Camera Music Croissant Sparkles Gamepad2 Bird Popsicle PartyPopper Mountain TentTree Coffee HeartHandshake PawPrint Lollipop Sailboat SmilePlus Cake Star Gift Balloon Rainbow Flower2 Ghost TreePalm CloudSun Bike Apple MoonStar Umbrella Telescope Snail Plane Shell Guitar Smile Flower Origami Snowflake Crown Gem Citrus Leaf MessageCircleHeart IceCreamCone Satellite Drama Cookie Rabbit Puzzle Clapperboard Dog Stars FishSymbol Palmtree".split(
    " ",
  );
let art =
  '<svg xmlns="http://www.w3.org/2000/svg" width="544" height="512" viewBox="0 0 544 512" stroke="#4879be" fill="none" stroke-linecap="round">';
let rand = 9473673;
function f() {
  rand = (48271 * rand) % 2147483647;
  return rand / 2147483647;
}
for (let j = 0; j < 8; j++)
  for (let i = 0; i < 8; i++) {
    const x = i * 68 + 28 + f() * 10 + (j % 2 ? 7 : -6),
      y = j * 64 + 25 + f() * 14,
      sz = 22 + f() * 16;
    const icon = icons[names[j * 8 + i]] || icons.Heart;
    const svg = renderToStaticMarkup(
      createElement(icon, {
        size: sz,
        color: "#4879be",
        strokeWidth: (1.55 * 24) / sz,
      }),
    ).replace(/ class="[^"]+"/g, "");
    art +=
      '<g transform="translate(' +
      Math.round(x) +
      " " +
      Math.round(y) +
      ") rotate(" +
      Math.round(f() * 73 - 36) +
      ") translate(" +
      (-sz / 2).toFixed(1) +
      " " +
      (-sz / 2).toFixed(1) +
      ')">' +
      svg +
      "</g>";
    const u = 7 + i * 68 + Math.round(f() * 6),
      v = 6 + j * 64 + Math.round(f() * 13);
    art +=
      '<g transform="translate(' +
      u +
      " " +
      v +
      ')" stroke-width="1.45">' +
      (f() < 0.33
        ? '<path d="M0 -5Q0 0 -4 0Q0 0 0 5Q0 0 4 0Q0 0 0 -5Z"/>'
        : f() < 0.55
          ? '<circle r="2.2"/>'
          : '<path d="M-3 0H3M0 -3V3"/>') +
      "</g>";
    if (f() > 0.4)
      art +=
        '<circle cx="' +
        (u + 22) +
        '" cy="' +
        (v - 5) +
        '" r="1" stroke-width="1.5"/>';
  }
writeFileSync("public/pattern.svg", art + "</svg>");
