declare module "dxt-js" {
  const codec: {
    flags: { DXT5: number };
    compress(data: Uint8Array, width: number, height: number, flags: number): Uint8Array;
    decompress(data: Uint8Array, width: number, height: number, flags: number): Uint8Array;
  };
  export default codec;
}

declare module "pngjs" {
  export const PNG: {
    sync: {
      read(data: Buffer): { width: number; height: number; data: Buffer };
      write(image: { width: number; height: number; data: Buffer }): Buffer;
    };
  };
}
