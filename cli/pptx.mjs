// A small PowerPoint (.pptx) writer with no dependencies: a title slide, slides with one chart picture, and text slides.
// Titles and text are real PowerPoint placeholders, so you can edit them and they follow your company template when you
// paste the slides into it. A .pptx file is a zip of XML files; both parts are written here.
import { deflateRawSync } from "node:zlib";

/* ---------------------------------------------------------------- zip */

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** files: [name, Buffer | string][] → zip bytes. The date is fixed, so the same input gives the same file. */
export function zip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of files) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const stored = name.endsWith(".png"); // already compressed
    const body = stored ? raw : deflateRawSync(raw);
    const file = Buffer.from(name, "utf8");
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); // version needed
    head.writeUInt16LE(0x0800, 2); // UTF-8 names
    head.writeUInt16LE(stored ? 0 : 8, 4);
    head.writeUInt16LE(0, 6);
    head.writeUInt16LE(0x21, 8); // 1980-01-01
    head.writeUInt32LE(crc32(raw), 10);
    head.writeUInt32LE(body.length, 14);
    head.writeUInt32LE(raw.length, 18);
    head.writeUInt16LE(file.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), head, file, body);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), head, tail, file);
    offset += 30 + file.length + body.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

/* --------------------------------------------------------------- pptx */

const EMU = 914400;
export const SLIDE = { width: 13.333, height: 7.5 }; // inches, 16:9
/** Where the chart goes, in inches. */
export const CHART_AREA = { x: 0.6, y: 1.45, width: 12.133, height: 5.2 };

const xml = (v) =>
  String(v ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const emu = (inches) => Math.round(inches * EMU);
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const OD = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG = "http://schemas.openxmlformats.org/package/2006";
const CT = "application/vnd.openxmlformats-officedocument.presentationml";

const rels = (list) =>
  `${HEAD}<Relationships xmlns="${PKG}/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type.startsWith("http") ? type : `${OD}/${type}`}" Target="${target}"/>`).join("")}</Relationships>`;
const box = ({ x, y, width, height }) => `<a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(width)}" cy="${emu(height)}"/></a:xfrm>`;
const GROUP =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

const paragraphs = (text, lang) =>
  (Array.isArray(text) ? text : [text]).map((line) => `<a:p><a:r><a:rPr lang="${xml(lang)}" dirty="0"/><a:t>${xml(line)}</a:t></a:r></a:p>`).join("");
/** A placeholder shape. `rect` is only set on the master and layouts; slides inherit the position. */
const placeholder = ({ id, name, type, idx, rect, props = "<a:bodyPr/>", list = "", text, lang = "en-US" }) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="${type}"${idx ? ` idx="${idx}"` : ""}/></p:nvPr></p:nvSpPr><p:spPr>${rect ? `${box(rect)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` : ""}</p:spPr><p:txBody>${props}<a:lstStyle>${list}</a:lstStyle>${paragraphs(text ?? "", lang)}</p:txBody></p:sp>`;
const number = (id, rect) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Slide number"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldNum" sz="quarter" idx="12"/></p:nvPr></p:nvSpPr><p:spPr>${rect ? `${box(rect)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` : ""}</p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:lstStyle>${rect ? '<a:lvl1pPr algn="r"><a:defRPr sz="1000"><a:solidFill><a:schemeClr val="tx2"/></a:solidFill></a:defRPr></a:lvl1pPr>' : ""}</a:lstStyle><a:p><a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum"><a:rPr lang="en-US"/><a:t>‹#›</a:t></a:fld></a:p></p:txBody></p:sp>`;

const TITLE_AT = { x: 0.6, y: 0.4, width: 12.133, height: 0.9 };
const BODY_AT = { x: 0.6, y: 1.55, width: 12.133, height: 5 };
const NOTE_AT = { x: 0.6, y: 6.8, width: 11, height: 0.4 };
const NUMBER_AT = { x: 11.733, y: 6.8, width: 1, height: 0.4 };
const NOTE_STYLE = '<a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="1100"><a:solidFill><a:schemeClr val="tx2"/></a:solidFill></a:defRPr></a:lvl1pPr>';

const layout = (name, type, shapes) =>
  `${HEAD}<p:sldLayout ${NS} type="${type}" preserve="1"><p:cSld name="${name}"><p:spTree>${GROUP}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const theme = (font) => {
  const color = (tag, hex) => `<a:${tag}><a:srgbClr val="${hex}"/></a:${tag}>`;
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const face = `<a:latin typeface="${xml(font)}"/><a:ea typeface=""/><a:cs typeface=""/>`;
  return `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Slides"><a:themeElements><a:clrScheme name="Slides">${[
    ["dk1", "111827"], ["lt1", "FFFFFF"], ["dk2", "6B7280"], ["lt2", "F3F4F6"], ["accent1", "2563EB"], ["accent2", "0D9488"], ["accent3", "D97706"], ["accent4", "7C3AED"], ["accent5", "DB2777"], ["accent6", "64748B"], ["hlink", "2563EB"], ["folHlink", "7C3AED"],
  ].map(([t, h]) => color(t, h)).join("")}</a:clrScheme><a:fontScheme name="Slides"><a:majorFont>${face}</a:majorFont><a:minorFont>${face}</a:minorFont></a:fontScheme><a:fmtScheme name="Slides"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${`<a:ln w="9525">${fill}</a:ln>`.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
};

