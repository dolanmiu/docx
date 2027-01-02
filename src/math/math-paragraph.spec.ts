import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { stringifyXmlable } from "@util/xml";
import { InternalHyperlink, Math, MathRun, Paragraph, TextRun } from "docx";

import { latexToMath } from "./latex-to-math";
import { MathParagraph, type MathParagraphAlignment } from "./math-paragraph";
import { MathPhantom } from "./math-phantom";

const toXml = (component: Paragraph): string => stringifyXmlable(new Formatter().format(component));

const equation = (text: string): Math => new Math({ children: [new MathRun(text)] });

describe("MathParagraph", () => {
    it("writes its equations in m:oMathPara, with no properties when no alignment is given", () => {
        expect(toXml(new Paragraph({ children: [new MathParagraph({ children: [equation("a+b=c")] })] }))).toBe(
            "<w:p><m:oMathPara><m:oMath><m:r><m:t>a+b=c</m:t></m:r></m:oMath></m:oMathPara></w:p>",
        );
    });

    it("writes every equation it is given, in order", () => {
        expect(toXml(new Paragraph({ children: [new MathParagraph({ children: [equation("x"), equation("y")] })] }))).toBe(
            "<w:p><m:oMathPara><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath><m:oMath><m:r><m:t>y</m:t></m:r></m:oMath></m:oMathPara></w:p>",
        );
    });

    it.each<readonly [MathParagraphAlignment, string]>([
        ["left", "left"],
        ["right", "right"],
        ["center", "center"],
        ["centerAsGroup", "centerGroup"],
    ])("writes the alignment %s as m:jc %s, before the equations", (alignment, justification) => {
        expect(toXml(new Paragraph({ children: [new MathParagraph({ alignment, children: [equation("x")] })] }))).toBe(
            `<w:p><m:oMathPara><m:oMathParaPr><m:jc m:val="${justification}"/></m:oMathParaPr><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath></m:oMathPara></w:p>`,
        );
    });

    it("writes the equations latexToMath makes", () => {
        expect(
            toXml(new Paragraph({ children: [new MathParagraph({ children: [new Math({ children: latexToMath("$$x^2$$") })] })] })),
        ).toBe(
            "<w:p><m:oMathPara><m:oMath><m:sSup><m:sSupPr/><m:e><m:r><m:t>x</m:t></m:r></m:e><m:sup><m:r><m:t>2</m:t></m:r></m:sup></m:sSup></m:oMath></m:oMathPara></w:p>",
        );
    });

    it("goes wherever a Math goes, such as beside text and in a hyperlink", () => {
        const paragraph = new Paragraph({
            children: [
                new TextRun("a"),
                new InternalHyperlink({
                    anchor: "x",
                    targetFrame: "equations",
                    children: [new MathParagraph({ children: [equation("x")] })],
                }),
            ],
        });
        expect(toXml(paragraph)).toBe(
            '<w:p><w:r><w:t xml:space="preserve">a</w:t></w:r><w:hyperlink w:history="1" w:anchor="x" w:tgtFrame="equations"><m:oMathPara><m:oMath><m:r><m:t>x</m:t></m:r></m:oMath></m:oMathPara></w:hyperlink></w:p>',
        );
    });

    it("throws when it has no equations, which the schema requires", () => {
        expect(() => new MathParagraph({ children: [] })).toThrow("MathParagraph: there are no children. Give at least one Math");
    });

    it("throws for a MathParagraph in its children, which is a Math to TypeScript", () => {
        expect(() => new MathParagraph({ children: [equation("x"), new MathParagraph({ children: [equation("y")] })] })).toThrow(
            "MathParagraph: child 2 is a MathParagraph, which can't go in another. Give the Math in its children instead",
        );
    });

    it("throws for an alignment it doesn't know, for code that isn't type checked", () => {
        expect(
            () => new MathParagraph({ alignment: "centerGroup" as unknown as MathParagraphAlignment, children: [equation("x")] }),
        ).toThrow('MathParagraph: alignment is "centerGroup", which isn\'t one of "left", "right", "center", "centerAsGroup"');
    });

    it("can't go in an argument of other math, as a Math can't", () => {
        expect(() => new MathPhantom({ children: [new MathParagraph({ children: [equation("x")] })] })).toThrow(
            "MathPhantom: children holds a Math or a MathParagraph",
        );
    });
});
