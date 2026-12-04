// Placeholder product screenshots, drawn as SVG so the seeded site looks finished.
// Replace them with real screenshots from the Media library.

const INK = "#1D2433";

function wrap(body: string, w = 640, h = 400) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2.5}" height="${h * 2.5}">${body}</svg>`;
}
const r = (x: number, y: number, w: number, h: number, fill: string, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const bar = (x: number, y: number, w: number, h: number, op: number, fill = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}" opacity="${op}"/>`;
const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, sw = 1, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;

export function harbourBoard(acc: string) {
  let s = r(0, 0, 640, 400, "#FFFFFF") + r(0, 0, 640, 36, "#F2F4F7");
  s += `<circle cx="20" cy="18" r="6" fill="${INK}"/>` + bar(34, 14, 56, 8, 0.8) + bar(112, 14, 34, 8, 0.22) + bar(156, 14, 40, 8, 0.22) + bar(206, 14, 30, 8, 0.22);
  s += `<rect x="468" y="9" width="152" height="18" rx="9" fill="#FFFFFF"/>` + r(0, 36, 132, 364, "#F8F9FB") + line(132, 36, 132, 400, "#E4E7EC");
  const labels = [[72, 48], [64, 40], [80, 52], [58, 44], [70, 36], [66, 50], [76, 42], [60, 46]];
  labels.forEach(([a, b], i) => (s += bar(14, 54 + i * 40, a, 7, 0.75) + bar(14, 66 + i * 40, b, 6, 0.3)));
  for (let x = 180; x <= 600; x += 60) s += line(x, 44, x, 392, "#EEF0F3");
  const bars: [number, number, number, boolean][] = [
    [0, 150, 150, true], [0, 318, 96, false], [0, 430, 150, false],
    [1, 168, 92, false], [1, 276, 170, true], [1, 462, 120, false],
    [2, 150, 64, false], [2, 230, 120, false], [2, 366, 60, true], [2, 442, 140, false],
    [3, 196, 200, false], [3, 412, 180, true],
    [4, 150, 110, true], [4, 276, 80, false],
    [5, 210, 140, false],
    [6, 150, 90, false], [6, 256, 150, true],
    [7, 180, 120, false], [7, 316, 60, false],
  ];
  for (const [row, x, w, hot] of bars) s += `<rect x="${x}" y="${52 + row * 40}" width="${w}" height="22" rx="5" fill="${hot ? acc : INK}" opacity="${hot ? 1 : 0.12}"/>`;
  s += line(372, 40, 372, 396, acc, 1.5, 'stroke-dasharray="3 3"') + `<circle cx="372" cy="42" r="4" fill="${acc}"/>`;
  s += `<rect x="440" y="244" width="184" height="140" rx="10" fill="#EEF1F5" stroke="#E2E6EC"/>` + bar(456, 258, 60, 6, 0.5);
  s += `<path d="M462 362 C 492 336, 500 312, 532 306 S 580 276, 604 266" fill="none" stroke="${acc}" stroke-width="2.5" stroke-linecap="round"/>`;
  s += `<circle cx="462" cy="362" r="5" fill="${INK}"/><circle cx="604" cy="266" r="5" fill="${INK}"/><circle cx="532" cy="306" r="6" fill="#FFFFFF" stroke="${acc}" stroke-width="2.5"/>`;
  return wrap(s);
}

export function phoneApp(acc: string, bg = "#EEF1F5") {
  let s = r(0, 0, 640, 400, bg);
  s += `<rect x="226" y="12" width="188" height="376" rx="28" fill="${INK}"/><rect x="232" y="18" width="176" height="364" rx="22" fill="#FFFFFF"/>` + bar(296, 26, 48, 6, 1);
  s += bar(248, 46, 70, 8, 0.85) + bar(248, 60, 104, 6, 0.3) + `<rect x="248" y="78" width="144" height="6" rx="3" fill="#E6E9EE"/><rect x="248" y="78" width="92" height="6" rx="3" fill="${acc}"/>`;
  const rows = [[96, 60, true], [80, 48, true], [104, 66, true], [70, 40, false], [90, 56, false]] as const;
  rows.forEach(([a, b, done], i) => {
    const y = 98 + i * 30;
    s += done
      ? `<circle cx="258" cy="${y + 8}" r="8" fill="${acc}"/><path d="M254 ${y + 8} l3 3 l6 -6" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<circle cx="258" cy="${y + 8}" r="8" fill="#FFFFFF" stroke="#C9CED6" stroke-width="1.5"/>`;
    s += bar(274, y + 2, a, 6, 0.7) + bar(274, y + 12, b, 5, 0.25);
  });
  s += `<rect x="248" y="258" width="44" height="44" rx="6" fill="#E4E7EC"/><rect x="298" y="258" width="44" height="44" rx="6" fill="#D9DEE5"/><rect x="348" y="258" width="44" height="44" rx="6" fill="none" stroke="#C3C9D2" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  s += line(364, 280, 376, 280, "#9AA3B2", 1.5) + line(370, 274, 370, 286, "#9AA3B2", 1.5);
  s += `<rect x="248" y="322" width="144" height="36" rx="10" fill="${INK}"/>` + bar(290, 337, 60, 6, 1, "#FFFFFF");
  s += `<rect x="60" y="246" width="146" height="58" rx="12" fill="#FFFFFF" stroke="#E2E6EC"/><circle cx="82" cy="275" r="6" fill="${acc}"/>` + bar(98, 264, 84, 7, 0.75) + bar(98, 278, 58, 6, 0.3);
  s += `<rect x="434" y="84" width="152" height="118" rx="12" fill="#FFFFFF" stroke="#E2E6EC"/><rect x="444" y="94" width="132" height="68" rx="6" fill="#E4E7EC"/>`;
  s += `<path d="M444 150 L478 122 L500 140 L522 118 L576 154 L576 162 L444 162 Z" fill="#D3D8DF"/><circle cx="512" cy="128" r="13" fill="none" stroke="${acc}" stroke-width="2.5"/>`;
  s += bar(444, 174, 92, 6, 0.6) + bar(444, 186, 60, 5, 0.25);
  return wrap(s);
}

export function quillReport(acc: string) {
  let s = r(0, 0, 640, 400, "#F4F5F7") + `<rect x="40" y="28" width="560" height="344" rx="10" fill="#FFFFFF" stroke="#E1E4E8"/>`;
  s += `<path d="M41 70 L41 38 Q41 29 50 29 L590 29 Q599 29 599 38 L599 70 Z" fill="#F6F8FA"/>` + line(40, 70, 600, 70, "#E4E7EC");
  s += `<circle cx="66" cy="50" r="10" fill="${INK}"/>` + bar(84, 46, 64, 8, 0.8) + bar(156, 46, 120, 8, 0.25) + `<rect x="528" y="44" width="48" height="12" rx="6" fill="${acc}" opacity=".18"/>`;
  s += `<rect x="64" y="90" width="12" height="12" rx="3" fill="${INK}" opacity=".75"/>` + bar(84, 93, 54, 6, 0.6) + `<rect x="164" y="90" width="12" height="12" rx="3" fill="${acc}"/>` + bar(184, 93, 46, 6, 0.6) + `<rect x="256" y="90" width="12" height="12" rx="3" fill="${INK}" opacity=".2"/>` + bar(276, 93, 40, 6, 0.6);
  s += line(64, 118, 576, 118, "#E4E7EC");
  const rows: [number, number, boolean][] = [[180, 90, false], [150, 120, true], [210, 70, false], [130, 100, true], [170, 80, false]];
  rows.forEach(([a, b, fail], i) => {
    const y = 128 + i * 28;
    s += `<circle cx="72" cy="${y + 8}" r="5" fill="${fail ? acc : INK}" opacity="${fail ? 1 : 0.25}"/>` + bar(88, y + 5, a, 6, 0.7) + bar(320, y + 5, b, 6, 0.25) + bar(528, y + 5, 40, 6, 0.3) + line(64, y + 20, 576, y + 20, "#EEF0F3");
  });
  s += `<rect x="64" y="274" width="512" height="78" rx="6" fill="#F6F8FA"/>` + bar(80, 288, 210, 5, 0.4) + `<rect x="64" y="300" width="512" height="18" fill="${acc}" opacity=".12"/>` + bar(80, 306, 268, 5, 1, acc) + bar(80, 326, 170, 5, 0.4) + bar(96, 340, 120, 5, 0.4);
  return wrap(s);
}

export function bookingCalendar(acc: string) {
  let s = r(0, 0, 640, 400, "#FFFFFF") + bar(24, 22, 110, 10, 0.85) + bar(144, 24, 60, 7, 0.3);
  s += `<rect x="372" y="18" width="22" height="18" rx="5" fill="#F2F4F7"/><rect x="400" y="18" width="22" height="18" rx="5" fill="#F2F4F7"/>`;
  for (let c = 0; c < 7; c++) s += bar(38 + c * 57, 50, 24, 6, 0.35);
  s += `<rect x="24" y="66" width="398" height="312" rx="8" fill="#F5F6F8"/>`;
  for (let c = 1; c < 7; c++) s += line(24 + c * 57, 66, 24 + c * 57, 378, "#FFFFFF", 2);
  for (let rr = 1; rr < 8; rr++) s += line(24, 66 + rr * 39, 422, 66 + rr * 39, "#FFFFFF", 2);
  const blocks: [number, number, number][] = [[0, 0, 2], [1, 1, 1], [2, 0, 1], [2, 3, 2], [3, 2, 2], [4, 0, 1], [4, 4, 2], [5, 1, 3], [6, 2, 1], [6, 5, 2], [0, 4, 1], [1, 5, 2]];
  for (const [c, row, h] of blocks) s += `<rect x="${27 + c * 57}" y="${69 + row * 39}" width="51" height="${h * 39 - 6}" rx="5" fill="${INK}" opacity=".1"/>`;
  s += `<rect x="198" y="264" width="51" height="72" rx="5" fill="${acc}"/>`;
  s += `<rect x="444" y="22" width="172" height="356" rx="12" fill="#F5F6F8"/>` + bar(460, 42, 90, 9, 0.85) + bar(460, 58, 120, 6, 0.3) + line(460, 82, 600, 82, "#E4E7EC");
  s += bar(460, 98, 70, 6, 0.45) + bar(560, 98, 40, 6, 0.6) + bar(460, 122, 84, 6, 0.45) + bar(568, 122, 32, 6, 0.6) + bar(460, 146, 60, 6, 0.45) + bar(564, 146, 36, 6, 0.6) + line(460, 172, 600, 172, "#E4E7EC");
  s += bar(460, 188, 50, 8, 0.8) + bar(556, 188, 44, 8, 0.8) + `<rect x="460" y="214" width="140" height="34" rx="8" fill="#FFFFFF" stroke="#E2E6EC"/>` + bar(472, 228, 70, 6, 0.3);
  s += `<rect x="460" y="326" width="140" height="36" rx="10" fill="${acc}"/>` + bar(500, 341, 60, 6, 1, "#FFFFFF");
  return wrap(s);
}

export function tokenTable(acc: string) {
  let s = r(0, 0, 640, 400, "#FFFFFF") + r(0, 0, 150, 400, "#F7F8FA") + line(150, 0, 150, 400, "#E4E7EC") + bar(20, 24, 70, 8, 0.85);
  s += `<rect x="12" y="94" width="126" height="18" rx="5" fill="${acc}" opacity=".16"/>`;
  [[20, 56, 80, 0.5], [32, 78, 66, 0.35], [32, 100, 74, 0.6], [32, 122, 58, 0.35], [20, 148, 72, 0.5], [32, 170, 60, 0.35], [32, 192, 82, 0.35], [20, 218, 64, 0.5]].forEach(([x, y, w, o]) => (s += bar(x, y, w, 6, o)));
  s += bar(176, 22, 46, 7, 0.8) + bar(240, 22, 52, 7, 0.3) + bar(310, 22, 40, 7, 0.3) + `<rect x="176" y="40" width="46" height="2" fill="${acc}"/>` + line(150, 48, 640, 48, "#E4E7EC");
  const sw = [acc, INK, "#4B5565", "#9AA3B2", "#D0D5DD", "#EEF1F5", "#FFFFFF", acc];
  const nw = [118, 96, 132, 104, 88, 124, 92, 110];
  sw.forEach((c, i) => {
    const y = 64 + i * 38;
    s += `<rect x="176" y="${y}" width="26" height="26" rx="6" fill="${c}" ${c === "#FFFFFF" ? 'stroke="#D0D5DD"' : ""} ${i === 7 ? 'opacity=".35"' : ""}/>`;
    s += bar(216, y + 5, nw[i], 7, 0.7) + bar(216, y + 17, 64, 5, 0.28);
    for (let k = 0; k < 1 + (i % 3); k++) s += `<rect x="${470 + k * 30}" y="${y + 8}" width="24" height="10" rx="5" fill="${INK}" opacity=".08"/>`;
    s += line(176, y + 33, 616, y + 33, "#EEF0F3");
  });
  return wrap(s);
}

export function runDetail(acc: string) {
  let s = r(0, 0, 560, 500, "#FFFFFF") + bar(28, 28, 120, 10, 0.85) + bar(28, 46, 180, 7, 0.3);
  s += `<rect x="452" y="26" width="80" height="22" rx="11" fill="${acc}" opacity=".14"/>` + bar(466, 34, 52, 6, 1, acc) + line(28, 76, 532, 76, "#E4E7EC");
  s += `<rect x="24" y="230" width="200" height="42" rx="8" fill="${acc}" opacity=".08"/>` + line(44, 110, 44, 452, "#D3D8DF", 2);
  const stops: [number, "done" | "now" | "next", number][] = [[110, "done", 110], [180, "done", 96], [250, "now", 124], [320, "next", 88], [390, "next", 104], [452, "next", 92]];
  for (const [y, st, w] of stops) {
    s += st === "done" ? `<circle cx="44" cy="${y}" r="7" fill="${INK}"/>` : st === "now" ? `<circle cx="44" cy="${y}" r="7" fill="#FFFFFF" stroke="${acc}" stroke-width="2.5"/>` : `<circle cx="44" cy="${y}" r="7" fill="#FFFFFF" stroke="#C9CED6" stroke-width="1.5"/>`;
    s += bar(64, y - 8, w, 7, st === "now" ? 0.8 : 0.7) + (st === "now" ? bar(64, y + 4, 60, 6, 1, acc) : bar(64, y + 4, 60, 6, 0.3));
  }
  s += `<rect x="240" y="96" width="296" height="376" rx="12" fill="#EEF1F5"/>`;
  s += `<path d="M240 200 L536 160" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/><path d="M330 96 L380 472" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/><path d="M240 380 C 340 360, 420 330, 536 340" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>`;
  s += `<path d="M270 440 C 300 400, 320 360, 352 330 S 420 260, 440 220 S 480 150, 510 120" fill="none" stroke="${acc}" stroke-width="2.5" stroke-linecap="round"/><path d="M270 440 C 300 400, 320 360, 352 330" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
  s += `<circle cx="270" cy="440" r="6" fill="${INK}"/><circle cx="440" cy="220" r="6" fill="#FFFFFF" stroke="${INK}" stroke-width="1.5"/><circle cx="510" cy="120" r="6" fill="${INK}"/><circle cx="352" cy="330" r="8" fill="#FFFFFF" stroke="${acc}" stroke-width="2.5"/>`;
  s += `<rect x="366" y="300" width="86" height="24" rx="12" fill="${INK}"/>` + bar(378, 309, 60, 6, 1, "#FFFFFF");
  return wrap(s, 560, 500);
}
