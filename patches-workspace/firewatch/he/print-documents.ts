import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { displayText, withoutNiqqud } from "./glyph.ts";
import { jackets } from "./jackets.ts";
import { journals } from "./journals.ts";

export function printDocuments(dir: string, entry: (id: string) => string) {
  const ivory = "#eae0ce",
    cream = "#c8c5b1",
    black = "#2c2422",
    yellow = "#e3d689",
    red = "#943226",
    blue = "#283953";
  const catalog = (id: number) => entry("353:" + id);
  const heb = (s: string) => displayText("Brian Henry Delilah Wapiti Thorofare Jonesy", s);
  function sheet(name: string, size = 2048, height = size) {
    const canvas = createCanvas(size, height),
      c = canvas.getContext("2d");
    c.scale(size / 1000, size / 1000);
    const save = () => writeFileSync(join(dir, name + ".png"), canvas.toBuffer("image/png"));
    function box(
      x: number,
      y: number,
      w: number,
      h: number,
      body: string,
      bg = ivory,
      ink = black,
      max = 33,
      face = "print",
      angle = 0
    ) {
      assert(body.trim(), name);
      c.save();
      c.translate(x + w / 2, y + h / 2);
      c.rotate((angle * Math.PI) / 180);
      c.translate(-w / 2, -h / 2);
      if (bg) {
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);
      }
      const pad = Math.min(12, w * 0.04, h * 0.08),
        limit = w - 2 * pad;
      c.fillStyle = ink;
      const paragraphs = body
        .trim()
        .split(/\r?\n/)
        .map((t) => t.trim().replace(/\s+/g, " "));
      const center = face === "sign";
      let font = max,
        lines: string[] = [],
        lh = 0;
      for (; font >= 4; font -= 0.5) {
        c.font =
          (center ? "bold " : "") +
          font +
          "px " +
          (face === "pen" ? "Hand, FirewatchHebrew" : "FirewatchHebrew");
        lines = [];
        lh = font * (face === "pen" ? 1.32 : 1.39);
        for (const para of paragraphs) {
          let line = "";
          for (const word of para.split(" ")) {
            if (line && c.measureText(line + " " + word).width > limit) {
              lines.push(line);
              line = "";
            }
            line += (line ? " " : "") + word;
          }
          lines.push(line);
        }
        if (lines.length * lh <= h - 2 * pad && lines.every((l) => c.measureText(l).width <= limit))
          break;
      }
      assert(font >= 4, name + " " + body.slice(0, 35));
      c.textAlign = center ? "center" : "right";
      c.textBaseline = "middle";
      const top = center ? (h - lh * lines.length) / 2 : pad;
      for (const [i, line] of lines.entries()) {
        c.direction = /[א-ת]/.test(line) ? "rtl" : "ltr";
        c.fillText(line, center ? w / 2 : w - pad, top + (i + 0.45) * lh, limit);
      }
      c.restore();
    }
    function sign(
      x: number,
      y: number,
      w: number,
      h: number,
      s: string,
      paper: string,
      ink = black,
      max = 70,
      angle = 0
    ) {
      box(x, y, w, h, heb(s), paper, ink, max, "sign", angle);
    }
    return { c, save, box, sign };
  }
  for (const [day, body] of Object.entries(journals)) {
    const { box, save, sign } = sheet("Doc_HenryJournalDay" + day);
    const full = day === "1";
    box(
      55,
      87,
      full ? 902 : 704,
      day === "1" ? 875 : 786,
      displayText("Jules Julia Henry Delilah Two Forks Thorofare Melbourne Lander Susan", body)
        .split("\n")
        .join("\n\n"),
      cream,
      black,
      26
    );
    if (!full) sign(824, 95, 121, 60, "גַּב", cream, "#817c70", 30);
    save();
  }
  for (const [name, id] of [
    ["Index_CaveKeys", "מַפְתְּחוֹת הַמְּעָרָה\nלָמָּה לִגְנֹב אוֹתָם??\nלָמָּה לְהַחְבִּיא אוֹתָם?"],
    ["Index_BrianGoodwin2", "בְּרַאיַן מֵת. לָמָּה? לָמָּה?"],
    ["index_Tape", "הַקַּלֶּטֶת\nיֵשׁ עוֹד עֻתָּקִים?\nמָה עוֹד הֻקְלַט?"],
    ["Index_TrackingDevice", "מַכְשִׁיר מַעֲקָב\nאַחֲרֵי מִי עוֹד הֵם עוֹקְבִים?"],
    ["Index_oldwalkietalkie", "מַכְשִׁיר הַקֶּשֶׁר הַיָּשָׁן\nמַאֲזִינִים לוֹ?\nהַחָדָשׁ בָּטוּחַ?"],
    ["Index_RonDave", "רוֹן וְדֵיְב\nחֲבֵרִים אוֹ ??\nעוֹבְדִים בִּשְׁבִילָם?"],
    ["Index_BrianGoodwin", "בְּרַאיַן גּוּדְוִין\nגַּם אַחֲרֵי מִשְׁפַּחַת גּוּדְוִין עָקְבוּ?"],
    ["Index_WaveReceiver", "מַקְלֵט גַּלִּים\nהֵם רוֹצִים אוֹתוֹ בַּחֲזָרָה.\nמִי?"],
    ["Index_missingpersonGoodwin", "נֶעֱדָר\nנִרְאָה לָאַחֲרוֹנָה בָּאֲגַם.\nעוֹד נֶעֱדָרִים? הַנְּעָרוֹת?"],
    ["Index_Day77", "מִי מַאֲזִין לָנוּ?"],
    [
      "Index_FirefighterLetter",
      "תַּחֲנַת וָאפִּיטִי\nדָּאֲגוּ מִשְּׂרֵפוֹת.\nיָדְעוּ שֶׁהֵם עַל הַכַּוֶּנֶת?\nמַשְׁמִידִים רְאָיוֹת??\nמְנַסִּים לְהַפִּיל עָלֵינוּ אֶת הַתִּיק??",
    ],
    ["Index_WapitiClipboard", "תַּחֲנַת וָאפִּיטִי\n״בְּבַעֲלוּת הַמֶּמְשָׁל״\n״שֶׁטַח בְּפִקּוּחַ״"],
    ["Index_Reports", "דּוּחוֹת הָאֲתָר\nיוֹדְעִים יוֹתֵר מִדַּי.\nדְּלַיְלָה מְשַׁקֶּרֶת?"],
    ["Index_TeenNote", "הַפֶּתֶק שֶׁל הַנְּעָרוֹת\nזֶה בֶּאֱמֶת הָיָה דּוֹב?\nהַנְּעָרוֹת מְעֹרָבוֹת?\nמַפְלִילִים אוֹתִי בַּתְּקִיפָה?"],
    ["Index_ClipboardElk", "מַעֲקָב אַחֲרֵי נִבְדָּקִים\nאֲנִי וּדְלַיְלָה?\nמִי עוֹד? הַנְּעָרוֹת?"],
  ]) {
    const { box, c, save } = sheet(name);
    c.fillStyle = "#f2e6d2";
    c.fillRect(38, 80, 925, 499);
    for (let y = 130; y < 580; y += 54) {
      c.fillStyle = "#99abae";
      c.fillRect(38, y, 925, 2);
    }
    box(55, 82, 885, 487, heb(id), "", black, 56, "sign");
    save();
  }
  for (const [name, id, x, y, w, h, paper, hand] of [
    ["SiteReport_Delilah", 587, 80, 89, 636, 794, ivory, false],
    ["SiteReport_Henry", 517, 83, 92, 624, 795, ivory, false],
    ["Doc_ReportHenryScrewupA", 882, 101, 92, 609, 493, ivory, false],
    ["Doc_ReportHenryScrewupB", 904, 100, 95, 604, 696, "#c2af98", false],
    ["Doc_ReportDelilahScrewup", 906, 80, 91, 613, 586, ivory, false],
    ["Doc_ReportDelilahScrewupB", 903, 91, 91, 615, 278, ivory, false],
    ["Doc_GoodwinLogDay1", 891, 66, 53, 638, 903, "#ddceba", true],
    ["Doc_GoodwinLogDay2", 913, 55, 46, 668, 878, yellow, true],
    ["Doc_GoodwinLogDay3", 874, 63, 36, 639, 913, "#e2d4bf", true],
    ["Doc_GoodwinLogDay4", 925, 49, 40, 651, 932, yellow, true],
    ["note_NedToHenry", 877, 312, 63, 654, 580, "#f3e99f", true],
    ["note_winterchecklist", 916, 322, 103, 629, 835, "#eae5dd", true],
    ["Doc_ScienceReport", 618, 30, 62, 696, 861, "#eadfd0", false],
  ] as const) {
    const { box, save } = sheet(name);
    const report = name.includes("Report") && id !== 618;
    let text = catalog(id);
    if (report) text = heb("—— דּוּחַ תַּצְפִּית ——") + "\n" + text;
    box(x, y, w, h, text, paper, black, hand ? 39 : 25, hand ? "pen" : "print");
    save();
  }
  for (const [name, bg] of [
    ["Doc_MissingPerson", "#c6a76e"],
    ["Doc_MissingPersonScoutCamp", "#ded0b8"],
  ]) {
    const { box, sign, save } = sheet(name);
    const lines = catalog(502).split(/\s*\n\s*/);
    assert.equal(lines.length, 11);
    sign(193, 31, 490, 66, "הוֹדָעָה מְיֻחֶדֶת", bg, black, 37);
    sign(69, 142, 630, 90, "נֶעֱדָר", bg);
    box(380, 249, 313, 345, lines.slice(1, 8).join("\n"), bg, black, 20);
    box(88, 622, 595, 195, lines.slice(8, 10).join("\n"), bg, black, 22);
    box(80, 857, 610, 111, lines[10].replace("(307)", "\n(307)"), "#37291b", "#f7e3b5", 21, "sign");
    save();
  }
  {
    const { box, sign, save } = sheet("BrianPostCard");
    sign(33, 20, 654, 354, "לַנְדֶר", "#e5d3a9", "#aa4e1d", 201);
    sign(39, 377, 397, 91, "וַיוֹמִינְג", "#ead8b2", blue, 56);
    box(28, 506, 335, 488, catalog(647), "#f1e9e1", blue, 25, "pen");
    sign(596, 519, 103, 124, "בּוּל", "#eeeae4");
    save();
  }
  {
    const { box, sign, save } = sheet("Doc_FathersDayCard", 2048, 1024);
    sign(113, 27, 111, 65, "לְאַבָּא", "#fff0cb", blue, 28);
    box(224, 21, 158, 390, catalog(900).split(" ").slice(1).join(" "), "#fff0cb", red, 37, "sign");
    box(
      417,
      69,
      368,
      318,
      heb("19 בְּיוּנִי 1985\n\nיוֹם הָאָב שָׂמֵחַ!\n\nמְקַוֶּה שֶׁאֶרְאֶה אוֹתְךָ בַּקַּיִץ הַבָּא!\n\nבְּרַאיַן גּוּדְוִין"),
      "#ece1d3",
      black,
      24
    );
    save();
  }
  {
    const { box, sign, save } = sheet("Clipboard_wapiti", 1024);
    sign(828, 377, 203, 27, "תַּחֲנַת וָאפִּיטִי", "#566448", "#ffffff", 16, -90);
    box(181, 86, 495, 406, catalog(642), "#e3dace", black, 24, "print", -90);
    save();
  }
  {
    const { box, save } = sheet("Clipboard_ElkTracking", 1024);
    box(65, 83, 638, 452, catalog(613), "#d2ceca", black, 25);
    save();
  }
  {
    const { sign, save } = sheet("FoodSign", 512);
    for (const [i, s] of ["טוּ פוֹרְקְס", "סְפְּרוּס", "מוֹס פִּיק"].entries())
      sign(153, 116 + 302 * i, 668, 154, s, "#ffac3a", black, 91);
    save();
  }
  {
    const { sign, save } = sheet("SignWithLid_Stencil", 1024, 512);
    sign(43, 1, 930, 257, "וָאפִּיטִי", "#000000", "#ffffff", 158);
    save();
  }
  {
    const { sign, save } = sheet("dangersign2");
    sign(-130, 704, 380, 94, "הַיּוֹם", "#f9ae21", black, 66, 90);
    sign(193, 711, 460, 80, "סַכָּנַת שְׂרֵפָה", "#35221b", "#f7b922", 56, 90);
    sign(191, 561, 76, 49, "נְמוּכָה", "#20b578", black, 23, 20);
    sign(280, 645, 84, 52, "בֵּינוֹנִית", "#f7b01c", black, 22, 65);
    sign(278, 784, 86, 51, "גְּבוֹהָה", "#e46115", black, 23, 110);
    sign(170, 879, 118, 49, "קִיצוֹנִית", "#b30908", black, 23, 155);
    save();
  }
  {
    const { sign, save } = sheet("dangersign1");
    sign(495, 624, 626, 63, "מִנְעוּ שְׂרֵפוֹת יַעַר!", "#ffb523", black, 46, -105);
    save();
  }
  {
    const { sign, save } = sheet("Doc_NoFireworks");
    sign(72, 772, 635, 144, "הַפְעָלַת זִיקוּקִים אֲסוּרָה", "#ac3e13", "#fff2c9", 58);
    save();
  }
  {
    const { sign, save } = sheet("Doc_Bears");
    sign(51, 34, 570, 221, "אַתֶּם בַּשֶּׁטַח שֶׁלָּהֶם", "#c1a46b", "#6e3623", 74);
    sign(47, 699, 596, 157, "לִמְדוּ לִחְיוֹת לְצַד דּוּבִּים", "#55241a", "#efce8a", 64);
    save();
  }
  {
    const { sign, save } = sheet("Doc_Teddy", 1024);
    sign(47, 830, 638, 103, "דַּבֵּר בְּרַכּוּת וְשָׂא מַקֵּל גָּדוֹל", "#f6edd7", black, 31);
    sign(32, 934, 427, 38, "תֵּאוֹדוֹר רוּזְוֶלְט", "#f6edd7", black, 20);
    save();
  }
  {
    const { sign, save } = sheet("Doc_RadioSchematic");
    const grid = "#dbd9d0";
    sign(176, 106, 439, 100, "רַדְיוֹ גּוּדְוִין", grid, blue, 42);
    sign(221, 201, 353, 63, "עִם בְּרַאיַן וְנֶד", grid, blue, 30);
    sign(427, 255, 184, 41, "גָּבוֹהַּ מִדַּי!", grid, red, 23, -8);
    sign(586, 556, 164, 144, "חֲרִיגָה מֵהַמֶּתַח הַמְּרַבִּי", grid, red, 26);
    sign(54, 785, 226, 80, "מְעַנְיֵן אֲבָל שָׁגוּי", grid, red, 25, -6);
    sign(527, 893, 211, 83, "לֹא מְקֻבָּל", grid, red, 30);
    save();
  }
  {
    const { sign, box, save } = sheet("Doc_PlanForBackPack");
    const p = "#f0e1c4";
    box(51, 421, 239, 261, catalog(564), p, black, 24, "pen");
    sign(290, 53, 142, 58, "מִשְׁקֹלֶת נֶגְדִּית", p, black, 19);
    sign(204, 113, 72, 61, "גַּלְגַּל חֶבֶל", p, black, 16);
    sign(541, 143, 110, 46, "גַּלְגֶּלֶת", p, black, 23);
    sign(206, 278, 87, 48, "יַדִּית", p, black, 20);
    sign(469, 272, 213, 46, "בַּקָּרַת זָוִית", p, black, 20);
    sign(480, 457, 138, 61, "קֶרֶס מַגְנֵטִי", p, black, 20);
    box(468, 551, 186, 104, heb("בַּתַּרְמִיל:\nהַחֶבֶל שֶׁלִּי\nהַמַּצְלֵמָה שֶׁלָּנוּ"), "#e2e579", black, 20, "pen");
    save();
  }
  {
    const { sign, box, save } = sheet("Doc_GoodwinResearchSitePlan");
    sign(42, 26, 662, 125, "מֵידָע עַל אֲתַר הַמֶּחְקָר\nאֵיךְ לִפְרֹץ פְּנִימָה", yellow, black, 32);
    sign(54, 275, 145, 154, "שַׁעַר דְּרוֹמִי", yellow, black, 24);
    sign(510, 201, 237, 75, "גָּדֵר צְפוֹנִית", yellow, black, 26);
    sign(501, 302, 245, 103, "כְּנִיסָה רוֹפֶפֶת", yellow, black, 25);
    sign(203, 393, 340, 51, "תַּחֲנַת וָאפִּיטִי", yellow, black, 31);
    box(
      39,
      460,
      688,
      520,
      catalog(920)
        .split(/\s*\n\s*/)
        .slice(3)
        .join("\n"),
      yellow,
      black,
      44,
      "pen"
    );
    save();
  }
  {
    const { box, save } = sheet("Doc_WapitiClipboard");
    box(
      61,
      71,
      501,
      375,
      heb(`3.6.89 — יוֹם 64
ד׳: מוֹשָׁב בַּשּׁוּרָה הָרִאשׁוֹנָה — הַשְּׂרֵפָה הַגְּדוֹלָה שֶׁל הַשָּׁנָה
ה׳: ״מַמָּשׁ בּוֹעֵר״
12:15
ד׳: אֲנִי לֹא מְדַבֶּרֶת עִם תַּצְפִּיתָנִים אֲחֵרִים כְּמוֹ שֶׁאֲנִי מְדַבֶּרֶת אִתְּךָ. לֹא בְּאוֹתָהּ צוּרָה.
לְד׳ יֵשׁ רְגָשׁוֹת כְּלַפֵּי 2F? אוּלַי סְתָם שִׁכּוֹרָה.`),
      "#f3e6bc",
      black,
      24,
      "pen"
    );
    box(
      115,
      568,
      261,
      206,
      heb("מַסְלוּלֵי הָאֵשׁ\nצְפוֹן־מַעֲרָב — יָאפְּ בְּרוּק\nמֵעֵבֶר לַאֲגַם ג׳\nפִּסְגַּת בְּרִידְגֶ׳ר\nהַר גִ׳ים\nהַר שִׁיפּ"),
      "#f3e6bc",
      black,
      23,
      "pen"
    );
    box(
      62,
      778,
      314,
      182,
      heb("4.7.89\nד׳: חַג עַצְמָאוּת שָׂמֵחַ!\nה׳: זִיקוּקִים? (חָה חָה)\nד׳: כָּל הַלַּיְלָה!"),
      "#f3e6bc",
      black,
      22,
      "pen"
    );
    box(
      405,
      611,
      345,
      270,
      heb(
        "5.7.89 — יוֹם 70\nד׳: הָיִיתָ הוֹרֵג אֶת פּוֹל מַקַּרְטְנִי כְּדֵי לְהַחֲזִיר אֶת גִ׳ימִי הֶנְדְּרִיקְס?\nה׳: בְּוַדַּאי.\nד׳: גַּם אֲנִי! (גַּם אֲנִי)\nד׳: אֵיזוֹ מוּזִיקָה אַתָּה הֲכִי אוֹהֵב?\nלְשַׁבֵּשׁ? לְהַעֲבִיר מָקוֹם?"
      ),
      "#f3e6bc",
      black,
      22,
      "pen"
    );
    signLabel();
    function signLabel() {
      box(495, 409, 196, 32, heb("זְמַנֵּי סִיּוּר"), "#f3e6bc", black, 16, "pen");
    }
    save();
  }
  {
    const { box, sign, save } = sheet("Doc_DnDSheet");
    sign(418, 41, 255, 159, "קוֹסְמִים וּדְרָקוֹנִים", ivory, black, 35);
    box(
      73,
      45,
      347,
      156,
      catalog(551)
        .split(/\s*\n\s*/)
        .slice(0, 5)
        .join("\n"),
      ivory,
      black,
      15
    );
    box(
      78,
      211,
      119,
      241,
      heb("7  כֹּחַ\n13  זְרִיזוּת\n15  סִבֹּלֶת\n14  פִּקְחוּת\n6  יֶדַע\n9  קֶסֶם"),
      ivory,
      black,
      21
    );
    box(212, 208, 253, 64, heb("יְכֹלוֹת מְיֻחָדוֹת\nנֶשֶׁק דּוּ־יָדָנִי"), ivory, black, 18);
    box(
      470,
      207,
      184,
      164,
      heb("גִּלְגּוּלֵי הַצָּלָה\nשִׁתּוּק וְרַעַל 13\nמַטֶּה קֶסֶם 15\nאֶבֶן 14\nנְשִׁימַת דְּרָקוֹן 16\nלְחָשִׁים 16"),
      ivory,
      black,
      15
    );
    sign(79, 469, 128, 60, "שִׁרְיוֹן", black, ivory, 21);
    box(
      226,
      460,
      221,
      164,
      heb("שִׁרְיוֹן מֻתְאָם\nהַפְתָּעָה 7\nלְלֹא מָגֵן 7\nמֵאָחוֹר 7\nשִׁרְיוֹן עוֹר מְסֻמָּר"),
      ivory,
      black,
      18
    );
    sign(468, 484, 178, 54, "נְקֻדּוֹת חַיִּים   פְּצָעִים", ivory, black, 16);
    box(
      67,
      649,
      610,
      307,
      heb(
        "כְּלֵי נֶשֶׁק\nחֶרֶב אֲרֻכָּה   1d8+1   מְהִירוּת 5\nפִּגְיוֹן הֲטָלָה   1d8+1   טְוָח 10   מְהִירוּת 7\nגַּרְזֶן קְרָב   1d8+1   מְהִירוּת 5\nחֶרֶב קְצָרָה   1d6+1   מְהִירוּת 3"
      ),
      ivory,
      black,
      31,
      "pen"
    );
    save();
  }
  {
    const { sign, save } = sheet("caveKeychain", 1024);
    sign(551, 206, 378, 547, "הַיַּעַר הַלְּאֻמִּי\nשׁוֹשׁוֹנִי\nמְעָרָה\n452", "#9b1922", "#f8e8cc", 60);
    save();
  }
  {
    const { sign, save } = sheet("AudioTourKioskCardClosed", 512, 256);
    sign(114, 69, 780, 159, "סְלִיחָה!", "#181411", "#fff1dc", 80);
    sign(71, 254, 858, 173, "כָּרֶגַע אֵין כָּאן כְּלוּם.\nבִּדְקוּ בַּמַּפָּה אֶת תַּחֲנוֹת הַיּוֹם.", "#eadcc9", black, 49);
    save();
  }
  for (const name of ["CassettesYellow", "CassettesBossTracks"]) {
    const { sign, save } = sheet(name, 1024);
    sign(
      275,
      28,
      652,
      115,
      name === "CassettesYellow" ? "פַיְירְווֹטְשׁ — סִיּוּר קוֹלִי" : "הַלְּהִיטִים שֶׁל הַבּוֹס",
      "#dddcd6",
      black,
      39
    );
    if (name === "CassettesYellow")
      sign(275, 523, 652, 121, "פַיְירְווֹטְשׁ — סִיּוּר קוֹלִי", "#dddcd6", black, 39);
    save();
  }
  {
    const { sign, save } = sheet("Notebook_deillahlookout");
    sign(41, 131, 568, 237, "מַדְרִיךְ לְכִבּוּי שְׂרֵפוֹת", "#f5591c", "#fff5dd", 63);
    sign(61, 612, 517, 215, "אוֹגוּסְט 1988\nחֲטִיבַת הַהַדְרָכָה", "#f5591c", "#fff5dd", 32);
    save();
  }
  for (const [name, x, t] of [
    ["CabinSigns", 0, "הִתְנַדְּבוּ"],
    ["CabinSignsB", 0, "הָגֵנּוּ"],
  ] as const) {
    const { sign, save } = sheet(name, 1024);
    sign(x + 16, 313, 249, 116, t, "#e1c299", red, 47);
    if (name.endsWith("B")) sign(16, 763, 249, 178, "שִׁמְרוּ עַל הַיַּעַר", "#33261d", "#ffe8bf", 35);
    save();
  }
  for (const name of ["PosterFlora", "PosterFloraWaterDamaged", "PosterFloraBurned"]) {
    const faded = name.endsWith("Burned"),
      bg = faded ? "#897b69" : "#ecd4b9",
      ink = faded ? "#201a16" : "#715947";
    const { sign, save } = sheet(name, faded ? 1024 : 2048);
    sign(143, 27, 388, 90, "צִמְחִיַּת שׁוֹשׁוֹנִי", bg, ink, 47);
    for (const [i, t] of ["עֵצִים", "שִׂיחִים", "פְּרָחִים"].entries())
      sign(275, [117, 423, 668][i], 124, 24, t, bg, ink, 15);
    for (const [i, t] of [
      "אַשּׁוּחִית כְּחֻלָּה",
      "צַפְצָפָה",
      "אֹרֶן מְפֻתָּל",
      "צַפְצָפָה רוֹעֶדֶת",
      "שַׁדָּר",
      "אַלְמוֹן",
      "פִילָדֶלְפוּס",
      "לַעֲנָה",
      "קַסְטִילֵחָה",
      "מָקוֹר חֲסִידָה",
      "אַסְטֵר זָהֹב",
      "תֻּרְמוֹס",
    ].entries())
      sign(42 + (i % 4) * 156, [383, 625, 867][Math.floor(i / 4)], 153, 26, t, bg, ink, 14);
    save();
  }
  for (const name of [
    "JuliaJournal_HeMan",
    "JuliaJournal_HeMan_Undies",
    "JuliaJournal_VictoriaSecret",
    "JuliaJournal_VictoriaSecret_Undies",
  ]) {
    const { box, sign, save } = sheet(name);
    const p = "#e2c6ae",
      ink = "#5b3927";
    box(
      19,
      17,
      461,
      448,
      heb(`5 בְּמַרְץ 1985
עוֹד כַּמָּה חֳדָשִׁים בִּלְבַד וַאֲנִי וְהֶנְרִי נִהְיֶה בְּהָוַואִי. אֵיזֶה תַּעֲנוּג יִהְיֶה סוֹף סוֹף לִרְבֹּץ עַל אִי בְּבֶגֶד יָם וְלִסְפֹּג שֶׁמֶשׁ בְּלִי לְהִפָּגֵשׁ עִם עָמִית בִּטְוִיד מַחְרִיד וְעִם גִּישָׁה גְּרוּעָה עוֹד יוֹתֵר. כָּל פַּעַם שֶׁבְּרַאיַנְט מַשְׁמִיעַ אַחַת מֵהַ״בִּקּוֹרוֹת״ שֶׁלּוֹ עַל הָעֲבוֹדָה שֶׁל אֵקוֹ, כָּל כָּךְ לֹא מְבֻסֶּסֶת וְכָל כָּךְ בְּטוּחָה בְּעַצְמָהּ, בָּא לִי לִצְרֹחַ עַד שֶׁיִּתְפּוֹצֵץ לִי הָרֹאשׁ. נוּ טוֹב, עוֹד כַּמָּה חֳדָשִׁים וְהוּא יַחֲזֹר לְקֵימְבְּרִידְג׳ וַאֲנִי אֹכַל פּוֹקֶה טוּנָה עִם הַחֲתִיךְ הַזֶּה.
קָנִיתִי לְהֶנְרִי בֶּגֶד יָם חָדָשׁ וְעַכְשָׁו הוּא מְדַגְמֵן לִי בְּחַלִיפַת יוֹם הֻלַּדְתּוֹ. לְדַעְתִּי יְצוּר כָּזֶה שָׁוֶה רִשּׁוּם.`),
      p,
      ink,
      22,
      "pen"
    );
    box(
      18,
      470,
      227,
      304,
      heb(
        "אֲנִי צְרִיכָה לִזְכֹּר לְהִתְקַשֵּׁר לְסוּזָן. כְּבָר שְׁלוֹשָׁה שָׁבוּעוֹת אֲנִי מִתְכַּוֶּנֶת לַעֲשׂוֹת אֶת זֶה. עַכְשָׁו שֶׁכָּתַבְתִּי אֶת זֶה אֵין לִי תֵּרוּץ לֹא לִדְרֹשׁ בִּשְׁלוֹמָהּ."
      ),
      p,
      ink,
      22,
      "pen"
    );
    if (name.includes("HeMan")) {
      sign(513, 215, 141, 105, "כָּל כָּךְ חָזָק", p, ink, 30);
      sign(578, 687, 355, 80, "גֶּבֶר גֶּבֶר!!!", p, ink, 42, -22);
      sign(710, 846, 240, 78, "מֶלֶךְ הַשְּׁרִירִים ♡", p, ink, 24, 9);
    } else {
      sign(582, 19, 302, 87, "כָּל כָּךְ יָפֶה", p, ink, 48);
      sign(632, 893, 323, 66, "מַלְאָךְ סוֹדִי!!", p, ink, 35, 8);
    }
    save();
  }
  for (const [name, id, size, paper, ink] of [
    ["book_SixFeetDownUnder", 610, 2048, "#151313", "#f9eddc"],
    ["book_thefourthestate", 525, 2048, "#d05782", "#fff8e2"],
    ["book_onechancetodie", 537, 2048, "#101512", "#fff9ea"],
    ["book_fivedegreesnorth", 561, 2048, "#111511", "#f5f2df"],
    ["book_Eightrolledthehardway", 570, 2048, "#13141c", "#f5f5e7"],
    ["book_NinelivesLost", 614, 2048, "#e69833", "#241c14"],
    ["book_tentoone", 573, 2048, "#141414", "#fffced"],
    ["book_threeblindrats", 626, 2048, "#0d0d0c", "#ffeed9"],
    ["book_deathstrikesattwo", 633, 1024, "#100f0f", "#f5d782"],
    ["book_terminal7", 649, 2048, "#140521", "#f8d9a2"],
  ] as const) {
    const { sign, box, save } = sheet(name, size);
    const title = catalog(id),
      author = heb("רִיצָ׳רְד סְטֶרְגֶ׳ן"),
      terminal = id === 649;
    const cream = terminal ? paper : "#fff7e5",
      text = terminal ? ink : black;
    const x = terminal ? 550 : 539,
      y = terminal ? 599 : 11;
    box(
      x,
      y,
      terminal ? 440 : 340,
      terminal ? 211 : 156,
      title + "\n" + author,
      paper,
      ink,
      35,
      "sign"
    );
    box(
      24,
      54,
      419,
      598,
      title + "\n" + author + "\n\n" + heb(jackets[id]),
      cream,
      text,
      22,
      "sign"
    );
    box(225, 234, 548, 74, title + "   " + author, cream, text, 23, "sign", 90);
    if (terminal) sign(523, 783, 470, 28, "בַּקּוֹלְנוֹעַ בְּקַיִץ 1986!", paper, ink, 17);
    if (id === 626) box(715, 193, 209, 167, title + "\n" + author, "#dac6ac", black, 19, "sign");
    save();
  }
  for (const [name, id, size, paper, ink, author, copy] of [
    [
      "book_thepatriots",
      569,
      1024,
      "#efe5cc",
      "#18223a",
      "דּוֹנַלְד אַנְדֶּרְסוֹן",
      "הַכֹּל מַתְחִיל וְנִגְמָר בְּלֵב רוּסְיָה הָאֲדֻמָּה. שָׁם שָׁלְחוּ אוֹתוֹ לְרַגֵּל, שָׁם דָּחֲקוּ בּוֹ לַהֲרֹג וְשָׁם גִּלּוּ שֶׁאֵינוֹ הַפַּטְרִיּוֹט שֶׁלּוֹ קִוּוּ.\nרֵיי פְרִידְמָן נִשְׁלַח לְהַרְעִיל אֶת סְעוּדָתוֹ שֶׁל הַדֹּב הַקּוֹמוּנִיסְטִי בְּרַעַל הָרִגּוּל. הוּא חָזַר הַבַּיְתָה אֲבָל מֶמְשַׁלְתּוֹ הִשְׁלִיכָה אוֹתוֹ לַכְּלָבִים. עַכְשָׁו הוּא חַשָּׁב פָּשׁוּט שֶׁמְּנַסֶּה לְהִבָּלַע בֶּהָמוֹן. אָז שָׂרָת בְּשֵׁם קְלוֹדֶל וִילְיָאמְס חוֹשֵׂף מָה בֶּאֱמֶת קָרָה בְּאוֹתוֹ לַיְלָה בִּסְטָלִינְגְרָד.\nהַאִם יוּכְלוּ לַחֲזֹר לְחַיִּים רְגִילִים כְּשֶׁבִּידֵיהֶם מֵידָע שֶׁיָּכוֹל לְהָרֹס אוֹתָם וְאֶת נְשִׂיא הַמְּדִינָה? הַאִם הַמֶּמְשָׁלָה תַּנִּיחַ לָהֶם?",
    ],
    [
      "Book_stevensroom",
      526,
      1024,
      "#080822",
      "#f3e5c4",
      "הָאוּאָרְד קְרוֹתֶרְס",
      "אָרְט וְאַיְנְלִי לוֹק הֵם זוּג הוֹרִים מָסוּר עִם יֶלֶד יָקָר, נִשּׂוּאִים מְלֵאֵי תְּשׁוּקָה וְקַרְיֵרוֹת מַבְטִיחוֹת בְּתִוּוּךְ נְדָלָ״ן. זוּג הַזֹּהַר הֶחָדָשׁ שֶׁל וַיְיטְס קְרִיק קָנָה זֶה עַתָּה אֶת בֵּית חֲלוֹמוֹתָיו.\nאֲבָל כְּשֶׁסְּטִיבֶן נִמְחָץ תַּחַת עֵץ אַלּוֹן זָקֵן בֶּחָצֵר, הַחֶדֶר הָרֵיק מוֹשֵׁךְ אֵלָיו אֶת הַהוֹרִים הָאֲבֵלִים. פְּחָדִים, חֲלוֹמוֹת וְכִשְׁלוֹנוֹת שָׁבִים מִן הֶעָבָר.\nמָה אִם סְטִיבֶן יַחֲזֹר? וְאִם הוּא רוֹצֶה אֶת חַדְרוֹ בַּחֲזָרָה? וְאִם סְטִיבֶן כְּבָר אֵינוֹ כָּל כָּךְ מָתוֹק?",
    ],
    [
      "BookC",
      519,
      1024,
      "#242325",
      "#fff6df",
      "ד״ר יוֹנָס אַלָּרְד",
      "אַל תַּשְׁאִירוּ אֶת הַתּוֹדָעָה לְבַד.\nהַאִם חֲשַׁבְתֶּם עַל הַכֹּחַ הַחָבוּי בְּתוֹדָעָה שֶׁלָּכֶם? הַאִם אַתֶּם סוֹבְלִים מֵעִוָּרוֹן תּוֹדַעְתִּי? הַאִם אַתֶּם רוֹאִים בְּעַצְמְכֶם בַּעֲלֵי אֵגוֹ מְנֻפָּח? הַאִם אַתֶּם רוֹצִים לַחְקֹר אֶת מָבוֹךְ הַנֶּפֶשׁ?\nד״ר יוֹנָס אַלָּרְד, פְּסִיכוֹאֲנָלִיטִיקָן נוֹדָע וְרֹאשׁ הַחוּג לִפְסִיכוֹלוֹגְיָה בְּלוֹיוֹלָה מֶרִימָאוּנְט, חוֹשֵׂף אֶת כֹּחָהּ שֶׁל הַתּוֹדָעָה הַבּוֹדֶדֶת. מַסָּע אֶל הַמַּחְשָׁבוֹת הַיּוֹמְיוֹמִיּוֹת שֶׁיְּסַיֵּעַ לָנוּ לְגַלּוֹת אֶת הַיְּכֹלֶת הַטְּמוּנָה בָּנוּ.",
    ],
    [
      "BookBird",
      483,
      1024,
      "#378d87",
      "#fff2c2",
      "ג׳וֹרְג׳ סִינְקְלֵר",
      "כָּל מִין וָמִין, מֵאַלְבַּטְרוֹס וְעַד נַקָּר, בְּתַצְלוּמִים וּבְמַפּוֹת.\nג׳וֹרְג׳ סִינְקְלֵר, אָב וְצוֹפֵה בְּצִפּוֹרִים לְהַנְאָתוֹ, מַגִּיעַ לְעַרְבוֹת וַיוֹמִינְג עִם סִדְרַת סְפָרָיו הָאָהוּבָה. בְּמֶשֶׁךְ יוֹתֵר מֵאַרְבָּעִים שָׁנָה חָצָה הַמִּשְׁפָּחָה אֶת הַיְּבֶשֶׁת מִמְּדִינָה לִמְדִינָה וְחִבְּרָה מַדְרִיכִים מְפֹרָטִים לְצוֹפֵי צִפּוֹרִים.\nהַאִם הַנֵּץ הַחוֹלֵף בְּרֶכֶס וִינְד רִיבֶר הוּא נֵץ קוּפֶּר אוֹ נֵץ חַד־שׁוֹק? בִּזְכוּת הַתֵּאוּרִים וְהַתַּצְלוּמִים תּוּכְלוּ לְזַהוֹת בְּקַלּוּת אֶת הַצִּפּוֹרִים שֶׁאַתֶּם אוֹהֲבִים.",
    ],
    [
      "BookA",
      601,
      1024,
      "#0b0908",
      "#edd59b",
      "טֶרֶנְס ל׳ גְּרִינְבְּרַיֶר",
      "21 בְּנוֹבֶמְבֶּר 1963. ג׳וֹן רָאסֶל יוֹדֵעַ שֶׁחַיֵּי הַנָּשִׂיא מֻטָּלִים עַל הַכַּף. אֲבָל מִי יַאֲמִין לוֹ?\n״הַרְבֵּה יוֹתֵר מֵעוֹד גֵּ׳יְמְס בּוֹנְד!״\n״מוֹתְחָן פּוֹלִיטִי מִן הַשּׁוּרָה הָרִאשׁוֹנָה״",
    ],
    [
      "BookB",
      607,
      512,
      "#041824",
      "#d1e8ee",
      "מִישֶׁל מַקְמָנוּס",
      "יוֹתֵר מִשְּׁמוֹנָה מִילְיוֹן עֳתָקִים מִסִּפְרֵי מִישֶׁל מַקְמָנוּס בִּדְפוּס",
    ],
  ] as const) {
    const { box, save } = sheet(name, size, id === 601 ? 512 : size);
    const title = catalog(id),
      by = heb(author),
      short = id === 601,
      bird = id === 483;
    const x = id === 607 ? 340 : bird ? 480 : short ? 390 : 460;
    box(
      22,
      20,
      x - 25,
      short ? 312 : id === 607 ? 231 : bird ? 631 : 681,
      title + "\n" + by + "\n\n" + heb(copy),
      paper,
      ink,
      short ? 17 : 24,
      "sign"
    );
    const h = short ? 370 : bird ? 582 : 640;
    box(x + 15 - h / 2, 14 + h / 2 - 23, h, 46, title + "  " + by, paper, ink, 21, "sign", 90);
    const start = x + 42;
    if (short) {
      box(start, 14, 409, 56, by, paper, ink, 21, "sign");
      box(start, 289, 409, 187, title, paper, ink, 47, "sign");
    } else if (bird) {
      box(566, 515, 423, 246, by + "\n" + title, paper, ink, 43, "sign");
    } else {
      box(
        start,
        9,
        994 - start,
        id === 526 ? 310 : id === 607 ? 247 : 182,
        title + "\n" + by,
        id === 519 ? "#f9efcc" : paper,
        id === 519 ? black : ink,
        54,
        "sign"
      );
      if (id === 569) box(623, 616, 366, 191, by, paper, ink, 46, "sign");
    }
    save();
  }
  {
    const { sign, save } = sheet("BookJaneEyre", 1024);
    sign(595, 28, 370, 150, "גֵּ׳יְן אֵייר\nשַׁרְלוֹט בְּרוֹנְטֶה", "#264642", "#c9ac76", 34);
    save();
  }
  for (const [name, width, height, label, x, y, w, h] of [
    ["mapsprite_overview_label_fence", 184, 158, "גָּדֵר", 440, 140, 560, 156],
    [
      "mapsprite_overview_label_shaleslideShittyBoss",
      256,
      128,
      "גִּבְעַת הַבּוֹסִית הַמְּחֻרְבֶּנֶת שֶׁעוֹד תַּהֲרֹג אוֹתִי",
      0,
      0,
      1000,
      500,
    ],
    ["mapsprite_overview_label_oldburn", 128, 64, "שֶׁטַח שֶׁנִּשְׂרַף בֶּעָבָר", 0, 0, 1000, 500],
    ["mapsprite_key_overgrowntrail", 521, 64, "שְׁבִיל סָבוּךְ", 180, 0, 820, 122],
    ["mapsprite_overview_label_shaleslideCrippleGulch", 128, 64, "עֲרוּץ הַנָּכֶה", 0, 0, 1000, 500],
    ["mapsprite_overview_label_hawksrest", 256, 128, "מְנוּחַת הַנֵּץ", 0, 0, 1000, 500],
    ["mapsprite_overview_label_wapitistation", 256, 512, "תַּחֲנַת וָאפִּיטִי", 145, 695, 760, 388],
    [
      "mapsprite_overview_label_goodwincampsite",
      307,
      107,
      "הַמַּחֲנֶה שֶׁל נֶד גּוּדְוִין?",
      0,
      0,
      1000,
      348.5342019543974,
    ],
    ["mapsprite_key_anchorpoint", 388, 64, "נְקֻדַּת עִגּוּן", 0, 0, 880, 164],
    ["mapsprite_overview_label_brianhideaway", 256, 128, "הַמַּחְבּוֹא שֶׁל הַיֶּלֶד", 240, 0, 760, 500],
    ["mapsprite_overview_label_goodwinbunker", 285, 198, "בּוּנְקֶר", 175, 345, 825, 349],
    ["mapsprite_overview_label_teencamp", 256, 128, "מַחֲנֵה הַנְּעָרוֹת", 0, 0, 1000, 500],
    ["mapsprite_overview_label_scoutcamp", 512, 512, "מַחֲנֵה הַצּוֹפִים", 410, 530, 340, 211],
    ["mapsprite_overview_label_gate", 202, 143, "שַׁעַר!", 0, 430, 385, 155],
    ["mapsprite_overview_label_medicinewheel", 512, 256, "גַּלְגַּל הָרְפוּאָה", 465, 233, 402, 184],
    ["mapsprite_overview_label_cutwire", 128, 128, "כֶּבֶל תִּקְשֹׁרֶת חָתוּךְ", 188, 0, 812, 1000],
    ["mapsprite_key_climbinggear", 605, 64, "צִיּוּד טִפּוּס", 185, 0, 815, 105],
    ["mapsprite_overview_label_shaleslideWidowmaker", 256, 64, "עוֹשֵׂה הָאַלְמָנוֹת", 0, 0, 1000, 250],
    ["mapsprite_overview_label_campfiresmoke", 1024, 1024, "עֲשַׁן מְדוּרָה", 680, 0, 245, 180],
    ["mapsprite_key_damagedtree", 435, 128, "עֵץ פָּגוּעַ", 195, 0, 805, 294],
    ["mapsprite_overview_label_firebreak", 512, 256, "קַו חַיִץ", 462, 105, 375, 98],
    ["mapsprite_overview_label_porkpond", 256, 128, "״בְּרֵכַת הַחֲזִיר״\nמַקְסִים", 0, 0, 1000, 500],
    ["doc_delilahdrawing_turtle_nameShelly", 273, 157, "שֶׁלִּי", 0, 0, 1000, 575.0915750915751],
    ["doc_delilahdrawing_turtle_nameTurt", 276, 145, "צַב", 0, 0, 1000, 525.3623188405797],
    [
      "doc_delilahdrawing_whatweknow",
      487,
      585,
      "הֶנְרִי\nמָה יָדוּעַ לָנוּ?\n1. לָבָן\n2. מִכְנָסַיִם קְצָרִים",
      0,
      0,
      1000,
      1201.2320328542094,
    ],
    ["doc_delilahdrawing_turtle_nameMayhem", 338, 139, "מֵיְהֶם", 0, 0, 1000, 411.2426035502959],
    [
      "doc_Delilahdrawing_turtle_nameBucket",
      317,
      113,
      "בַּאקֶט ג׳וּנְיוֹר",
      0,
      0,
      1000,
      356.4668769716088,
    ],
  ] as const) {
    const { sign, save } = sheet(name, width, height);
    const reverse = name.endsWith("_gate") || name.endsWith("_fence");
    sign(
      x,
      y,
      w,
      h,
      label,
      reverse ? black : name.toLowerCase().startsWith("doc_") ? "" : "#fff",
      reverse ? "#fff" : name.includes("_key_") ? "#46747c" : "#131313",
      320
    );
    save();
  }
  for (const [suffix, title, notes] of [
    [
      "teencamp",
      "נַחַל חֲמֵשֶׁת הַמַּיְלִים",
      [
        [655, 91, 120, 82, "לַאֲגַם ג׳וֹנְזִי"],
        [840, 48, 160, 74, "לְמִצְפֵּה טוּ פוֹרְקְס"],
      ],
    ],
    [
      "towerhub",
      "גַּלְגַּל וָאפִּיטִי",
      [
        [46, 414, 170, 61, "לַאֲגַם ג׳וֹנְזִי"],
        [662, 382, 135, 96, "מַטְמוֹן 306"],
        [850, 355, 150, 80, "לְמִצְפֵּה טוּ פוֹרְקְס"],
        [520, 771, 135, 90, "גַּלְגַּל הָרְפוּאָה"],
      ],
    ],
    [
      "lakecreek",
      "אֲגַם ג׳וֹנְזִי",
      [
        [180, 653, 113, 71, "אֲגַם ג׳וֹנְזִי"],
        [630, 527, 182, 42, "קַנְיוֹן הָרַעַם"],
        [435, 85, 166, 37, "אָחוּ וָאפִּיטִי"],
      ],
    ],
    [
      "backcountry",
      "נְקֻדַּת הַפֶּרֶד",
      [
        [741, 377, 215, 60, "מַטְמוֹן 291"],
        [614, 850, 152, 65, "לְטוּ פוֹרְקְס"],
        [720, 141, 155, 78, "נְקֻדַּת שֵׁן הַדֹּב"],
        [810, 738, 163, 74, "לַמַּעֲבָר"],
      ],
    ],
    [
      "rubyriver",
      "נְהַר רוּבִּי וְנַחַל קוֹטוֹנְווּד",
      [
        [338, 123, 207, 41, "נְקֻדַּת הַפֶּרֶד"],
        [433, 745, 131, 61, "נַחַל קוֹטוֹנְווּד"],
      ],
    ],
    [
      "snobros",
      "נְהַר רוּבִּי",
      [
        [326, 90, 359, 83, "לְטוּ פוֹרְקְס"],
        [156, 250, 176, 89, "לָאֲגַם"],
        [10, 726, 200, 102, "נַחַל קוֹטוֹנְווּד"],
        [343, 512, 132, 44, "נְהַר רוּבִּי"],
      ],
    ],
    [
      "wirehike",
      "נְקֻדַּת שֵׁן הַדֹּב",
      [
        [486, 351, 226, 68, "מַטְמוֹן 302"],
        [38, 214, 268, 84, "לִנְקֻדַּת הַפֶּרֶד וּלְטוּ פוֹרְקְס"],
        [366, 892, 252, 59, "לְקַנְיוֹן הָרַעַם"],
      ],
    ],
    [
      "cave",
      "מַעֲבַר הָרַעַם",
      [
        [369, 91, 184, 78, "לִנְקֻדַּת שֵׁן הַדֹּב"],
        [203, 566, 212, 63, "מַטְמוֹן 303"],
        [26, 803, 150, 90, "קַנְיוֹן הָרַעַם"],
        [360, 873, 231, 78, "לְמִצְפֵּה טוּ פוֹרְקְס"],
        [130, 724, 73, 45, "מְעָרָה"],
      ],
    ],
  ] as const) {
    const { sign, save } = sheet("map_cache_" + suffix);
    sign(187, 3, 548, 69, title + "\nמַפַּת הָאֵזוֹר", "#dcc8aa", black, 24);
    for (const [x, y, w, h, t] of notes)
      sign(x, y, w, h, t, "#efdfbb", t.includes("מַטְמוֹן") ? red : black, 34);
    save();
  }
  {
    const { c, sign, save } = sheet("Doc_BrianDndMap");
    c.translate(765, 0);
    c.rotate(Math.PI / 2);
    for (const [x, y, w, h, t] of [
      [154, 9, 464, 74, "הַבְּרִיחָה מִטּוּ אוֹרְקְס"],
      [622, 16, 129, 66, "נְקֻדַּת דֹּב הָאֵימָה"],
      [99, 183, 103, 47, "הַיַּעַר הָאָבוּד"],
      [104, 257, 118, 92, "אֲגַם הַחֻמְצָה"],
      [338, 165, 58, 28, "בַּיִת"],
      [336, 193, 60, 22, "בִּצּוּרִים"],
      [469, 158, 151, 41, "אַדְמוֹת הַשְּׂרֵפָה"],
      [764, 183, 113, 64, "בֵּית הַמְּכַשֵּׁפָה"],
      [729, 274, 159, 70, "בֵּית אֲבוֹתָיו שֶׁל גְּלָדְיוּס סִילְוָה"],
      [345, 317, 177, 31, "קַנְיוֹן הָאֲבַדּוֹן"],
      [351, 480, 101, 58, "הַר הַמָּוֶת"],
      [638, 512, 77, 65, "מַעְגַּל קֶסֶם"],
      [742, 451, 84, 55, "מְאוּרַת טוּ אוֹרְקְס"],
      [654, 596, 87, 42, "נְהַר הַדָּם"],
      [643, 688, 95, 54, "בְּרֵכַת הָאוֹרְק"],
      [892, 634, 99, 66, "כְּפַר בְּנֵי הַמַּחֲצִית"],
      [38, 466, 97, 38, "מִקְרָא"],
      [75, 509, 157, 33, "תֵּבַת אוֹצָר"],
      [75, 546, 102, 33, "מַסְבָּאָה"],
      [75, 580, 93, 29, "נָהָר"],
      [75, 614, 151, 33, "מְעָרַת גּוֹבְּלִינִים"],
      [75, 648, 141, 45, "מְעָרָה שֶׁנֶּחְקְרָה"],
      [75, 698, 156, 31, "מִבְצָר"],
      [171, 466, 59, 36, "עֵץ"],
    ] as const)
      sign(x, y, w, h, t, "#e2d9c8", black, 40);
    save();
  }
  {
    const { sign, save } = sheet("ComicBook", 1024);
    sign(622, 9, 340, 225, "הַסֶּרֶט\nהַשָּׁחֹר", "#201f31", "#ed744a", 82);
    sign(845, 228, 152, 109, "קָדִימָה, תַּהַרְגוּ אֶת הַמִּשְׁפָּחָה שֶׁלִּי!", "#fff4cc", black, 26);
    sign(808, 346, 191, 117, "זֶה רַק מְחַזֵּק אוֹתִי!", "#fff4cc", black, 30);
    sign(631, 619, 169, 76, "אֶבְלוֹ הוּא יְגוֹן אוֹיְבוֹ!", "#ae3429", ivory, 23, -6);
    sign(512, 207, 58, 74, "3\nאַפְּרִיל 86", "#201f31", yellow, 16);
    sign(517, 628, 77, 109, "בְּאִשּׁוּר רָשׁוּת הַקּוֹמִיקְס", ivory);
    sign(803, 709, 191, 43, "נִקְמָה בְּקָרוֹב בְּבֵית קוֹלְנוֹעַ קָרוֹב!", "#201f31", ivory, 14);
    save();
  }
  {
    const { sign, save } = sheet("BrianFolder");
    sign(504, 79, 178, 84, "בְּרַאיְאַן גּוּדְוִין", "#eba54c", black, 34, -8);
    sign(647, 218, 149, 55, "עֵינֵי הָאוֹבְדָן", "#e79931", black, 22, -20);
    sign(501, 410, 139, 88, "גְּלָדְיוּס סִילְוָה", "#477554", black, 29, 8);
    save();
  }
  {
    const { c, sign, save } = sheet("Doc_BlankReports");
    c.translate(665, 0);
    c.rotate(Math.PI / 2);
    for (const [x, w, t] of [
      [97, 84, "נוֹשֵׂא"],
      [188, 155, "תְּדִירוּת הַדִּוּוּחַ"],
      [352, 65, "מִין"],
      [424, 111, "מַעֲמָד חֶבְרָתִי"],
    ] as const)
      sign(x, 1, w, 56, t, "#ccc8b3", black, 19);
    save();
  }
  {
    const { sign, save } = sheet("DocumentTrayPapers", 1024);
    sign(
      7,
      1,
      449,
      222,
      "בּוֹר חִלּוּץ\nשַׁבָּת  2/8     12:20\nסֶלַע אֶבֶן גִּיר     אוֹר חֶלְקִי\nעוֹמֶק     זָוִית     מֶרְחָק",
      "#e1d8c7",
      blue,
      36
    );
    sign(650, 920, 189, 49, "צָפוֹן", "#e1d8c7", blue, 23);
    save();
  }
  for (const [name, month, place] of [
    ["calendar", "מַאי", "אַלַסְקָה"],
    ["calendar_june", "יוּנִי", "פְלוֹרִידָה"],
    ["calendar_July", "יוּלִי", "וָשִׁינְגְטוֹן"],
  ] as const) {
    const { sign, save } = sheet(name, name === "calendar" ? 1024 : 2048);
    sign(579, 0, 354, 468, "מַשָּׂאִיּוֹת עֲנָק\n1989", "#fffdf2", "#164265", 102, 180);
    sign(95, 403, 310, 73, place, "#fffdf2", "#164265", 44);
    sign(
      26,
      515,
      441,
      77,
      month + "  1989\nא׳       ב׳       ג׳       ד׳       ה׳       ו׳       ש׳",
      "#fffdf2",
      black,
      22
    );
    sign(625, 804, 274, 92, "לוּחַ הַשָּׁנָה שֶׁל נְהָגֵי הַמַּשָּׂאִיּוֹת", "#97ccc1", "#164265", 26);
    save();
  }
  for (const [name, size, height, labels] of [
    [
      "Clipboard_WapitiGoodwin",
      1024,
      1024,
      [[840, 229, 245, 33, "תַּחֲנַת וָאפִּיטִי", "#496744", ivory, -87]],
    ],
    [
      "photoenvelope",
      1024,
      1024,
      [[263, 724, 462, 110, "פוֹטוֹדוֹם\nפִּתּוּחַ תַּצְלוּמִים", "#dddcd9", blue, 180]],
    ],
    [
      "CookBookForestGuide",
      1024,
      1024,
      [
        [218, 784, 285, 100, "סֵפֶר בִּשּׁוּל", "#d5d0c6", black, 90],
        [543, 796, 232, 100, "הַיְּעָרוֹת הַלְּאֻמִּיִּים בְּוָיוֹמִינְג", "#d5d0c6", black, -90],
      ],
    ],
    ["Fireman_helmet_badge", 1024, 1024, [[199, 194, 608, 147, "סֶגֶן", "#0e0c16", "#fff"]]],
    ["FistAidKit_Toolbox", 1024, 1024, [[824, 190, 185, 43, "רַאסְטִי", "#91201c", ivory, -90]]],
    ["FistAidKit_ToolboxB", 1024, 1024, [[824, 190, 185, 43, "רַאסְטִי", "#144625", ivory, -90]]],
    ["SprayBottle_Diffuse", 1024, 1024, [[121, 556, 238, 380, "סְטֶרִילֶקְס", "#3c4896", ivory, -4]]],
    [
      "CigaretteBox",
      1024,
      1024,
      [
        [0, 220, 685, 73, "סְטִינְסְטוֹן             סְטִינְסְטוֹן", ivory, black],
        [0, 656, 685, 79, "סְטִינְסְטוֹן             סְטִינְסְטוֹן", ivory, black],
      ],
    ],
    [
      "CardboardBox",
      1024,
      1024,
      [
        [417, 251, 221, 123, "אַסְפָּקָה לְטוּ פוֹרְקְס", "#a97954", black, -8],
        [719, 777, 232, 129, "אַסְפָּקָה לְטוּ פוֹרְקְס", "#ba875f", black],
      ],
    ],
    [
      "CardboardBox_Spruce",
      1024,
      1024,
      [
        [696, 290, 277, 149, "לְמִצְפֵּה סְפְּרוּס", "#a97954", black],
        [732, 548, 196, 87, "מִצְפֶּה", "#ba875f", black],
        [755, 62, 170, 73, "סְפְּרוּס", "#b78560", black, 180],
      ],
    ],
    [
      "CardboardBox_Mosspeak",
      1024,
      1024,
      [
        [413, 246, 222, 117, "לְמוֹס פִּיק", "#ae7954", black],
        [714, 546, 228, 78, "מוֹס פִּיק", "#ba875f", black],
        [405, 711, 216, 113, "לְמוֹס פִּיק", "#b68058", black],
      ],
    ],
    [
      "bulletinboard",
      2048,
      2048,
      [[355, 72, 173, 167, "לְמַלֵּא דֶּלֶק בַּגֵּנֵרָטוֹר בְּיָמִים ד׳ וְא׳!", yellow, black]],
    ],
    [
      "BeerCan",
      2048,
      2048,
      [
        [165, 119, 234, 162, "רֶד אִיגֶל", "#9f1016", ivory, -22],
        [309, 692, 273, 173, "רֶד אִיגֶל", "#a60e15", ivory, -22],
        [210, 322, 149, 66, "בּוּשַׁל בְּוָיוֹמִינְג", "#efac16", black],
        [387, 843, 175, 67, "בּוּשַׁל בְּוָיוֹמִינְג", "#efad19", black],
      ],
    ],
    [
      "caseofbeer",
      1024,
      1024,
      [
        [140, 773, 252, 168, "רֶד אִיגֶל", "#97101a", ivory, -18],
        [608, 774, 265, 171, "רֶד אִיגֶל", "#97101a", ivory, -18],
      ],
    ],
    ["FyfeGinBottle", 1024, 512, [[14, 55, 290, 220, "גִּ׳ין פַיְף\nלוֹנְדוֹן", ivory, black]]],
    ["TequilaBottle", 2048, 1024, [[22, 133, 287, 165, "טֶקִילָה\nמֶקְסִיקוֹ", "#d1a34e", black]]],
    [
      "SmallBottle",
      1024,
      1024,
      [[562, 441, 180, 310, "אוֹלְד סְקוֹטִישׁ\nמְכַסֶּה שְׂרִיטוֹת לְעֵץ כֵּהֶה", ivory, black]],
    ],
    [
      "whiskeyBottle",
      2048,
      1024,
      [
        [21, 122, 301, 153, "פֶרִיטֶר\nוִיסְקִי אִירִי", "#1d2117", ivory],
        [390, 34, 319, 251, "פֶרִיטֶר\nוִיסְקִי אִירִי\nמְזֻקָּק וּמְבֻקְבָּק בְּאִירְלַנְד", "#202317", ivory],
      ],
    ],
    [
      "TeenMagazines",
      1024,
      512,
      [
        [13, 7, 370, 84, "אֵזוֹר הַנֹּעַר", ivory, "#b32345"],
        [267, 95, 117, 98, "הַחֲתִיכִים שֶׁבַּצַּמֶּרֶת", ivory, black],
        [445, 0, 332, 157, "חֲתִיכִים מְסֻכָּנִים", "#e5ddbc", "#153228"],
        [423, 188, 93, 125, "אַלֵּף אֶת הַחַיָּה שֶׁבְּךָ", ivory, black],
        [675, 251, 103, 97, "חֹם מְסֻכָּן", ivory, black],
      ],
    ],
  ] as const) {
    const { sign, save } = sheet(name, size, height);
    for (const [x, y, w, h, t, paper, ink, angle] of labels)
      sign(x, y, w, h, t, paper, ink, 78, angle);
    save();
  }
  for (const name of ["cannedFood", "cannedFoodDirty"]) {
    const { sign, save } = sheet(name, 1024);
    for (const x of [0, 398]) {
      sign(x, 255, 385, 175, "בֶּרְבַּנְקְס\nשְׁעוּעִית אֲפוּיָה", "#61371d", ivory, 37);
      sign(x, 520, 385, 80, "הָאִכָּרִים", "#d5c172", red, 45);
      sign(x, 734, 385, 72, "שְׁעוּעִית יְרֻקָּה", blue, ivory, 36);
    }
    sign(0, 821, 788, 163, "פַּסִיפִיק פְלִיט\nטוּנָה לְבָנָה", "#e9e2d7", blue, 45);
    save();
  }
  {
    const { sign, save } = sheet("map_commentarychecklist", 1024, 2048);
    const sky = "#66b1d8";
    sign(191, 340, 618, 107, "פַיֶירְווֹץ׳", "#fff", sky, 80);
    sign(289, 459, 408, 54, "סִיּוּר קוֹלִי", sky, "#fff", 33);
    for (const [day, y] of [
      [0, 586],
      [1, 664],
      [2, 768],
      [3, 849],
      [9, 919],
      [15, 990],
      [33, 1060],
      [34, 1130],
      [64, 1200],
      [76, 1290],
      [77, 1395],
      [78, 1470],
      [79, 1560],
    ] as const)
      sign(214, y - 25, 143, 50, day ? "יוֹם " + day : "מָבוֹא", "#fff", sky, 27);
    sign(493, 1387, 70, 31, "חֵלֶק ב׳", "#fff", sky, 14);
    save();
  }
  {
    const { box, save } = sheet("Binders_Notebook", 1024);
    box(
      767,
      330,
      148,
      216,
      heb(
        "בַּקָּשָׁה לְמֵיזָם מְיֻחָד לִמְנִיעַת שְׂרֵפוֹת\n\nיְחִידָה ______  תַּאֲרִיךְ ____\nשֵׁם הַמֵּיזָם __________\nמָקוֹם ______________\nעֲלוּת מְשֹׁעֶרֶת ________\n\nתֵּאוּר הַמֵּיזָם\n__________________\n__________________\n__________________\n\nאִשּׁוּר ______ חֲתִימָה ____"
      ),
      "#d7d7d7",
      black,
      8
    );
    save();
  }
  {
    const { box, save } = sheet("Binders_NotebookDelilah", 1024);
    box(
      761,
      328,
      154,
      215,
      heb(
        "הַגְבָּלוֹת אֵשׁ בְּשָׁלָב הָרִאשׁוֹן\nבְּתֹקֶף מִיּוֹם חֲמִישִׁי, 29 בְּאוֹגוּסְט\n\nהַהַגְבָּלוֹת חָלוֹת בַּיְּעָרוֹת הַלְּאֻמִּיִּים וּבַשְּׁטָחִים שֶׁבְּנִהוּל הָרָשׁוּיוֹת הַמְּקוֹמִיּוֹת.\n\nאֵין לְהַבְעִיר מְדוּרוֹת אֶלָּא בִּמְקוֹמוֹת מֻרְשִׁים.\n\nהָעִשּׁוּן מֻתָּר בְּרֶכֶב סָגוּר אוֹ בְּמִבְנֶה סָגוּר וּבִמְקוֹמוֹת שֶׁנּוּקּוּ מֵחֹמֶר דָּלִיק.\n\nיֵשׁ לְהִשָּׁמַע לְהוֹרָאוֹת הַמְּמוּנִּים עַל הַשֶּׁטַח."
      ),
      "#ddd",
      black,
      8
    );
    save();
  }
  {
    const { sign, box, save } = sheet("BookKrindle", 1024);
    const paper = "#181618",
      gold = "#eee1bc";
    sign(577, 23, 395, 89, "טִימוֹתִי הָאוֶול", paper, "#be5435", 46);
    sign(570, 115, 410, 651, "הַגַּמְבִּיט שֶׁל לוּסְיֶן\n\nסֵפֶר 16\nבְּסִדְרַת\nדִּבְרֵי יְמֵי קְרִינְדְּל", paper, gold, 64);
    sign(211, 270, 578, 86, "הַגַּמְבִּיט שֶׁל לוּסְיֶן   •   טִימוֹתִי הָאוֶול", paper, gold, 31, 90);
    box(
      33,
      75,
      397,
      398,
      heb(
        "הֶמְשֵׁךְ מְרַתֵּק לְסִדְרַת רַבֵּי הַמֶּכֶר שֶׁכָּבְשָׁה אֶת הָעוֹלָם!\n\nבַּפַּעַם הָאַחֲרוֹנָה שֶׁפָּגַשְׁנוּ אֶת גִּבּוֹרֵנוּ הוּא הֻפְרַד מִבַּעֲלֵי בְּרִיתוֹ בִּידֵי וֶנִינְג, שֶׁתָּכְנִיתוֹ הַמְּרֻשַּׁעַת לְהַצִּית אֶת עוֹלַם בְּנֵי הַתְּמוּתָה קְרוֹבָה לְהִתְגַּשֵּׁם.\n\nהַאִם לוּסְיֶן וְלַקְס יַצְלִיחוּ לְהַצִּיל אֶת רְסִיסֵי הָאֱמֶת מִמַּלְכֻּדְתּוֹ?"
      ),
      paper,
      gold,
      22,
      "sign"
    );
    save();
  }
  for (const name of ["ComicBook_crosswords", "ComicBook_MoreCrosswords"]) {
    const { sign, save } = sheet(name, 1024);
    const more = name.includes("More");
    sign(
      505,
      211,
      487,
      more ? 222 : 115,
      more ? "עוֹד תַּשְׁבֵּצִים!" : "תַּשְׁבֵּצִים",
      more ? "#535fc7" : "#396537",
      more ? yellow : ivory,
      76
    );
    save();
  }
  {
    const { sign, save } = sheet("CabinPostersDelilah");
    sign(23, 329, 284, 130, "הַרְפַּתְקָה וְגִלּוּי\nבּוֹאוּ לַחֲווֹת אֶת הַטֶּבַע", "#151519", "#ecb289", 36);
    sign(20, 848, 284, 140, "פוֹרֶסְט בֶּרְנְס\nחוֹפֵר עַל זֶה!", "#191423", "#ed6134", 43);
    save();
  }
  for (const [name, title, paper, y, h] of [
    ["Clipboard_DelilahNFSWildland", "דֵּרוּג סַכָּנַת שְׂרֵפוֹת בִּשְׁטָחִים פְּתוּחִים", "#00537a", 175, 218],
    ["Clipboard_Delilah2", "קְבִיעַת מוֹדֵל חֹמֶר הַבְּעֵרָה לְחִזּוּי הִתְנַהֲגוּת הָאֵשׁ", "#e1daba", 353, 143],
  ] as const) {
    const { sign, save } = sheet(name, 1024);
    sign(461, y, 248, h, title, paper, name.endsWith("2") ? black : ivory, 37, 180);
    save();
  }
  {
    const { sign, save } = sheet("foldedmap2", 512);
    sign(313, 12, 345, 66, "נַחַל חֲמֵשֶׁת הַמַּיְלִים\nמַפַּת פֵּרוּט", "#d3c5ad", black, 25);
    sign(329, 452, 156, 36, "נַחַל חֲמֵשֶׁת הַמַּיְלִים", "#d9cdb7", black, 14);
    sign(367, 892, 156, 34, "מִישׁוֹר גִּבְעוֹת הַמָּתוֹק", "#d6c7b1", black, 14);
    save();
  }
  {
    const { box, save } = sheet("Clipboard2", 1024);
    box(
      29,
      28,
      367,
      546,
      heb(
        "צִיּוּד כִּבּוּי אֵשׁ — בְּדִיקַת מְכָלִית מֵי שְׁתִיָּה\nתַּאֲרִיךְ ______ שָׁעָה ______ סוּג ______\nשֵׁם הַשְּׂרֵפָה ______ מִסְפַּר אֵרוּעַ ______\nקַבְּלָן ______ מִסְפַּר הֶסְכֵּם ______\nרִשּׁוּי ______ שֵׁם הַנֶּהָג ______\n\nדְּרִישׁוֹת לַצִּיּוּד וְלַמַּפְעִיל     כֵּן / לֹא\n1. שְׁנֵי עֻתָּקִים שֶׁל הַהֶסְכֵּם, אֶחָד בַּמְּכָלִית\n2. הֻשְׁלַם תַּהֲלִיךְ הַקְּלִיטָה\n3. מִסְפַּר הַשִּׁלְדָּה תּוֹאֵם לַהַזְמָנָה\n4. נֶפַח הַמְּכָל תּוֹאֵם לַחֹזֶה\n5. טֹפֶס בְּדִיקַת בְּטִיחוּת בָּרֶכֶב\n6. רִשְׁיוֹן רֶכֶב בְּתֹקֶף\n7. רִשְׁיוֹן נְהִיגָה מַתְאִים\n8. מְכָל רֵיק, נָקִי וּמְחֻטָּא לַבְּדִיקָה\n9. מְקוֹר מַיִם מְאֻשָּׁר לִשְׁתִיָּה\n10. תּוֹצְאוֹת בְּדִיקָה מִיקְרוֹבְּיוֹלוֹגִית\n11. בְּדִיקַת כְּלוֹר בְּתֹקֶף\n12. יוֹמַן מְעֻדְכָּן\n13. נָהֳלֵי נִקּוּי וְחִטּוּי\n14. מַטְפֶּה תַּקִּין וּמְקֻבָּע\n15. אִשּׁוּר מִשְׂרַד הַבְּרִיאוּת\n16. סִמּוּן מֵי שְׁתִיָּה וְנֶפַח בְּגָלוֹנִים\n17. פְּרָטֵי הַקַּבְּלָן מִשְּׁנֵי הַצְּדָדִים\n18. כָּל הַפְּתָחִים מְכֻסִּים"
      ),
      "#ddd9d5",
      black,
      14,
      "print",
      180
    );
    save();
  }
  {
    const { sign, box, save } = sheet("commentaryboard_twine");
    const gold = "#ffc519";
    sign(730, 117, 190, 102, "רַעְיוֹנוֹת רִאשׁוֹנִים וְלוּחוֹת סִפּוּר לַפְּתִיחָה", gold);
    sign(514, 214, 182, 98, "מַהֲלַךְ הַפְּתִיחָה בְּתוֹךְ פַיֶירְווֹץ׳", gold);
    sign(774, 224, 183, 101, "הַפְּתִיחָה בַּגִּרְסָה הָרִאשׁוֹנָה בְּטְוַיְן", gold);
    sign(687, 9, 84, 44, "אַתֶּם כָּאן", "#89544a", ivory, 18, 10);
    sign(873, 725, 90, 42, "אַתֶּם כָּאן", "#89544a", ivory, 18, 73);
    sign(33, 57, 131, 178, "רַעְיוֹן לְסִפּוּר הָרֶקַע\n\nחֲזָרָה\nהַתְחָלָה מֵחָדָשׁ\nשִׁתּוּף", "#242222", ivory, 18);
    box(
      176,
      55,
      284,
      167,
      heb(
        "כַּעֲבֹר שָׁלוֹשׁ שָׁנִים.\nהָעֲבוֹדָה מְשַׁבֶּשֶׁת אֶת הַתָּכְנִיּוֹת לְהָבִיא יְלָדִים.\nג׳וּלְיָה מְקַבֶּלֶת הַצָּעַת עֲבוֹדָה בְּיֵיל שֶׁבְּקוֹנֶטִיקֶט, רָחוֹק מִכָּל מָה שֶׁמֻּכָּר לְךָ. מִשְׂרָה מְעֻלָּה, סְגָנִית רֹאשׁ הַחוּג. הִיא רוֹצָה לָסַעַת. אַתָּה בְּהֶחְלֵט לֹא."
      ),
      "#242222",
      ivory,
      15
    );
    box(
      175,
      225,
      277,
      53,
      heb("לְשַׁכְנֵעַ אוֹתָהּ לְסָרֵב.\nלְהַסְכִּים אִם הִיא תִּסַּע הָלוֹךְ וָשׁוֹב."),
      "#242222",
      "#879cd9",
      15
    );
    save();
  }
  {
    const { sign, save } = sheet("bulletinboardAirSoil");
    sign(219, 407, 212, 79, "מְדִידוֹת טֶמְפֶּרָטוּרָה\nאֲוִיר וְקַרְקַע", "#cbc9c5", black, 22, 1);
    sign(28, 10, 260, 34, "טַבְלַת מְדִידוֹת אֲוִיר", "#cac7c4", black, 17);
    sign(358, 10, 256, 34, "טַבְלַת מְדִידוֹת קַרְקַע", "#cac7c4", black, 17);
    save();
  }
  {
    const { c, sign, save } = sheet("doc_delilahdrawing_burtandturt", 315, 531);
    c.lineWidth = 17;
    c.strokeStyle = "#101010";
    c.beginPath();
    c.moveTo(548, 1370);
    c.bezierCurveTo(-354, 950, 94, 348, 475, 666);
    c.bezierCurveTo(675, 78, 1220, 537, 548, 1370);
    c.stroke();
    c.beginPath();
    c.moveTo(671, 470);
    c.lineTo(924, 55);
    c.lineTo(938, 166);
    c.lineTo(990, 96);
    c.lineTo(931, 222);
    c.lineTo(843, 224);
    c.moveTo(347, 1273);
    c.lineTo(175, 1572);
    c.lineTo(198, 1449);
    c.moveTo(175, 1572);
    c.lineTo(286, 1508);
    c.stroke();
    sign(206, 679, 562, 421, "בֶּרְט\n+\nצַב", "", "#101010", 134, -18);
    save();
  }
}
