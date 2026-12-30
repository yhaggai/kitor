declare module "bidi-js" {
  export default function bidi(): {
    getEmbeddingLevels(s: string, dir: string): unknown;
    getReorderedIndices(s: string, levels: unknown): number[];
    getMirroredCharactersMap(s: string, levels: unknown): Map<number, string>;
  };
}
