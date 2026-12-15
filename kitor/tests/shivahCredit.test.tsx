import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import source from "../../patches-metadata/097_the_shivah.json";
import { TranslationCredit } from "../src/components/TranslationCredit";

test("The Shivah credits the translation group and links to its original post", () => {
  const html = renderToStaticMarkup(<TranslationCredit gameId="shivah" />);
  const group = "https://www.facebook.com/groups/hebrewadventure";
  const postId = new URL(source.facebook_post).searchParams.get("multi_permalinks");
  expect(postId).toBe("1600278030576287");
  expect(html).toContain("הרפתקאה בעברית");
  expect(html).toContain(`href="${group}"`);
  expect(html).toContain(`href="${group}/posts/${postId}/"`);
});
