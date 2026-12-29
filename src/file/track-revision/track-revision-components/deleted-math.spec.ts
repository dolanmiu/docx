import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Math, MathFraction, MathRun } from "@file/paragraph";

import { DeletedMath } from "./deleted-math";

const change = { id: 1, author: "Author", date: "2020-10-06T09:00:00Z" };
const attributes = { _attr: { "w:id": 1, "w:author": "Author", "w:date": "2020-10-06T09:00:00Z" } };
const run = (text: string): object => ({ "m:r": [{ "m:t": [text] }] });

describe("DeletedMath", () => {
    it("should put the equations in a w:del, with their text in m:t", () => {
        const equation = new Math({ children: [new MathFraction({ numerator: [new MathRun("a")], denominator: [new MathRun("b")] })] });
        const tree = new Formatter().format(new DeletedMath({ ...change, children: [equation] }));
        expect(tree).to.deep.equal({
            "w:del": [
                attributes,
                {
                    "m:oMath": [
                        {
                            "m:f": [
                                { "m:fPr": [{ "m:ctrlPr": [{ "w:del": attributes }] }] },
                                { "m:num": [run("a")] },
                                { "m:den": [run("b")] },
                            ],
                        },
                    ],
                },
            ],
        });
    });

    it("should write only its attributes with no equations", () => {
        const tree = new Formatter().format(new DeletedMath({ ...change, children: [] }));
        expect(tree).to.deep.equal({ "w:del": attributes });
    });
});
