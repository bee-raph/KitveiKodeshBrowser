import fs from "node:fs";
import { deserialize } from "bson";
export function* documents(file) {
  const fd = fs.openSync(
    file ||
      process.env.TEXTS ||
      "../ShassBrowser/.sefaria/dump/sefaria/texts.bson",
    "r",
  );
  const header = Buffer.alloc(4);
  while (fs.readSync(fd, header)) {
    const b = Buffer.allocUnsafe(header.readInt32LE());
    header.copy(b);
    if (fs.readSync(fd, b, 4, b.length - 4) !== b.length - 4)
      throw Error("Truncated snapshot");
    yield deserialize(b);
  }
  fs.closeSync(fd);
}
