import { describe, expect, it, vi } from "vitest";

import type { IViewWrapper } from "@file/document-wrapper";
import type { File } from "@file/file";
import type { FileChild } from "@file/file-child";
import { FootnoteReferenceRun } from "@file/footnotes/footnote/run/reference-run";
import { Bookmark, ConcreteHyperlink, Paragraph, type ParagraphChild, TextRun } from "@file/paragraph";
import { WpsShapeRun } from "@file/paragraph/run/wps-shape-run";
import { Table, TableCell, TableRow } from "@file/table";
import { Textbox } from "@file/textbox";
import type { XmlElement as Element } from "@util/xml";

import { type IPatch, PatchType } from "./from-docx";
import { replacer } from "./replacer";
import { traverse } from "./traverser";

export const MOCK_JSON = {
    elements: [
        {
            type: "element",
            name: "w:hdr",
            elements: [
                {
                    type: "element",
                    name: "w:p",
                    attributes: { "w14:paraId": "3BE1A671", "w14:textId": "74E856C4", "w:rsidR": "000D38A7", "w:rsidRDefault": "000D38A7" },
                    elements: [
                        {
                            type: "element",
                            name: "w:pPr",
                            elements: [{ type: "element", name: "w:pStyle", attributes: { "w:val": "Header" } }],
                        },
                        {
                            type: "element",
                            name: "w:r",
                            elements: [{ type: "element", name: "w:t", elements: [{ type: "text", text: "This is a {{head" }] }],
                        },
                        {
                            type: "element",
                            name: "w:r",
                            attributes: { "w:rsidR": "004A3A99" },
                            elements: [{ type: "element", name: "w:t", elements: [{ type: "text", text: "er" }] }],
                        },
                        {
                            type: "element",
                            name: "w:r",
                            elements: [
                                { type: "element", name: "w:t", elements: [{ type: "text", text: "_adjective}} don’t you think?" }] },
                            ],
                        },
                    ],
                },
                {
                    type: "element",
                    name: "w:p",
                    elements: [
                        {
                            type: "element",
                            name: "w:r",
                            elements: [
                                {
                                    type: "element",
                                    name: "w:rPr",
                                    elements: [{ type: "element", name: "w:b", attributes: { "w:val": "1" } }],
                                },
                                {
                                    type: "element",
                                    name: "w:t",
                                    elements: [{ type: "text", text: "What a {{bold}} text!" }],
                                },
                                {
                                    type: "element",
                                    name: "w:br",
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
};

describe("replacer", () => {
    describe("replacer", () => {
        it("should return { didFindOccurrence: false } if nothing is added", () => {
            const { didFindOccurrence } = replacer({
                json: {
                    elements: [],
                },
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [],
                },
                patchText: "hello",
                context: vi.fn()(),
            });
            expect(didFindOccurrence).toBe(false);
        });

        it("should replace paragraph type", () => {
            const { element, didFindOccurrence } = replacer({
                json: JSON.parse(JSON.stringify(MOCK_JSON)),
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [new TextRun("Delightful Header")],
                },
                patchText: "{{header_adjective}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
            });

            expect(JSON.stringify(element)).to.contain("Delightful Header");
            expect(didFindOccurrence).toBe(true);
        });

        it("should replace paragraph type without keeping original styles if keepOriginalStyles is false", () => {
            const { element, didFindOccurrence } = replacer({
                json: JSON.parse(JSON.stringify(MOCK_JSON)),
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [new TextRun("sweet")],
                },
                patchText: "{{bold}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
                keepOriginalStyles: false,
            });

            expect(JSON.stringify(element)).to.contain("sweet");
            expect(didFindOccurrence).toBe(true);
            // When keepOriginalStyles is false, the replacement runs should NOT
            // have the original w:rPr elements copied into them
            const secondParagraph = element.elements![0].elements![1];
            const replacementRun = secondParagraph.elements!.find((e) =>
                e.elements?.some((el) => el.elements?.some((t) => t.text === "sweet")),
            );
            // The replacement run should not contain rPr from the original
            const rPrElements = replacementRun?.elements?.filter((e) => e.name === "w:rPr");
            expect(rPrElements).to.have.length(0);
        });

        it("should replace paragraph type keeping original styling if keepOriginalStyles is true", () => {
            const { element, didFindOccurrence } = replacer({
                json: JSON.parse(JSON.stringify(MOCK_JSON)),
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [new TextRun("sweet")],
                },
                patchText: "{{bold}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
                keepOriginalStyles: true,
            });

            expect(JSON.stringify(element)).to.contain("sweet");
            expect(element.elements![0].elements![1].elements).toMatchObject([
                {
                    type: "element",
                    name: "w:r",
                    elements: [
                        {
                            type: "element",
                            name: "w:rPr",
                            elements: [{ type: "element", name: "w:b", attributes: { "w:val": "1" } }],
                        },
                        {
                            type: "element",
                            name: "w:t",
                            elements: [{ type: "text", text: "What a " }],
                        },
                    ],
                },
                {
                    type: "element",
                    name: "w:r",
                    elements: [
                        {
                            type: "element",
                            name: "w:rPr",
                            elements: [{ type: "element", name: "w:b", attributes: { "w:val": "1" } }],
                        },
                        {
                            type: "element",
                            name: "w:t",
                            elements: [{ type: "text", text: "sweet" }],
                        },
                    ],
                },
                {
                    type: "element",
                    name: "w:r",
                    elements: [
                        {
                            type: "element",
                            name: "w:rPr",
                            elements: [{ type: "element", name: "w:b", attributes: { "w:val": "1" } }],
                        },
                        {
                            type: "element",
                            name: "w:t",
                            elements: [{ type: "text", text: " text!" }],
                        },
                        {
                            name: "w:br",
                            type: "element",
                        },
                    ],
                },
            ]);
            expect(didFindOccurrence).toBe(true);
        });

        it("should replace document type", () => {
            const { element, didFindOccurrence } = replacer({
                json: JSON.parse(JSON.stringify(MOCK_JSON)),
                patch: {
                    type: PatchType.DOCUMENT,
                    children: [new Paragraph("Lorem ipsum paragraph")],
                },
                patchText: "{{header_adjective}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
            });

            expect(JSON.stringify(element)).to.contain("Lorem ipsum paragraph");
            expect(didFindOccurrence).toBe(true);
        });

        it("should replace", () => {
            // cspell:disable
            const { element, didFindOccurrence } = replacer({
                json: {
                    elements: [
                        {
                            type: "element",
                            name: "w:hdr",
                            elements: [
                                {
                                    type: "element",
                                    name: "w:p",
                                    elements: [
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "{{" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n          " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "s" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n  " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n    " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n      " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "chool_" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "n" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "{{" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "a" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "ddr" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "ess" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                        { type: "text", text: "\n                    " },
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n      " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:kern",
                                                            attributes: { "w:val": "0" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:sz",
                                                            attributes: { "w:val": "20" },
                                                        },
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:lang",
                                                            attributes: {
                                                                "w:val": "en-US",
                                                                "w:eastAsia": "en-US",
                                                                "w:bidi": "ar-SA",
                                                            },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "}}" }],
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
                // cspell:enable
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [new TextRun("Lorem ipsum paragraph")],
                },
                patchText: "{{address}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
            });

            expect(JSON.stringify(element)).to.contain("Lorem ipsum paragraph");
            expect(didFindOccurrence).toBe(true);
        });

        it("should handle empty runs in patches", () => {
            // cspell:disable
            const { element, didFindOccurrence } = replacer({
                json: {
                    elements: [
                        {
                            type: "element",
                            name: "w:hdr",
                            elements: [
                                {
                                    type: "element",
                                    name: "w:p",
                                    elements: [
                                        {
                                            type: "element",
                                            name: "w:r",
                                            elements: [
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:rPr",
                                                    elements: [
                                                        { type: "text", text: "\n                            " },
                                                        {
                                                            type: "element",
                                                            name: "w:rFonts",
                                                            attributes: { "w:eastAsia": "Times New Roman" },
                                                        },
                                                        { type: "text", text: "\n                        " },
                                                    ],
                                                },
                                                { type: "text", text: "\n                        " },
                                                {
                                                    type: "element",
                                                    name: "w:t",
                                                    elements: [{ type: "text", text: "{{empty}}" }],
                                                },
                                                { type: "text", text: "\n                    " },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
                // cspell:enable
                patch: {
                    type: PatchType.PARAGRAPH,
                    children: [new TextRun({})],
                },
                patchText: "{{empty}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: {
                        Relationships: {},
                    } as unknown as IViewWrapper,
                    stack: [],
                },
                keepOriginalStyles: true,
            });

            expect(JSON.stringify(element)).not.to.contain("{{empty}}");
            expect(didFindOccurrence).toBe(true);
        });

        it("should handle multiple replacements in a single run with multiple text elements", () => {
            // Minimal reproduction of bug where:
            // 1. A w:r (run) contains multiple w:t (text) elements
            // 2. First replacement splits the run, creating additional w:t elements
            // 3. Second replacement must correctly:
            //    - Find the token in the remaining w:t elements (not get confused by earlier parts)
            //    - Split at the correct position in the flattened element array
            const json = {
                elements: [
                    {
                        type: "element",
                        name: "w:p",
                        elements: [
                            {
                                type: "element",
                                name: "w:r",
                                elements: [
                                    {
                                        type: "element",
                                        name: "w:t",
                                        elements: [{ type: "text", text: "A{{token1}}B" }],
                                    },
                                    { type: "element", name: "w:tab" },
                                    {
                                        type: "element",
                                        name: "w:t",
                                        elements: [{ type: "text", text: "C{{token2}}D" }],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            };

            // First replacement
            replacer({
                json,
                patch: { type: PatchType.PARAGRAPH, children: [new TextRun("X")] },
                patchText: "{{token1}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: { Relationships: {} } as unknown as IViewWrapper,
                    stack: [],
                },
            });

            // Second replacement - this is where the bug occurred
            const { didFindOccurrence } = replacer({
                json,
                patch: { type: PatchType.PARAGRAPH, children: [new TextRun("Y")] },
                patchText: "{{token2}}",
                context: {
                    file: {} as unknown as File,
                    viewWrapper: { Relationships: {} } as unknown as IViewWrapper,
                    stack: [],
                },
            });

            expect(didFindOccurrence).toBe(true);

            // Verify the rendered text is correct
            const paragraphs = traverse(json);
            expect(paragraphs[0].text).to.equal("AXBCYD");
        });

        describe("document type with the placeholder in more than one paragraph", () => {
            const createParagraph = (text: string) => ({
                type: "element",
                name: "w:p",
                elements: [
                    {
                        type: "element",
                        name: "w:r",
                        elements: [{ type: "element", name: "w:t", elements: [{ type: "text", text }] }],
                    },
                ],
            });

            const replaceWithTwoParagraphs = (json: Element) =>
                replacer({
                    json,
                    patch: {
                        type: PatchType.DOCUMENT,
                        children: [new Paragraph("INSERTED"), new Paragraph("tail")],
                    },
                    patchText: "{{ph}}",
                    context: {
                        file: {} as unknown as File,
                        viewWrapper: { Relationships: {} } as unknown as IViewWrapper,
                        stack: [],
                    },
                });

            it("should replace every occurrence once and keep the content between them", () => {
                const json = {
                    elements: [
                        {
                            type: "element",
                            name: "w:body",
                            elements: [
                                createParagraph("HEADING ONE"),
                                createParagraph("{{ph}}"),
                                createParagraph("HEADING TWO"),
                                createParagraph("{{ph}}"),
                            ],
                        },
                    ],
                };

                const { didFindOccurrence } = replaceWithTwoParagraphs(json);

                expect(didFindOccurrence).toBe(true);
                expect(traverse(json).map((p) => p.text)).to.deep.equal([
                    "HEADING ONE",
                    "INSERTED",
                    "tail",
                    "HEADING TWO",
                    "INSERTED",
                    "tail",
                ]);
            });

            it("should replace occurrences at different depths", () => {
                const cell = { type: "element", name: "w:tc", elements: [createParagraph("{{ph}}")] };
                const body = {
                    type: "element",
                    name: "w:body",
                    elements: [
                        createParagraph("{{ph}}"),
                        {
                            type: "element",
                            name: "w:tbl",
                            elements: [{ type: "element", name: "w:tr", elements: [cell] }],
                        },
                        createParagraph("END"),
                    ],
                };

                replaceWithTwoParagraphs({ elements: [body] });

                expect(body.elements.map((e) => e.name)).to.deep.equal(["w:p", "w:p", "w:tbl", "w:p"]);
                expect(traverse({ elements: [cell] }).map((p) => p.text)).to.deep.equal(["INSERTED", "tail"]);
                expect(traverse({ elements: [body] }).map((p) => p.text)).to.deep.equal(["INSERTED", "tail", "END", "INSERTED", "tail"]);
            });

            it("should replace a paragraph that contains another occurrence, such as in a text box", () => {
                const textBoxRun = {
                    type: "element",
                    name: "w:r",
                    elements: [{ type: "element", name: "w:txbxContent", elements: [createParagraph("{{ph}}")] }],
                };
                const outerParagraph = { type: "element", name: "w:p", elements: [...createParagraph("{{ph}}").elements, textBoxRun] };
                const body = { type: "element", name: "w:body", elements: [outerParagraph, createParagraph("END")] };

                replaceWithTwoParagraphs({ elements: [body] });

                expect(traverse({ elements: [body] }).map((p) => p.text)).to.deep.equal(["INSERTED", "tail", "END"]);
            });

            it("should not patch an occurrence inside a paragraph that is replaced, as it would be thrown away", () => {
                const textBoxRun = {
                    type: "element",
                    name: "w:r",
                    elements: [{ type: "element", name: "w:txbxContent", elements: [createParagraph("{{ph}}")] }],
                };
                const outerParagraph = { type: "element", name: "w:p", elements: [...createParagraph("{{ph}}").elements, textBoxRun] };

                replaceWithTwoParagraphs({ elements: [{ type: "element", name: "w:body", elements: [outerParagraph] }] });

                // The replaced paragraph is no longer in the document, and its text box was left alone
                expect(traverse({ elements: [textBoxRun] }).map((p) => p.text)).to.deep.equal(["{{ph}}"]);
            });
        });

        describe("document type with a text box", () => {
            it("should write the text box as a paragraph of its own, with its paragraph options", () => {
                const run: Element = {
                    type: "element",
                    name: "w:r",
                    elements: [{ type: "element", name: "w:t", elements: [{ type: "text", text: "{{ph}}" }] }],
                };
                const body: Element = { type: "element", name: "w:body", elements: [{ type: "element", name: "w:p", elements: [run] }] };

                replacer({
                    json: { elements: [body] },
                    patch: {
                        type: PatchType.DOCUMENT,
                        children: [new Textbox({ alignment: "center", children: [new Paragraph("in the box")] })],
                    },
                    patchText: "{{ph}}",
                    context: { file: {} as unknown as File, viewWrapper: { Relationships: {} } as unknown as IViewWrapper, stack: [] },
                });

                expect(body.elements!.map((e) => e.name)).to.deep.equal(["w:p"]);
                expect(body.elements![0].elements!.map((e) => e.name)).to.deep.equal(["w:pPr", "w:r"]);
            });
        });

        describe("document type in a table cell", () => {
            const createParagraph = (text: string): Element => ({
                type: "element",
                name: "w:p",
                elements: [
                    { type: "element", name: "w:r", elements: [{ type: "element", name: "w:t", elements: [{ type: "text", text }] }] },
                ],
            });

            // Patches the placeholder in a cell with these paragraphs, and returns the names of the cell's elements
            const patchCell = (cellElements: readonly Element[], children: readonly FileChild[]): readonly (string | undefined)[] => {
                const cell: Element = { type: "element", name: "w:tc", elements: [...cellElements] };
                replacer({
                    json: {
                        elements: [{ type: "element", name: "w:tbl", elements: [{ type: "element", name: "w:tr", elements: [cell] }] }],
                    },
                    patch: { type: PatchType.DOCUMENT, children },
                    patchText: "{{ph}}",
                    context: { file: {} as unknown as File, viewWrapper: { Relationships: {} } as unknown as IViewWrapper, stack: [] },
                });
                return cell.elements!.map((e) => e.name);
            };

            const TABLE = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("A")] })] })] });

            it("should end the cell with a paragraph when a table replaces its last paragraph, as Word requires", () => {
                expect(patchCell([createParagraph("{{ph}}")], [TABLE])).to.deep.equal(["w:tbl", "w:p"]);
            });

            it("should leave a paragraph in the cell when nothing replaces its only paragraph", () => {
                expect(patchCell([createParagraph("{{ph}}")], [])).to.deep.equal(["w:p"]);
            });

            it("should not add a paragraph when the patch ends with one, or the cell's last paragraph isn't replaced", () => {
                expect(patchCell([createParagraph("{{ph}}")], [TABLE, new Paragraph("B")])).to.deep.equal(["w:tbl", "w:p"]);
                expect(patchCell([createParagraph("{{ph}}"), createParagraph("B")], [TABLE])).to.deep.equal(["w:tbl", "w:p"]);
            });
        });

        describe("paragraph type", () => {
            const context = {
                file: {} as unknown as File,
                viewWrapper: { Relationships: {} } as unknown as IViewWrapper,
                stack: [],
            };
            const createText = (text: string): Element => ({ type: "element", name: "w:t", elements: [{ type: "text", text }] });
            const createRun = (...elements: readonly Element[]): Element => ({ type: "element", name: "w:r", elements: [...elements] });
            const createParagraph = (...elements: readonly Element[]): Element => ({
                type: "element",
                name: "w:p",
                elements: [...elements],
            });
            const italic: Element = { type: "element", name: "w:rPr", elements: [{ type: "element", name: "w:i" }] };

            const replaceWith = (
                json: Element,
                children: readonly ParagraphChild[],
                options: { readonly keepOriginalStyles?: boolean; readonly recursive?: boolean } = {},
            ) => replacer({ json, patch: { type: PatchType.PARAGRAPH, children }, patchText: "{{ph}}", context, ...options });

            const textsOf = (json: Element): readonly string[] => traverse(json).map((p) => p.text);
            const namesOf = (elements: readonly Element[] | undefined): readonly (string | undefined)[] =>
                (elements ?? []).map((e) => e.name);

            it("should replace an occurrence in a paragraph and one inside it, such as in a text box", () => {
                const textBoxRun = createRun({
                    type: "element",
                    name: "w:txbxContent",
                    elements: [createParagraph(createRun(createText("{{ph}}")))],
                });
                const body: Element = {
                    type: "element",
                    name: "w:body",
                    elements: [createParagraph(createRun(createText("{{ph}}")), textBoxRun), createParagraph(createRun(createText("END")))],
                };

                replaceWith({ elements: [body] }, [new TextRun("X")]);

                expect(textsOf({ elements: [body] })).to.deep.equal(["X", "END", "X"]);
            });

            it("should write a run with a footnote reference in its children as runs side by side, not one inside another", () => {
                const paragraph = createParagraph(createRun(createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ children: ["X", new FootnoteReferenceRun(1)] })]);

                const runs = (paragraph.elements ?? []).filter((element) => element.name === "w:r");
                expect(runs.flatMap((run) => namesOf(run.elements)))
                    .to.include("w:footnoteReference")
                    .and.not.include("w:r");
                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["X"]);
            });

            it("should write a text box as a run in the paragraph, rather than a paragraph in a paragraph", () => {
                const paragraph = createParagraph(createRun(italic, createText("before {{ph}} and {{ph}} after")));
                const textbox = new Textbox({ alignment: "center", children: [new Paragraph("in the box")] });

                replaceWith({ elements: [paragraph] }, [new TextRun("X"), textbox]);

                expect(namesOf(paragraph.elements)).to.deep.equal(Array.from({ length: 7 }, () => "w:r"));
                // The run takes the placeholder's formatting, as other runs do, and the text in the box doesn't
                expect([2, 5].map((i) => namesOf(paragraph.elements![i].elements))).to.deep.equal([
                    ["w:rPr", "w:pict"],
                    ["w:rPr", "w:pict"],
                ]);
                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["before X and X after", "in the box", "in the box"]);
            });

            it("should write a bookmarked text box as a run between the bookmark's markers", () => {
                const paragraph = createParagraph(createRun(createText("{{ph}}")));
                const textbox = new Textbox({ children: [new Paragraph("in the box")] });

                replaceWith({ elements: [paragraph] }, [new Bookmark({ id: "box", children: [textbox] })]);

                expect(namesOf(paragraph.elements)).to.deep.equal(["w:r", "w:bookmarkStart", "w:r", "w:bookmarkEnd", "w:r"]);
            });

            it("should replace every occurrence in a paragraph", () => {
                const paragraph = createParagraph(createRun(createText("{{ph}} and {{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["X and X"]);
            });

            it("should only replace the first occurrence in a paragraph if recursive is false", () => {
                const paragraph = createParagraph(createRun(createText("{{ph}} and {{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")], { recursive: false });

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["X and {{ph}}"]);
            });

            it.each([
                { keepOriginalStyles: true, recursive: true, replaced: 2 },
                { keepOriginalStyles: false, recursive: false, replaced: 1 },
            ])("should skip interrupted occurrences with $keepOriginalStyles for styles and $recursive for recursion", (options) => {
                const tab = { type: "element" as const, name: "w:tab" };
                const split = createRun(createText("{{p"), tab, createText("h}}"));
                const paragraph = createParagraph(
                    split,
                    createRun(italic, tab, createText("{{p")),
                    createRun(createText("h}} ")),
                    createRun(createText("{{p"), { type: "element", name: "w:br" }, createText("h}} ")),
                    createRun(italic, createText("{{ph}} ")),
                    createRun(createText("{{p"), { type: "element", name: "w:cr" }, createText("h}}")),
                );

                replaceWith({ elements: [paragraph] }, [new TextRun("X")], options);

                expect(paragraph.elements![0]).to.deep.equal(createRun(createText("{{p"), tab, createText("h}}")));
                expect(textsOf({ elements: [paragraph] })).to.deep.equal([
                    options.recursive ? "{{ph}}X {{ph}} X {{ph}}" : "{{ph}}X {{ph}} {{ph}} {{ph}}",
                ]);
                const insertedRuns = paragraph.elements!.filter((run) => run.elements?.some((child) => child.elements?.[0]?.text === "X"));
                expect(insertedRuns.map((run) => namesOf(run.elements))).to.deep.equal(
                    Array.from({ length: options.replaced }, () => (options.keepOriginalStyles ? ["w:rPr", "w:t"] : ["w:t"])),
                );
            });

            it("should not replace the placeholder in the content it inserts", () => {
                const paragraph = createParagraph(createRun(createText("{{ph}} and {{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun("[{{ph}}]")]);

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["[{{ph}}] and [{{ph}}]"]);
            });

            it("should replace a placeholder in the second text of a run", () => {
                const paragraph = createParagraph(createRun(createText("Name:"), { type: "element", name: "w:tab" }, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["Name:X"]);
            });

            it("should replace the placeholder where it is, when the start of it also comes earlier in the same text", () => {
                const paragraph = createParagraph(createRun(createText("{{p {{p")), createRun(createText("h}} c")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["{{p X c"]);
            });

            it("should keep a ɵ that is in the document's own text", () => {
                const paragraph = createParagraph(createRun(createText("Latin ɵ letter ")), createRun(createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                expect(textsOf({ elements: [paragraph] })).to.deep.equal(["Latin ɵ letter X"]);
            });

            it("should keep the formatting of the text after the placeholder if keepOriginalStyles is false", () => {
                const paragraph = createParagraph(createRun(italic, createText("A {{ph}} B")));

                replaceWith({ elements: [paragraph] }, [new TextRun("X")], { keepOriginalStyles: false });

                expect(paragraph.elements!.map((run) => namesOf(run.elements))).to.deep.equal([
                    ["w:rPr", "w:t"],
                    ["w:t"],
                    ["w:rPr", "w:t"],
                ]);
            });

            it("should merge the original run properties into a run that has its own, keeping its own", () => {
                const originalProperties: Element = {
                    type: "element",
                    name: "w:rPr",
                    elements: [
                        { type: "element", name: "w:i" },
                        { type: "element", name: "w:color", attributes: { "w:val": "FF0000" } },
                    ],
                };
                const paragraph = createParagraph(createRun(originalProperties, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", bold: true, color: "00FF00" })]);

                const insertedRun = paragraph.elements![1];
                expect(namesOf(insertedRun.elements)).to.deep.equal(["w:rPr", "w:t"]);
                expect(insertedRun.elements![0].elements).toMatchObject([
                    { name: "w:b" },
                    { name: "w:bCs" },
                    { name: "w:i" },
                    { name: "w:color", attributes: { "w:val": "00FF00" } },
                ]);
            });

            it("should put the merged run properties in the schema's order, whichever run they come from", () => {
                const originalProperties: Element = {
                    type: "element",
                    name: "w:rPr",
                    elements: [
                        { type: "element", name: "w:sz", attributes: { "w:val": "56" } },
                        { type: "element", name: "w:szCs", attributes: { "w:val": "56" } },
                    ],
                };
                const paragraph = createParagraph(createRun(originalProperties, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", font: "Trebuchet MS", underline: {} })]);

                expect(namesOf(paragraph.elements![1].elements![0].elements)).to.deep.equal(["w:rFonts", "w:sz", "w:szCs", "w:u"]);
            });

            it("should put Word 2010's run properties after the others, and properties it doesn't know after those", () => {
                const originalProperties: Element = {
                    type: "element",
                    name: "w:rPr",
                    elements: [
                        { type: "element", name: "w14:ligatures", attributes: { "w14:val": "standard" } },
                        { type: "element", name: "w16:unknown" },
                        { type: "element", name: "w14:textOutline" },
                        { type: "element", name: "w:lang", attributes: { "w:val": "en-GB" } },
                    ],
                };
                const paragraph = createParagraph(createRun(originalProperties, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", bold: true })]);

                expect(namesOf(paragraph.elements![1].elements![0].elements)).to.deep.equal([
                    "w:b",
                    "w:bCs",
                    "w:lang",
                    "w14:textOutline",
                    "w14:ligatures",
                    "w16:unknown",
                ]);
            });

            it("should keep content without a name, such as an XML comment, after the run properties", () => {
                const originalProperties: Element = {
                    type: "element",
                    name: "w:rPr",
                    elements: [
                        { type: "comment", comment: "kept" },
                        { type: "element", name: "w:i" },
                    ],
                };
                const paragraph = createParagraph(createRun(originalProperties, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", bold: true })]);

                expect(paragraph.elements![1].elements![0].elements!.map((e) => e.name ?? e.type)).to.deep.equal([
                    "w:b",
                    "w:bCs",
                    "w:i",
                    "comment",
                ]);
            });

            it("should keep w:rPrChange after the other run properties when merging them", () => {
                const originalProperties: Element = {
                    type: "element",
                    name: "w:rPr",
                    elements: [
                        { type: "element", name: "w:i" },
                        { type: "element", name: "w:rPrChange", attributes: { "w:id": "1", "w:author": "Author" } },
                    ],
                };
                const paragraph = createParagraph(createRun(originalProperties, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", bold: true })]);

                expect(namesOf(paragraph.elements![1].elements![0].elements)).to.deep.equal(["w:b", "w:bCs", "w:i", "w:rPrChange"]);
            });

            it("should keep a run's own properties when the placeholder's w:rPr is empty", () => {
                const paragraph = createParagraph(createRun({ type: "element", name: "w:rPr" }, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new TextRun({ text: "X", bold: true })]);

                expect(namesOf(paragraph.elements![1].elements)).to.deep.equal(["w:rPr", "w:t"]);
                expect(namesOf(paragraph.elements![1].elements![0].elements)).to.deep.equal(["w:b", "w:bCs"]);
            });

            it("should give the original run properties to the runs in a hyperlink, not to the hyperlink itself", () => {
                const paragraph = createParagraph(createRun(italic, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new ConcreteHyperlink([new TextRun("link")], "rId1")]);

                const hyperlink = paragraph.elements![1];
                expect(paragraph.elements!.map((e) => [e.name, namesOf(e.elements)])).to.deep.equal([
                    ["w:r", ["w:rPr", "w:t"]],
                    ["w:hyperlink", ["w:r"]],
                    ["w:r", ["w:rPr", "w:t"]],
                ]);
                expect(namesOf(hyperlink.elements![0].elements)).to.deep.equal(["w:rPr", "w:t"]);
                expect(namesOf(hyperlink.elements![0].elements![0].elements)).to.deep.equal(["w:i"]);
            });

            it("should keep the properties a run in a hyperlink sets itself, such as its color", () => {
                const paragraph = createParagraph(
                    createRun(
                        {
                            type: "element",
                            name: "w:rPr",
                            elements: [
                                { type: "element", name: "w:color", attributes: { "w:val": "FF0000" } },
                                { type: "element", name: "w:sz", attributes: { "w:val": "56" } },
                            ],
                        },
                        createText("{{ph}}"),
                    ),
                );

                replaceWith({ elements: [paragraph] }, [
                    new ConcreteHyperlink([new TextRun({ text: "link", color: "0563C1", underline: {} })], "rId1"),
                ]);

                expect(paragraph.elements![1].elements![0].elements![0].elements).toMatchObject([
                    { name: "w:color", attributes: { "w:val": "0563C1" } },
                    { name: "w:sz", attributes: { "w:val": "56" } },
                    { name: "w:u" },
                ]);
            });

            it("should leave content without runs, such as a bookmark's start and end, as it is", () => {
                const paragraph = createParagraph(createRun(italic, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [new Bookmark({ id: "anchor", children: [new TextRun("here")] })]);

                expect(paragraph.elements!.map((e) => [e.name, namesOf(e.elements)])).to.deep.equal([
                    ["w:r", ["w:rPr", "w:t"]],
                    ["w:bookmarkStart", []],
                    ["w:r", ["w:rPr", "w:t"]],
                    ["w:bookmarkEnd", []],
                    ["w:r", ["w:rPr", "w:t"]],
                ]);
            });

            it("should leave the runs in an inserted run's text box as they are", () => {
                const paragraph = createParagraph(createRun(italic, createText("{{ph}}")));

                replaceWith({ elements: [paragraph] }, [
                    new WpsShapeRun({ type: "wps", children: [new Paragraph("Inside")], transformation: { width: 100, height: 100 } }),
                ]);

                const runsIn = (element: Element): readonly Element[] =>
                    (element.elements ?? []).flatMap((e) => (e.name === "w:r" ? [e, ...runsIn(e)] : runsIn(e)));
                const shapeRun = paragraph.elements![1];
                expect(namesOf(shapeRun.elements)).to.deep.equal(["w:rPr", "w:drawing"]);
                expect(runsIn(shapeRun).map((run) => namesOf(run.elements))).to.deep.equal([["w:t"]]);
            });

            describe("with the placeholder in a link, a content control or a tracked change", () => {
                const createElement = (name: string, attributes: Element["attributes"], ...elements: readonly Element[]): Element => ({
                    type: "element",
                    name,
                    attributes,
                    elements: [...elements],
                });
                const link = new ConcreteHyperlink([new TextRun("link")], "9");
                const contentControl = (properties: readonly Element[], ...content: readonly Element[]): Element =>
                    createElement(
                        "w:sdt",
                        undefined,
                        createElement("w:sdtPr", undefined, ...properties),
                        createElement("w:sdtContent", undefined, ...content),
                    );
                const plainText = createElement("w:text", undefined);

                it("should replace the placeholder where it is, in the element holding its run", () => {
                    for (const name of ["w:hyperlink", "w:ins", "w:moveTo", "w:smartTag", "w:customXml", "w:fldSimple", "w:dir", "w:bdo"]) {
                        const holder = createElement(name, undefined, createRun(createText("A {{ph}} B")));
                        const paragraph = createParagraph(holder);

                        expect(replaceWith({ elements: [paragraph] }, [new TextRun("X")]).didFindOccurrence).to.equal(true);

                        expect(textsOf({ elements: [paragraph] }), name).to.deep.equal(["A X B"]);
                        expect(namesOf(paragraph.elements), name).to.deep.equal([name]);
                        expect(namesOf(holder.elements), name).to.deep.equal(["w:r", "w:r", "w:r"]);
                    }
                });

                it("should replace the placeholder in a content control's content", () => {
                    const control = contentControl([], createRun(createText("{{ph}}")));
                    const paragraph = createParagraph(control);

                    replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["X"]);
                    expect(namesOf(control.elements![1].elements)).to.deep.equal(["w:r", "w:r", "w:r"]);
                });

                it("should replace every occurrence, in the paragraph and in a link, but not one in the content it inserts", () => {
                    const paragraph = createParagraph(
                        createRun(createText("{{ph}} and ")),
                        createElement("w:hyperlink", undefined, createRun(createText("{{ph}}"))),
                        createElement("w:ins", undefined, createRun(createText(" and {{ph}}"))),
                    );

                    replaceWith({ elements: [paragraph] }, [new TextRun("[{{ph}}]")]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["[{{ph}}] and [{{ph}}] and [{{ph}}]"]);
                });

                it("should replace a placeholder that starts in the paragraph and ends in a tracked insertion, where it starts", () => {
                    const insertion = createElement("w:ins", { "w:id": "1" }, createRun(createText("h}} after")));
                    const paragraph = createParagraph(createRun(createText("Before {{p")), insertion);

                    replaceWith({ elements: [paragraph] }, [new TextRun("X")]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["Before X after"]);
                    expect(namesOf(paragraph.elements)).to.deep.equal(["w:r", "w:r", "w:r", "w:ins"]);
                });

                it("should take a link out of a tracked insertion, which can't hold it, giving the insertion after it an id nothing else has", () => {
                    const insertion = createElement(
                        "w:ins",
                        { "w:id": "1", "w:author": "A" },
                        createRun(createText("Dear ")),
                        createRun(createText("{{ph}}, welcome")),
                    );
                    const paragraph = createParagraph(insertion, createElement("w:bookmarkStart", { "w:id": "7", "w:name": "b" }));

                    replaceWith({ elements: [paragraph] }, [link]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["Dear link, welcome"]);
                    expect(paragraph.elements!.map((e) => [e.name, e.attributes])).to.deep.equal([
                        ["w:ins", { "w:id": "1", "w:author": "A" }],
                        ["w:hyperlink", { "w:history": "1", "r:id": "rId9" }],
                        ["w:ins", { "w:id": "8", "w:author": "A" }],
                        ["w:bookmarkStart", { "w:id": "7", "w:name": "b" }],
                    ]);
                    // The runs before the link stay together in the first part
                    expect(namesOf(paragraph.elements![0].elements)).to.deep.equal(["w:r", "w:r"]);
                });

                it("should take a link out of a link, so the patch's link takes the place of the template's there", () => {
                    const paragraph = createParagraph(
                        createElement(
                            "w:hyperlink",
                            { "w:anchor": "top", "w:tgtFrame": "details" },
                            createRun(createText("Go to {{ph}} now")),
                        ),
                    );

                    const replacement = new ConcreteHyperlink([new TextRun("link")], "9", undefined, undefined, "Link", "_blank");
                    replaceWith({ elements: [paragraph] }, [replacement]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["Go to link now"]);
                    expect(paragraph.elements!.map((e) => e.attributes)).to.deep.equal([
                        { "w:anchor": "top", "w:tgtFrame": "details" },
                        { "w:history": "1", "r:id": "rId9", "w:tooltip": "Link", "w:tgtFrame": "_blank" },
                        { "w:anchor": "top", "w:tgtFrame": "details" },
                    ]);
                });

                it("should take a link out of a tracked insertion in a link, and then out of the link", () => {
                    const paragraph = createParagraph(
                        createElement(
                            "w:hyperlink",
                            { "w:anchor": "top" },
                            createElement("w:ins", { "w:id": "1" }, createRun(createText("{{ph}}"))),
                        ),
                    );

                    replaceWith({ elements: [paragraph] }, [link]);

                    expect(paragraph.elements!.map((e) => [e.attributes, namesOf(e.elements)])).to.deep.equal([
                        [{ "w:anchor": "top" }, ["w:ins"]],
                        [{ "w:history": "1", "r:id": "rId9" }, ["w:r"]],
                        [{ "w:anchor": "top" }, ["w:ins"]],
                    ]);
                    expect(paragraph.elements!.map((e) => e.elements![0].attributes?.["w:id"])).to.deep.equal(["1", undefined, "2"]);
                });

                it("should replace a placeholder in a content control without properties, as it needs none", () => {
                    const control = createElement(
                        "w:sdt",
                        undefined,
                        createElement("w:sdtContent", undefined, createRun(createText("{{ph}}"))),
                    );
                    const paragraph = createParagraph(control);

                    replaceWith({ elements: [paragraph] }, [link]);

                    expect(textsOf({ elements: [paragraph] })).to.deep.equal(["link"]);
                    expect(namesOf(control.elements)).to.deep.equal(["w:sdtContent"]);
                    expect(namesOf(control.elements![0].elements)).to.deep.equal(["w:r", "w:hyperlink", "w:r"]);
                });

                it("should make a plain text content control a rich text one when a link is put in it, as Word won't open it otherwise", () => {
                    const control = contentControl([plainText], createRun(createText("{{ph}}")));

                    replaceWith({ elements: [createParagraph(control)] }, [link]);

                    expect(namesOf(control.elements![0].elements)).to.deep.equal([]);
                });

                it("should keep a plain text content control when only text, tabs, breaks and bookmarks are put in it", () => {
                    const control = contentControl([plainText], createRun(createText("{{ph}}")));

                    replaceWith({ elements: [createParagraph(control)] }, [
                        new TextRun({ text: "X", bold: true, break: 1 }),
                        new Bookmark({ id: "here", children: [new TextRun("\tY")] }),
                    ]);

                    expect(namesOf(control.elements![0].elements)).to.deep.equal(["w:text"]);
                });

                it("should unbind a content control bound to custom XML, so Word doesn't fill the placeholder back in from it", () => {
                    const binding = createElement("w:dataBinding", {
                        "w:xpath": "/ns0:root[1]/ns0:name[1]",
                        "w:storeItemID": "{6E5A1C1B-2B7B-4C55-9E36-7B9C5B0F2A11}",
                    });
                    const control = contentControl(
                        [createElement("w:id", { "w:val": "1" }), binding, plainText],
                        createRun(createText("{{ph}}")),
                    );

                    replaceWith({ elements: [createParagraph(control)] }, [new TextRun("X")]);

                    expect(namesOf(control.elements![0].elements)).to.deep.equal(["w:id", "w:text"]);
                });

                it("should stop a content control showing its placeholder text, giving the content the control's run properties", () => {
                    const bold: Element = { type: "element", name: "w:rPr", elements: [{ type: "element", name: "w:b" }] };
                    const control = contentControl(
                        [createElement("w:showingPlcHdr", undefined), bold, plainText],
                        createRun(italic, createText("Enter {{ph}}")),
                    );

                    replaceWith({ elements: [createParagraph(control)] }, [new TextRun("X")]);

                    const runs = control.elements![1].elements!;
                    expect(namesOf(control.elements![0].elements)).to.deep.equal(["w:rPr", "w:text"]);
                    expect(runs.map((run) => namesOf(run.elements![0].elements))).to.deep.equal([["w:i"], ["w:b"], ["w:i"]]);
                });

                it("should fill a content control around whole paragraphs as it does one in a paragraph", () => {
                    const bold: Element = { type: "element", name: "w:rPr", elements: [{ type: "element", name: "w:b" }] };
                    const paragraph = createParagraph(createRun(italic, createText("{{ph}}")));
                    const inner = contentControl(
                        [bold, createElement("w:showingPlcHdr", undefined), createElement("w:dataBinding", undefined), plainText],
                        paragraph,
                    );
                    const outer = contentControl([createElement("w:dataBinding", undefined)], inner);

                    replaceWith({ elements: [outer] }, [new TextRun("X")]);

                    expect(namesOf(outer.elements![0].elements)).to.deep.equal([]);
                    expect(namesOf(inner.elements![0].elements)).to.deep.equal(["w:rPr", "w:text"]);
                    // The placeholder's own formatting is kept, with the control's
                    expect(namesOf(paragraph.elements![1].elements![0].elements)).to.deep.equal(["w:b", "w:i"]);
                });

                describe("the formatting of what replaces the placeholder text of a control around paragraphs", () => {
                    const property = (name: string, value?: string): Element =>
                        createElement(name, value === undefined ? undefined : { "w:val": value });
                    const runOf = (text: string, ...properties: readonly Element[]): Element =>
                        createRun(...(properties.length > 0 ? [createElement("w:rPr", undefined, ...properties)] : []), createText(text));
                    const placeholderStyle = property("w:rStyle", "Platzhaltertext");
                    const showing = property("w:showingPlcHdr");
                    const bold = createElement("w:rPr", undefined, property("w:b"));
                    const patchText = (json: Element, text: string, patch: IPatch): void => {
                        replacer({ json, patch, patchText: `{{${text}}}`, context });
                    };
                    const inline = (...children: readonly ParagraphChild[]): IPatch => ({ type: PatchType.PARAGRAPH, children });
                    // The names of the run properties of the run with a text, or undefined when it has none
                    const formattingOf = (element: Element, text: string): readonly (string | undefined)[] | undefined => {
                        if (element.name === "w:r") {
                            const isRun = element.elements!.some((e) => e.name === "w:t" && e.elements?.[0]?.text === text);
                            const properties = element.elements!.find((e) => e.name === "w:rPr");
                            return isRun && properties ? namesOf(properties.elements) : undefined;
                        }
                        return element.elements?.map((e) => formattingOf(e, text)).find((names) => names !== undefined);
                    };

                    it("should be the control's for each of its placeholders, in one paragraph or several, and of one patch or several", () => {
                        const control = contentControl(
                            [bold, showing],
                            createParagraph(runOf("{{first}} {{last}}", placeholderStyle)),
                            createParagraph(runOf("{{last}}", placeholderStyle)),
                        );
                        const json = { elements: [control] };

                        patchText(json, "first", inline(new TextRun("John")));
                        patchText(json, "last", inline(new TextRun("Smith")));

                        expect(formattingOf(control, "John")).to.deep.equal(["w:b"]);
                        for (const paragraph of control.elements![1].elements!) {
                            expect(formattingOf(paragraph, "Smith")).to.deep.equal(["w:b"]);
                        }
                    });

                    it("should keep the placeholder's own formatting, without its style", () => {
                        const control = contentControl(
                            [showing],
                            createParagraph(runOf("{{a}}", placeholderStyle, property("w:b"), property("w:color", "FF0000"))),
                            createParagraph(runOf("{{b}}", placeholderStyle)),
                            createParagraph(runOf("{{c}}")),
                        );
                        const json = { elements: [control] };

                        for (const text of ["a", "b", "c"]) {
                            patchText(json, text, inline(new TextRun(text.toUpperCase())));
                        }

                        expect(formattingOf(control, "A")).to.deep.equal(["w:b", "w:color"]);
                        expect(formattingOf(control, "B")).to.equal(undefined);
                        expect(formattingOf(control, "C")).to.equal(undefined);
                    });

                    it("should keep the style of a placeholder that another patch put in it, but not that of the control's own", () => {
                        const control = contentControl([bold, showing], createParagraph(runOf("{{a}} {{b}}", placeholderStyle)));
                        const json = { elements: [control] };

                        patchText(json, "a", inline(new TextRun({ text: "1 {{b}} 2 {{b}}", style: "Emphasis" })));
                        patchText(json, "b", inline(new TextRun("B")));

                        const formatting = control.elements![1].elements![0].elements!.filter(
                            (run) => formattingOf(run, "B") !== undefined,
                        );
                        expect(formatting.map((run) => formattingOf(run, "B"))).to.deep.equal([
                            ["w:rStyle", "w:b"],
                            ["w:rStyle", "w:b"],
                            ["w:b"],
                        ]);
                    });

                    it("should be the placeholder's when the control says it isn't showing its placeholder text", () => {
                        const control = contentControl(
                            [bold, property("w:showingPlcHdr", "false")],
                            createParagraph(runOf("{{a}}", property("w:rStyle", "Emphasis"))),
                        );

                        patchText({ elements: [control] }, "a", inline(new TextRun("A")));

                        expect(formattingOf(control, "A")).to.deep.equal(["w:rStyle"]);
                    });

                    it("should not be the control's for a placeholder in what a document patch put in it", () => {
                        const control = contentControl([bold, showing], createParagraph(runOf("{{a}}", placeholderStyle)));
                        const json = { elements: [control] };

                        patchText(json, "a", {
                            type: PatchType.DOCUMENT,
                            children: [new Paragraph({ children: [new TextRun({ text: "{{b}}", italics: true })] })],
                        });
                        patchText(json, "b", inline(new TextRun("B")));

                        expect(formattingOf(control, "B")).to.deep.equal(["w:i", "w:iCs"]);
                    });
                });

                it("should make a plain text content control around a paragraph a rich text one when a link is put in it", () => {
                    const control = contentControl([plainText], createParagraph(createRun(createText("{{ph}}"))));

                    replaceWith({ elements: [control] }, [link]);

                    expect(namesOf(control.elements![0].elements)).to.deep.equal([]);
                });

                it("should fill the content control around a paragraph that a document patch replaces", () => {
                    const propertiesAfter = (...children: readonly FileChild[]): readonly (string | undefined)[] => {
                        const control = contentControl(
                            [createElement("w:showingPlcHdr", undefined), createElement("w:dataBinding", undefined), plainText],
                            createParagraph(createRun(createText("{{ph}}"))),
                        );
                        replacer({
                            json: { elements: [control] },
                            patch: { type: PatchType.DOCUMENT, children },
                            patchText: "{{ph}}",
                            context,
                        });
                        return namesOf(control.elements![0].elements);
                    };

                    // One paragraph of text keeps it a plain text control, and anything else makes it a rich text one
                    expect(propertiesAfter(new Paragraph({ text: "X", alignment: "center" }))).to.deep.equal(["w:text"]);
                    expect(propertiesAfter(new Paragraph("X"), new Paragraph("Y"))).to.deep.equal([]);
                    expect(propertiesAfter(new Paragraph({ children: [link] }))).to.deep.equal([]);
                });

                it("should unbind a rich text content control, whose binding is Word 2013's", () => {
                    const control = contentControl([createElement("w15:dataBinding", undefined)], createRun(createText("{{ph}}")));

                    replaceWith({ elements: [createParagraph(control)] }, [new TextRun("X")]);

                    expect(namesOf(control.elements![0].elements)).to.deep.equal([]);
                });
            });
        });
    });
});
