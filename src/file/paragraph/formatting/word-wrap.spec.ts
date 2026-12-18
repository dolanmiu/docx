import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { createWordWrap } from "./word-wrap";

describe("WordWrap", () => {
    it("should write w:wordWrap off, as Word does, when lines may break inside words", () => {
        const wordWrap = createWordWrap(true);
        const tree = new Formatter().format(wordWrap);

        expect(tree).to.deep.equal({
            "w:wordWrap": {
                _attr: {
                    "w:val": 0,
                },
            },
        });
    });

    it("should write w:wordWrap on when lines may not break inside words", () => {
        const tree = new Formatter().format(createWordWrap(false));

        expect(tree).to.deep.equal({ "w:wordWrap": {} });
    });
});
