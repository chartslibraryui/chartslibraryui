// Reads a local CSV file as text, whatever program saved it. Excel on a Central European Windows saves plain "CSV" in
// Windows-1250 (ą, ł, ż), Western ones in Windows-1252, and "Unicode text" is UTF-16. Everything stays on this computer.
import fs from "node:fs";
import path from "node:path";

const MAX_BYTES = 50 * 1024 * 1024;

/** Letters that only make sense in Windows-1250 when they sit next to other letters: ą ł ż ź ś ć ę ń ř š ť ž ů ő ű. */
const CENTRAL = /[a-z](?:[\xb9\xb3\xbf\x9f\x9d\xbe\xf8\xf9\xf5\xfb])|(?:[\xb3\xbf\x9f\x9c\xa3\xaf\x8f\x8c])[a-z]/gi;

/** Bytes → text. A BOM decides; then UTF-8 when the bytes are valid; otherwise Windows-1250 or Windows-1252. */
export function decodeText(bytes, encoding) {
  if (encoding) {
    try {
      return new TextDecoder(encoding).decode(bytes);
    } catch {
      throw new Error(`Unknown encoding "${encoding}". Examples: utf-8, windows-1250, windows-1252, utf-16le.`);
    }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    const raw = Buffer.from(bytes).toString("latin1");
    // ø, ù, õ and û are also common in Western Europe, so one hit isn't enough unless it's a clear Polish letter.
    const hits = raw.match(CENTRAL) ?? [];
    const clear = hits.some((h) => /[\xb9\xb3\xbf\x9f\xa3\xaf\x8f]/.test(h));
    return new TextDecoder(clear ? "windows-1250" : "windows-1252").decode(bytes);
  }
}

/** The text of a local CSV file. Refuses URLs and network paths, and explains Excel workbooks. */
export function readCsvText(file, cwd, encoding) {
  if (/^(?:[a-z][a-z0-9+.-]*:\/\/|[\\/]{2})/i.test(file)) throw new Error("Pass a local CSV file path.");
  const source = path.resolve(cwd, file);
  let stat;
  try {
    stat = fs.statSync(source);
  } catch {
    throw new Error(`File not found: ${file}`);
  }
  if (!stat.isFile()) throw new Error("Pass a regular CSV file.");
  if (stat.size > MAX_BYTES) throw new Error("The CSV is over 50 MB.");
  const bytes = fs.readFileSync(source);
  if (/\.(xlsx|xlsm|xls|xlsb|ods|numbers)$/i.test(file) || (bytes[0] === 0x50 && bytes[1] === 0x4b))
    throw new Error(`${path.basename(file)} is a workbook. Open the sheet in Excel and save it with File → Save As → CSV UTF-8, then use that file.`);
  return decodeText(bytes, encoding);
}
