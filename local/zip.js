/**
 * Writes a ZIP, with nothing but what a browser has.
 */

"use strict";

/**
 * Put the files in a ZIP. They are stored as they are: a PDF is compressed already.
 *
 * Parameters:
 *     Mandatory:
 *         - files (object[]): Each with its name, e.g. "MA1200/2024-2025 MA1200-2425A.pdf",
 *           and bytes (Uint8Array).
 * Returns:
 *     Blob: The ZIP.
 */
function createZIP(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const nameBytes = new TextEncoder().encode(name);
    // What a file's own header and its line in the directory have in common, from the
    // version of ZIP to the length of the name. Method 0, stored, is left at 0.
    const fields = new DataView(new ArrayBuffer(26));
    fields.setUint16(0, 20, true);
    // The name is in UTF-8.
    fields.setUint16(2, 0x0800, true);
    // 1 January 1980, the first date a ZIP can have; the library gives none.
    fields.setUint16(8, 0x0021, true);
    fields.setUint32(10, computeCRC(bytes), true);
    fields.setUint32(14, bytes.length, true);
    fields.setUint32(18, bytes.length, true);
    fields.setUint16(22, nameBytes.length, true);
    parts.push("PK\x03\x04", fields, nameBytes, bytes);

    const place = new DataView(new ArrayBuffer(14));
    place.setUint32(10, offset, true);
    directory.push("PK\x01\x02\x14\x00", fields, place, nameBytes);
    offset += 30 + nameBytes.length + bytes.length;
  }

  const end = new DataView(new ArrayBuffer(18));
  end.setUint16(4, files.length, true);
  end.setUint16(6, files.length, true);
  end.setUint32(8, new Blob(directory).size, true);
  end.setUint32(12, offset, true);

  parts.push(...directory, "PK\x05\x06", end);

  return new Blob(parts, { type: "application/zip" });
}

/**
 * Compute the checksum that a ZIP keeps of each file (CRC-32).
 *
 * Parameters:
 *     Mandatory:
 *         - bytes (Uint8Array): The file.
 * Returns:
 *     number: e.g. 0xcbf43926 for the text "123456789".
 */
function computeCRC(bytes) {
  let crc = ~0;
  for (const eachByte of bytes) {
    crc ^= eachByte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }

  return ~crc >>> 0;
}
