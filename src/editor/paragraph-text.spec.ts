import { describe, expect, it } from "vitest";

import type { XmlElement } from "docx";

import { replaceText, textOfParagraph } from "./paragraph-text";

const text = (value: string): XmlElement => ({ type: "element", name: "w:t", elements: [{ type: "text", text: value }] });
const element = (name: string, ...elements: readonly XmlElement[]): XmlElement => ({ type: "element", name, elements: [...elements] });
const plain = (base: string): XmlElement => element("w:r", text(base));
const guided = (base: string, guide: string): XmlElement =>
    element("w:r", element("w:ruby", element("w:rt", plain(guide)), element("w:rubyBase", plain(base))));

/** How many times the paragraph's content is read to replace all of its text, which is counted in what a paragraph holds */
const readsToReplaceAll = (word: (base: string) => XmlElement): number => {
    const paragraph = element("w:p", ...Array.from({ length: 500 }, (_, index) => word(`語${index}`)));
    let reads = 0;
    let held = paragraph.elements;
    // eslint-disable-next-line functional/immutable-data
    Object.defineProperty(paragraph, "elements", {
        get: () => {
            reads++;
            return held;
        },
        set: (elements) => {
            held = elements;
        },
    });
    const length = textOfParagraph(paragraph).length;
    reads = 0;

    replaceText(paragraph, [{ start: 0, end: length }], "X", []);

    expect(textOfParagraph(paragraph)).toBe("X");
    return reads;
};

describe("replaceText", () => {
    // From review of the change: a paragraph of hundreds of separately guided words was read again for each of them
    it("should read a paragraph no more times for 500 phonetic guides in it than for 500 runs without", () => {
        const withoutGuides = readsToReplaceAll(plain);

        expect(readsToReplaceAll((base) => guided(base, "ご"))).toBeLessThanOrEqual(withoutGuides + 10);
    });
});
