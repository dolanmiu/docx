import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Math, MathFraction, MathRun, MathSuperScript } from "@file/paragraph";

import { InsertedMath } from "./inserted-math";

const change = { id: 1, author: "Author", date: "2020-10-06T09:00:00Z" };
const attributes = { _attr: { "w:id": 1, "w:author": "Author", "w:date": "2020-10-06T09:00:00Z" } };
const run = (text: string): object => ({ "m:r": [{ "m:t": [text] }] });

describe("InsertedMath", () => {
    it("should put the equations in a w:ins", () => {
        const tree = new Formatter().format(new InsertedMath({ ...change, children: [new Math({ children: [new MathRun("a+b")] })] }));
        expect(tree).to.deep.equal({ "w:ins": [attributes, { "m:oMath": [run("a+b")] }] });
    });

    it("should mark each structure after its other properties", () => {
        const equation = new Math({
            children: [
                new MathFraction({
                    type: "linear",
                    numerator: [new MathSuperScript({ children: [new MathRun("a")], superScript: [new MathRun("2")] })],
                    denominator: [new MathFraction({ numerator: [new MathRun("b")], denominator: [new MathRun("c")] })],
                }),
            ],
        });
        const tree = new Formatter().format(new InsertedMath({ ...change, children: [equation] }));
        const mark = { "m:ctrlPr": [{ "w:ins": attributes }] };
        expect(tree).to.deep.equal({
            "w:ins": [
                attributes,
                {
                    "m:oMath": [
                        {
                            "m:f": [
                                { "m:fPr": [{ "m:type": { _attr: { "m:val": "lin" } } }, mark] },
                                { "m:num": [{ "m:sSup": [{ "m:sSupPr": [mark] }, { "m:e": [run("a")] }, { "m:sup": [run("2")] }] }] },
                                { "m:den": [{ "m:f": [{ "m:fPr": [mark] }, { "m:num": [run("b")] }, { "m:den": [run("c")] }] }] },
                            ],
                        },
                    ],
                },
            ],
        });
    });

    it("should write only its attributes with no equations", () => {
        const tree = new Formatter().format(new InsertedMath({ ...change, children: [] }));
        expect(tree).to.deep.equal({ "w:ins": attributes });
    });
});
