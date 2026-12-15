// Preserve AGS source bytes, including voice cues, and keep the supplied spelling.
export function catalog(tra: Buffer) {
  const key = Buffer.from("Avis Durgan");
  const dictionary = 23 + tra.readUInt32LE(19);
  let cursor = dictionary + 8;
  const end = cursor + tra.readUInt32LE(dictionary + 4);
  function read() {
    const size = tra.readUInt32LE(cursor);
    cursor += 4;
    if (cursor + size > end) throw Error("Truncated AGS dictionary");
    const data = tra.subarray(cursor, cursor + size);
    cursor += size;
    return data.map((byte, index) => byte - key[index % key.length]);
  }
  const rows = [];
  const decoder = new TextDecoder("windows-1255", { fatal: true });
  while (cursor < end) {
    const source = read();
    const target = read();
    if (!source.length && !target.length) {
      if (cursor !== end || rows.length !== 2153) throw Error("Unexpected Shivah coverage");
      return rows;
    }
    rows.push({
      id: rows.length,
      english: Buffer.from(source).toString("latin1"),
      hebrew: decoder.decode(target),
    });
  }
  throw Error("Missing AGS dictionary terminator");
}
