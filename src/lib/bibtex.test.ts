import { describe, expect, it } from "vitest";
import { EMPTY_ITEM } from "../db/repo";
import type { Author, Item } from "../db/schema";
import { bibtex, bibtexKey, bibtexType } from "./bibtex";

const author = (first_name: string, last_name: string): Author => ({ id: first_name, first_name, last_name, link: null, bio: null });
const item: Item = { ...EMPTY_ITEM, id: "x", category_id: "c", created_at: "", title: "Attention Is All You Need", year: 2017, link: "https://arxiv.org/abs/1706.03762", pages: "1 - 15", abstract: 'Uses 100% of "attention"' };

describe("bibtex", () => {
  it("builds the citation key from surname, year and first significant word", () => {
    expect(bibtexKey(item, [author("Ashish", "Vaswani"), author("Noam", "Shazeer")])).toBe("vaswani2017attention");
    expect(bibtexKey({ title: "The Art", year: null }, [])).toBe("unknownthe");
  });
  it("maps item types to entry types", () => {
    expect(bibtexType("Research Paper")).toBe("article");
    expect(bibtexType("Book")).toBe("book");
    expect(bibtexType("Thesis")).toBe("phdthesis");
    expect(bibtexType("Report")).toBe("techreport");
  });
  it("renders fields with escaping and author joins", () => {
    const out = bibtex(item, [author("Ashish", "Vaswani"), author("Noam", "Shazeer")]);
    expect(out).toBe(
      "@article{vaswani2017attention,\n  title={{Attention Is All You Need}},\n  author={Vaswani, Ashish and Shazeer, Noam},\n  year={2017},\n  pages={1--15},\n  url={https://arxiv.org/abs/1706.03762},\n  abstract={{Uses 100\\% of ''attention''}}\n}\n",
    );
  });
});
