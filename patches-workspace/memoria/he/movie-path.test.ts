import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import test from "node:test";

test("macOS movie lookup accepts a symlinked Hebrew game root and rejects a different copy", {
  skip: process.platform !== "darwin",
}, (t) => {
  const root = mkdtempSync("/tmp/memoria-path-");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const actual = join(root, "ממוריה test");
  mkdirSync(actual);
  const alias = join(root, "alias");
  symlinkSync(actual, alias);
  const name = "video.vv032";
  for (const folder of [actual, root]) writeFileSync(join(folder, name), "");
  const source = join(root, "lookup.m");
  writeFileSync(
    source,
    `
 #import "menu.m"
 int main(int argc,char **argv){
   @autoreleasepool {
     timeline=@{@"video.vv032":@[]};
     NSString *directory=movieDirectory([NSString stringWithUTF8String:argv[1]]);
     int fd=open(argv[2],O_RDONLY),other=open(argv[3],O_RDONLY);
     if(fd<0||other<0||!directory)return 1;
     if(![trackForFD(fd,directory) isEqual:@"video.vv032"])return 2;
     if(trackForFD(other,directory))return 3;
     close(fd);
     if(trackForFD(fd,directory))return 4;
     close(other);
     return 0;
   }
 }`
  );
  const bin = join(root, "lookup");
  execFileSync("clang", [
    "-Werror",
    "-fobjc-arc",
    "-fblocks",
    "-framework",
    "Cocoa",
    "-I",
    resolve("renderer"),
    source,
    "-o",
    bin,
  ]);
  assert.equal(execFileSync(bin, [alias, join(alias, name), join(root, name)]).length, 0);
});
