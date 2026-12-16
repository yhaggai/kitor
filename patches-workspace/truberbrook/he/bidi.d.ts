declare module "bidi-js" {
  export default function bidiFactory(): {
    getEmbeddingLevels(text: string, direction: "rtl" | "ltr"): { levels: Uint8Array };
    getMirroredCharactersMap(text: string, levels: Uint8Array): Map<number, string>;
    getReorderedIndices(text: string, levels: unknown): number[];
  };
}
