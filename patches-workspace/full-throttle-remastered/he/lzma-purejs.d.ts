declare module "lzma-purejs" {
  export default class Lzma {
    static decompressFile(input: Uint8Array): Uint8Array;
  }
}
