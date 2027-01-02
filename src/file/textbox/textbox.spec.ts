import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Body } from "@file/document";
import { File } from "@file/file";
import { Bookmark, ExternalHyperlink, InternalHyperlink, Paragraph, TextRun } from "@file/paragraph";

import { Textbox } from "./textbox";

const createTextbox = (): Textbox =>
    new Textbox({
        alignment: "center",
        style: {
            width: "10pt",
        },
        children: [new Paragraph("test-content")],
    });

// The run the textbox's picture is in
const TEXTBOX_RUN = {
    "w:r": [
        {
            "w:pict": [
                {
                    "v:shape": [
                        { _attr: { id: expect.any(String), type: "#_x0000_t202", style: "width:10pt;height:1in" } },
                        {
                            "v:textbox": [
                                { _attr: { style: "mso-fit-shape-to-text:t;" } },
                                {
                                    "w:txbxContent": [
                                        {
                                            "w:p": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "test-content"] }] }],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
};

describe("VmlTextbox", () => {
    it("should be a paragraph with its picture in a run", () => {
        const tree = new Formatter().format(createTextbox());

        expect(tree).toStrictEqual({
            "w:p": [{ "w:pPr": [{ "w:jc": { _attr: { "w:val": "center" } } }] }, TEXTBOX_RUN],
        });
    });

    it("should be only a run in a paragraph's children, rather than a paragraph in a paragraph", () => {
        const alone = new Formatter().format(new Paragraph({ children: [createTextbox()] }));
        expect(alone).toStrictEqual({ "w:p": [TEXTBOX_RUN] });

        const afterText = new Formatter().format(new Paragraph({ children: [new TextRun("Hello"), createTextbox()] }));
        expect(afterText).toStrictEqual({
            "w:p": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "Hello"] }] }, TEXTBOX_RUN],
        });
    });

    it("should be only a run in an internal hyperlink in a paragraph", () => {
        const paragraph = new Paragraph({
            children: [new InternalHyperlink({ anchor: "target", children: [createTextbox()] })],
        });

        expect(new Formatter().format(paragraph)).toStrictEqual({
            "w:p": [{ "w:hyperlink": [{ _attr: { "w:anchor": "target", "w:history": 1 } }, TEXTBOX_RUN] }],
        });
    });

    it("should be only a run in an external hyperlink in a paragraph", () => {
        const paragraph = new Paragraph({
            children: [new ExternalHyperlink({ link: "https://example.com", children: [createTextbox()] })],
        });
        const file = new File({ sections: [{ children: [paragraph] }] });

        expect(new Formatter().format(paragraph, { file, viewWrapper: file.Document, stack: [] })).toStrictEqual({
            "w:p": [{ "w:hyperlink": [{ _attr: { "r:id": expect.stringMatching(/^rId.+$/), "w:history": 1 } }, TEXTBOX_RUN] }],
        });
    });

    it("should write a bookmarked textbox as a run between the bookmark markers in a hyperlink", () => {
        const bookmark = new Bookmark({ id: "box", children: [createTextbox()] });
        const paragraph = new Paragraph({
            children: [new InternalHyperlink({ anchor: "target", children: [bookmark] })],
        });
        const formatter = new Formatter();
        const id = formatter.format(bookmark.start)["w:bookmarkStart"]._attr["w:id"];

        expect(formatter.format(paragraph)).toStrictEqual({
            "w:p": [
                {
                    "w:hyperlink": [
                        { _attr: { "w:anchor": "target", "w:history": 1 } },
                        { "w:bookmarkStart": { _attr: { "w:id": id, "w:name": "box" } } },
                        TEXTBOX_RUN,
                        { "w:bookmarkEnd": { _attr: { "w:id": id } } },
                    ],
                },
            ],
        });
    });

    it("should be a paragraph of its own in a section's children", () => {
        const body = new Body();
        body.push(createTextbox());

        expect(new Formatter().format(body)).toStrictEqual({
            "w:body": [{ "w:p": [{ "w:pPr": [{ "w:jc": { _attr: { "w:val": "center" } } }] }, TEXTBOX_RUN] }],
        });
    });

    it("should write its text as a paragraph in the textbox, before its children", () => {
        const contentOf = (textbox: Textbox): readonly unknown[] =>
            new Formatter().format(textbox)["w:p"][0]["w:r"][0]["w:pict"][0]["v:shape"][1]["v:textbox"][1]["w:txbxContent"];
        const paragraph = (text: string): unknown => ({ "w:p": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, text] }] }] });

        expect(contentOf(new Textbox({ text: "Hello" }))).toStrictEqual([paragraph("Hello")]);
        expect(contentOf(new Textbox({ text: "Hello", children: [new Paragraph("World")] }))).toStrictEqual([
            paragraph("Hello"),
            paragraph("World"),
        ]);
        expect(contentOf(new Textbox({ text: "", children: [new Paragraph("World")] }))).toStrictEqual([paragraph("World")]);
    });
});
