import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { stringifyXmlable } from "@util/xml";
import { InternalHyperlink, Math, MathFraction, MathRun, MathSuperScript, Paragraph } from "docx";

import { MathParagraph } from "./math-paragraph";
import { MathPhantom } from "./math-phantom";
import { DeletedMath, InsertedMath } from "./math-track-change";

const change = { id: 1, author: "Author", date: "2020-10-06T09:00:00Z" };
const attributes = { _attr: { "w:id": 1, "w:author": "Author", "w:date": "2020-10-06T09:00:00Z" } };
const run = (text: string): object => ({ "m:r": [{ "m:t": [text] }] });
const mathOf = (text: string): Math => new Math({ children: [new MathRun(text)] });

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

describe("DeletedMath", () => {
    it("should put the equations in a w:del, with their text in m:t", () => {
        const fraction = new Math({ children: [new MathFraction({ numerator: [new MathRun("a")], denominator: [new MathRun("b")] })] });
        const tree = new Formatter().format(new DeletedMath({ ...change, children: [fraction] }));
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

describe.each([
    ["InsertedMath", InsertedMath, "w:ins"],
    ["DeletedMath", DeletedMath, "w:del"],
] as const)("%s as a Math", (owner, TrackedMath, name) => {
    const open = `<${name} w:id="1" w:author="Author" w:date="2020-10-06T09:00:00Z">`;
    const math = "<m:oMath><m:r><m:t>x</m:t></m:r></m:oMath>";

    it("goes wherever a Math goes, such as in a paragraph and in a hyperlink", () => {
        const tracked = new TrackedMath({ ...change, children: [mathOf("x")] });
        const paragraph = new Paragraph({ children: [tracked, new InternalHyperlink({ anchor: "a", children: [tracked] })] });
        expect(stringifyXmlable(new Formatter().format(paragraph))).toBe(
            `<w:p>${open}${math}</${name}><w:hyperlink w:history="1" w:anchor="a">${open}${math}</${name}></w:hyperlink></w:p>`,
        );
    });

    it("takes display math", () => {
        const tracked = new TrackedMath({ ...change, children: [new MathParagraph({ children: [mathOf("x")] })] });
        expect(stringifyXmlable(new Formatter().format(tracked))).toBe(`${open}<m:oMathPara>${math}</m:oMathPara></${name}>`);
    });

    it("throws for a tracked change in its children, which is a Math to TypeScript", () => {
        const tracked = new InsertedMath({ ...change, children: [mathOf("x")] });
        expect(() => new TrackedMath({ ...change, children: [mathOf("y"), tracked] })).toThrow(
            `${owner}: child 2 is an InsertedMath or a DeletedMath, which can't go in another. Give the Math in its children instead`,
        );
    });

    it("can't go in a MathParagraph, or in an argument of other math, as the schema doesn't allow it there", () => {
        const tracked = new TrackedMath({ ...change, children: [mathOf("x")] });
        expect(() => new MathParagraph({ children: [tracked] })).toThrow(
            "MathParagraph: child 1 is an InsertedMath or a DeletedMath, which can't go in a MathParagraph. Put the MathParagraph in it instead",
        );
        expect(() => new MathPhantom({ children: [tracked] })).toThrow("MathPhantom: children holds a Math or a MathParagraph");
    });
});