const levels = (sizes) =>
  sizes
    .map((sz, i) => `<a:lvl${i + 1}pPr marL="${228600 + i * 342900}" indent="-228600"><a:spcBef><a:spcPts val="1000"/></a:spcBef><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="${sz}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${i + 1}pPr>`)
    .join("");

/**
 * slides: { kind: "title", title, subtitle } | { kind: "chart", title, note, image: { data, width, height, alt } }
 *       | { kind: "text", title, text: string[], note }
 * → Buffer of the .pptx file.
 */
export function buildPptx(slides, { title = "Slides", lang = "en-US", font = "Arial" } = {}) {
  const files = [];
  const images = [];
  const slideFiles = slides.map((slide, i) => {
    const n = i + 1;
    const layoutNo = slide.kind === "title" ? 1 : slide.kind === "text" ? 3 : 2;
    const links = [["rId1", "slideLayout", `../slideLayouts/slideLayout${layoutNo}.xml`]];
    let shapes = placeholder({ id: 2, name: "Title", type: slide.kind === "title" ? "ctrTitle" : "title", text: slide.title, lang });
    if (slide.kind === "title" && slide.subtitle) shapes += placeholder({ id: 3, name: "Subtitle", type: "subTitle", idx: 1, text: slide.subtitle, lang });
    if (slide.kind === "text") shapes += placeholder({ id: 3, name: "Text", type: "body", idx: 1, text: slide.text, lang });
    if (slide.kind === "chart") {
      const { width, height, data, alt } = slide.image;
      const k = Math.min(CHART_AREA.width / width, CHART_AREA.height / height);
      const w = width * k;
      const h = height * k;
      images.push([`ppt/media/chart${n}.png`, data]);
      links.push(["rId2", "image", `../media/chart${n}.png`]);
      shapes += `<p:pic><p:nvPicPr><p:cNvPr id="4" name="Chart" descr="${xml(alt)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${box({ x: CHART_AREA.x + (CHART_AREA.width - w) / 2, y: CHART_AREA.y + (CHART_AREA.height - h) / 2, width: w, height: h })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
    }
    if (slide.note && slide.kind !== "title") shapes += placeholder({ id: 5, name: "Note", type: "body", idx: 13, text: slide.note, lang });
    if (slide.kind !== "title") shapes += number(6);
    files.push([`ppt/slides/_rels/slide${n}.xml.rels`, rels(links)]);
    return [`ppt/slides/slide${n}.xml`, `${HEAD}<p:sld ${NS}><p:cSld><p:spTree>${GROUP}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`];
  });

  const note = placeholder({ id: 5, name: "Note", type: "body", idx: 13, rect: NOTE_AT, props: '<a:bodyPr anchor="ctr"/>', list: NOTE_STYLE, text: "Note" });
  const layouts = [
    layout("Title slide", "title",
      placeholder({ id: 2, name: "Title", type: "ctrTitle", rect: { x: 0.9, y: 2.3, width: 11.5, height: 1.5 }, props: '<a:bodyPr anchor="b"><a:normAutofit/></a:bodyPr>', list: '<a:lvl1pPr><a:defRPr sz="4000" b="1"/></a:lvl1pPr>', text: "Title" }) +
        placeholder({ id: 3, name: "Subtitle", type: "subTitle", idx: 1, rect: { x: 0.9, y: 3.95, width: 11.5, height: 0.9 }, list: '<a:lvl1pPr marL="0" indent="0"><a:buNone/><a:defRPr sz="2000"><a:solidFill><a:schemeClr val="tx2"/></a:solidFill></a:defRPr></a:lvl1pPr>', text: "Subtitle" })),
    layout("Title and chart", "titleOnly", placeholder({ id: 2, name: "Title", type: "title", text: "Title" }) + note + number(6, NUMBER_AT)),
    layout("Title and text", "obj", placeholder({ id: 2, name: "Title", type: "title", text: "Title" }) + placeholder({ id: 3, name: "Text", type: "body", idx: 1, rect: BODY_AT, text: "Text" }) + note + number(6, NUMBER_AT)),
  ];

  const all = [
    ["[Content_Types].xml", `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="${CT}.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}.slideMaster+xml"/>${layouts.map((_, i) => `<Override PartName="/ppt/slideLayouts/slideLayout${i + 1}.xml" ContentType="${CT}.slideLayout+xml"/>`).join("")}<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${slides.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}.slide+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", rels([["rId1", "officeDocument", "ppt/presentation.xml"], ["rId2", `${PKG}/relationships/metadata/core-properties`, "docProps/core.xml"]])],
    ["docProps/core.xml", `${HEAD}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title></cp:coreProperties>`],
    ["ppt/presentation.xml", `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 10}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${12192000}" cy="${6858000}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`],
    ["ppt/_rels/presentation.xml.rels", rels([["rId1", "slideMaster", "slideMasters/slideMaster1.xml"], ["rId2", "theme", "theme/theme1.xml"], ...slides.map((_, i) => [`rId${i + 10}`, "slide", `slides/slide${i + 1}.xml`])])],
    ["ppt/theme/theme1.xml", theme(font)],
    ["ppt/slideMasters/slideMaster1.xml", `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GROUP}${placeholder({ id: 2, name: "Title", type: "title", rect: TITLE_AT, props: '<a:bodyPr lIns="0" rIns="0" anchor="ctr"><a:normAutofit/></a:bodyPr>', text: "Title" })}${placeholder({ id: 3, name: "Text", type: "body", idx: 1, rect: BODY_AT, props: '<a:bodyPr lIns="0" rIns="0"><a:normAutofit/></a:bodyPr>', text: "Text" })}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst>${layouts.map((_, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join("")}</p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:lnSpc><a:spcPct val="95000"/></a:lnSpc><a:buNone/><a:defRPr sz="2600" b="1"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle>${levels([2000, 1800, 1600])}</p:bodyStyle><p:otherStyle/></p:txStyles></p:sldMaster>`],
    ["ppt/slideMasters/_rels/slideMaster1.xml.rels", rels([...layouts.map((_, i) => [`rId${i + 1}`, "slideLayout", `../slideLayouts/slideLayout${i + 1}.xml`]), [`rId${layouts.length + 1}`, "theme", "../theme/theme1.xml"]])],
    ...layouts.flatMap((body, i) => [
      [`ppt/slideLayouts/slideLayout${i + 1}.xml`, body],
      [`ppt/slideLayouts/_rels/slideLayout${i + 1}.xml.rels`, rels([["rId1", "slideMaster", "../slideMasters/slideMaster1.xml"]])],
    ]),
    ...slideFiles,
    ...files,
    ...images,
  ];
  return zip(all);
}
