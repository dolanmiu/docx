import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { SpaceType } from "@file/shared";

import { Text, textWithBreaks } from "./text";

describe("Text", () => {
    describe("#constructor", () => {
        it("adds the passed in text to the component", () => {
            const t = new Text(" this is\n text");
            const f = new Formatter().format(t);
            expect(f).to.deep.equal({
                "w:t": [{ _attr: { "xml:space": "preserve" } }, " this is\n text"],
            });
        });

        it("adds the passed in text to the component with options", () => {
            const t = new Text({
                text: " this is\n text",
                space: SpaceType.PRESERVE,
            });
            const f = new Formatter().format(t);
            expect(f).to.deep.equal({
                "w:t": [{ _attr: { "xml:space": "preserve" } }, " this is\n text"],
            });
        });

        it("adds the passed in text to the component with options and sets default space type", () => {
            const t = new Text({
                text: " this is\n text",
            });
            const f = new Formatter().format(t);
            expect(f).to.deep.equal({
                "w:t": [{ _attr: { "xml:space": "default" } }, " this is\n text"],
            });
        });
    });
});

describe("textWithBreaks", () => {
    const formatted = (text: string): readonly unknown[] =>
        textWithBreaks(text, (line) => new Text(line)).map((component) => new Formatter().format(component));
    const t = (text: string): Record<string, unknown> => ({ "w:t": [{ _attr: { "xml:space": "preserve" } }, text] });
    const br = { "w:br": {} };

    it("writes a string with no line ending as one text", () => {
        expect(formatted("one line")).to.deep.equal([t("one line")]);
    });

    it("writes an empty string as one empty text, as before", () => {
        expect(formatted("")).to.deep.equal([t("")]);
    });

    it("writes a break at a line feed", () => {
        expect(formatted("a\nb")).to.deep.equal([t("a"), br, t("b")]);
    });

    it("writes one break at a Windows line ending, not two", () => {
        expect(formatted("a\r\nb")).to.deep.equal([t("a"), br, t("b")]);
    });

    it("writes a break at a carriage return on its own", () => {
        expect(formatted("a\rb")).to.deep.equal([t("a"), br, t("b")]);
    });

    it("writes a break at a vertical tab, Word's manual line break, rather than dropping it", () => {
        expect(formatted("Name\vAddress")).to.deep.equal([t("Name"), br, t("Address")]);
    });

    it("keeps an empty line as a second break, with no empty text between", () => {
        expect(formatted("a\n\nb")).to.deep.equal([t("a"), br, br, t("b")]);
    });

    it("keeps the spaces a line starts with", () => {
        expect(formatted("list\n  item")).to.deep.equal([t("list"), br, t("  item")]);
    });

    it("writes a break for a line ending at the start or end of the string", () => {
        expect(formatted("\na\n")).to.deep.equal([br, t("a"), br]);
    });

    it("writes each line with the function given", () => {
        expect(textWithBreaks("a\nb", (line) => new Text({ text: line })).map((c) => new Formatter().format(c))).to.deep.equal([
            { "w:t": [{ _attr: { "xml:space": "default" } }, "a"] },
            br,
            { "w:t": [{ _attr: { "xml:space": "default" } }, "b"] },
        ]);
    });

    it("leaves a tab in the text, which Word shows as a tab", () => {
        expect(formatted("a\tb")).to.deep.equal([t("a\tb")]);
    });
});
