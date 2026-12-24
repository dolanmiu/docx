import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { createPositionOffset } from "./position-offset";

describe("createPositionOffset", () => {
    describe("#constructor()", () => {
        it("should create a element with correct root key", () => {
            const tree = new Formatter().format(createPositionOffset(50));
            expect(tree).to.deep.equal({
                "wp:posOffset": ["50"],
            });
        });

        it("should write a whole number, as the schema's offsets are integers", () => {
            expect(new Formatter().format(createPositionOffset(914400 * 1.1))).to.deep.equal({ "wp:posOffset": ["1005840"] });
            expect(new Formatter().format(createPositionOffset(-300.5))).to.deep.equal({ "wp:posOffset": ["-301"] });
        });

        it("should write a string as given, as JavaScript callers can pass one", () => {
            expect(new Formatter().format(createPositionOffset("914400" as never))).to.deep.equal({ "wp:posOffset": ["914400"] });
        });

        it("should throw on numbers that aren't finite", () => {
            expect(() => createPositionOffset(NaN)).to.throw("Invalid value 'NaN' specified. Must be an integer.");
        });
    });
});
