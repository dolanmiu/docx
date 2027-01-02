import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { BorderStyle } from "@file/border";
import { HorizontalPositionAlign, VerticalPositionAlign } from "@file/shared";

import wmlSchema from "../../../ooxml-schemas/ISO-IEC29500-4_2016/wml.xsd?raw";
import { SectionProperties } from "../document/body/section-properties/section-properties";
import { DocumentWrapper } from "../document-wrapper";
import type { File } from "../file";
import { FontWrapper } from "../fonts/font-wrapper";
import { AlignmentType, HeadingLevel, TabStopType } from "./formatting";
import { FrameAnchorType } from "./frame";
import { ParagraphProperties } from "./properties";

describe("ParagraphProperties", () => {
    describe("#constructor()", () => {
        it("creates an initially empty property object", () => {
            const properties = new ParagraphProperties();

            expect(() => new Formatter().format(properties)).to.throw("XMLComponent did not format correctly");
        });

        it("should create with numbering", () => {
            const properties = new ParagraphProperties({
                numbering: {
                    reference: "test-reference",
                    level: 0,
                    instance: 0,
                },
            });
            const tree = new Formatter().format(properties, {
                file: {
                    Numbering: {
                        createConcreteNumberingInstance: (_: string, __: number) => undefined,
                    },
                } as File,
                viewWrapper: new DocumentWrapper({ background: {} }),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:pStyle": {
                            _attr: {
                                "w:val": "ListParagraph",
                            },
                        },
                    },
                    {
                        "w:numPr": [
                            {
                                "w:ilvl": {
                                    _attr: {
                                        "w:val": 0,
                                    },
                                },
                            },
                            {
                                "w:numId": {
                                    _attr: {
                                        "w:val": "{test-reference-0}",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should create with numbering disabled", () => {
            const properties = new ParagraphProperties({
                numbering: false,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:numPr": [
                            {
                                "w:ilvl": {
                                    _attr: {
                                        "w:val": 0,
                                    },
                                },
                            },
                            {
                                "w:numId": {
                                    _attr: {
                                        "w:val": 0,
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should create with widowControl", () => {
            const properties = new ParagraphProperties({
                widowControl: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:widowControl": {},
                    },
                ],
            });
        });

        it("should create with the bidirectional property", () => {
            const properties = new ParagraphProperties({
                bidirectional: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:bidi": {},
                    },
                ],
            });
        });

        it("should create with the contextualSpacing property", () => {
            const properties = new ParagraphProperties({
                contextualSpacing: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:contextualSpacing": {},
                    },
                ],
            });
        });

        it("should create with the suppressLineNumbers property", () => {
            const properties = new ParagraphProperties({
                suppressLineNumbers: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:suppressLineNumbers": {},
                    },
                ],
            });
        });

        it("should create with the autoSpaceEastAsianText property", () => {
            const properties = new ParagraphProperties({
                autoSpaceEastAsianText: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:autoSpaceDN": {},
                    },
                ],
            });
        });

        it("should create with the autoSpaceLatinAndEastAsianText property", () => {
            const properties = new ParagraphProperties({
                autoSpaceLatinAndEastAsianText: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:autoSpaceDE": {},
                    },
                ],
            });
        });

        it("should turn off the space between East Asian text and the Latin letters and numbers beside it", () => {
            const properties = new ParagraphProperties({
                autoSpaceLatinAndEastAsianText: false,
                autoSpaceEastAsianText: false,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [{ "w:autoSpaceDE": { _attr: { "w:val": false } } }, { "w:autoSpaceDN": { _attr: { "w:val": false } } }],
            });
        });

        it("should write each element it has an option for in the order CT_PPrBase and CT_PPr give them", () => {
            const elementsOf = (type: string): readonly string[] =>
                [
                    ...new RegExp(`<xsd:complexType name="${type}">([\\s\\S]*?)</xsd:complexType>`)
                        .exec(wmlSchema)![1]
                        .matchAll(/<xsd:element name="(\w+)"/g),
                ].map(([, name]) => `w:${name}`);
            // CT_PPr is CT_PPrBase's elements, then rPr, sectPr and pPrChange
            const order = [...elementsOf("CT_PPrBase"), ...elementsOf("CT_PPr")];

            const properties = new ParagraphProperties({
                style: "MyStyle",
                keepNext: true,
                keepLines: true,
                pageBreakBefore: true,
                frame: {
                    type: "alignment",
                    width: 4000,
                    height: 1000,
                    anchor: { horizontal: FrameAnchorType.MARGIN, vertical: FrameAnchorType.MARGIN },
                    alignment: { x: HorizontalPositionAlign.CENTER, y: VerticalPositionAlign.TOP },
                },
                widowControl: true,
                numbering: false,
                suppressLineNumbers: true,
                border: { top: { style: BorderStyle.SINGLE, size: 6, color: "000000" } },
                shading: { fill: "EEEEEE" },
                tabStops: [{ type: TabStopType.LEFT, position: 100 }],
                wordWrap: true,
                overflowPunctuation: true,
                autoSpaceLatinAndEastAsianText: false,
                autoSpaceEastAsianText: false,
                bidirectional: true,
                spacing: { before: 100 },
                indent: { left: 100 },
                contextualSpacing: true,
                alignment: AlignmentType.CENTER,
                outlineLevel: 0,
                run: { bold: true },
                revision: { id: 1, author: "Firstname Lastname", date: "123", alignment: AlignmentType.LEFT },
            });
            const tree = new Formatter().format(properties) as { readonly "w:pPr": readonly object[] };
            const names = tree["w:pPr"].map((child) => Object.keys(child)[0]);

            expect(names).to.have.length(23);
            expect(names).to.deep.equal(order.filter((name) => names.includes(name)));
        });

        it("should create with the wordWrap property", () => {
            const properties = new ParagraphProperties({
                wordWrap: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:wordWrap": {
                            _attr: {
                                "w:val": 0,
                            },
                        },
                    },
                ],
            });
        });

        it("should write wordWrap false as w:wordWrap on, which keeps words whole where the paragraph's style lets them break", () => {
            const properties = new ParagraphProperties({
                wordWrap: false,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [{ "w:wordWrap": {} }],
            });
        });

        it("should write pageBreakBefore and overflowPunctuation set to false, which turn off what the paragraph's style turns on", () => {
            const properties = new ParagraphProperties({
                pageBreakBefore: false,
                overflowPunctuation: false,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [{ "w:pageBreakBefore": { _attr: { "w:val": false } } }, { "w:overflowPunct": { _attr: { "w:val": false } } }],
            });
        });

        it("should create with the overflowPunct property", () => {
            const properties = new ParagraphProperties({
                overflowPunctuation: true,
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:overflowPunct": {},
                    },
                ],
            });
        });

        it("should create with the run property", () => {
            const properties = new ParagraphProperties({
                run: {
                    size: "10pt",
                },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            {
                                "w:sz": {
                                    _attr: {
                                        "w:val": "10pt",
                                    },
                                },
                            },
                            {
                                "w:szCs": {
                                    _attr: {
                                        "w:val": "10pt",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should create with the run property insertion", () => {
            const properties = new ParagraphProperties({
                run: {
                    insertion: { id: 1, author: "Firstname Lastname", date: "123" },
                },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            {
                                "w:ins": {
                                    _attr: {
                                        "w:author": "Firstname Lastname",
                                        "w:date": "123",
                                        "w:id": 1,
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should create with the run property deletion", () => {
            const properties = new ParagraphProperties({
                run: {
                    deletion: { id: 1, author: "Firstname Lastname", date: "123" },
                },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            {
                                "w:del": {
                                    _attr: {
                                        "w:author": "Firstname Lastname",
                                        "w:date": "123",
                                        "w:id": 1,
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should write the run property insertion and deletion before the paragraph mark's formatting and its revision", () => {
            const properties = new ParagraphProperties({
                run: {
                    bold: true,
                    insertion: { id: 1, author: "Firstname Lastname", date: "123" },
                    deletion: { id: 2, author: "Firstname Lastname", date: "123" },
                    revision: { id: 3, author: "Firstname Lastname", date: "123", bold: false },
                },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            { "w:ins": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } } },
                            { "w:del": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } } },
                            { "w:b": {} },
                            { "w:bCs": {} },
                            {
                                "w:rPrChange": [
                                    { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 3 } },
                                    { "w:rPr": [{ "w:b": { _attr: { "w:val": false } } }, { "w:bCs": { _attr: { "w:val": false } } }] },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it.each(["moveFrom", "moveTo"] as const)("should create with the run property %s", (name) => {
            const properties = new ParagraphProperties({
                run: { [name]: { id: 1, author: "Firstname Lastname", date: "123" } },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [{ "w:rPr": [{ [`w:${name}`]: { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } } }] }],
            });
        });

        it("should write the run property insertion, deletion, moveFrom and moveTo in the schema's order, before the formatting", () => {
            const properties = new ParagraphProperties({
                run: {
                    bold: true,
                    moveTo: { id: 4, author: "Firstname Lastname", date: "123" },
                    moveFrom: { id: 3, author: "Firstname Lastname", date: "123" },
                    deletion: { id: 2, author: "Firstname Lastname", date: "123" },
                    insertion: { id: 1, author: "Firstname Lastname", date: "123" },
                },
            });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            { "w:ins": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } } },
                            { "w:del": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } } },
                            { "w:moveFrom": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 3 } } },
                            { "w:moveTo": { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 4 } } },
                            { "w:b": {} },
                            { "w:bCs": {} },
                        ],
                    },
                ],
            });
        });

        it("should not add the ListParagraph style to numbered paragraphs when implicitListParagraphStyle is false", () => {
            const properties = new ParagraphProperties(
                {
                    numbering: {
                        reference: "test-reference",
                        level: 0,
                    },
                },
                { implicitListParagraphStyle: false },
            );
            const tree = new Formatter().format(properties, {
                file: {
                    Numbering: {
                        createConcreteNumberingInstance: (_: string, __: number) => undefined,
                    },
                } as File,
                viewWrapper: new DocumentWrapper({ background: {} }),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:numPr": [{ "w:ilvl": { _attr: { "w:val": 0 } } }, { "w:numId": { _attr: { "w:val": "{test-reference-0}" } } }],
                    },
                ],
            });
        });

        it("should write only the numbering for a paragraph with a bullet too, as Word applied the last of the two", () => {
            const properties = new ParagraphProperties({
                bullet: { level: 0 },
                numbering: { reference: "test-reference", level: 1 },
            });
            const tree = new Formatter().format(properties, {
                file: {
                    Numbering: {
                        createConcreteNumberingInstance: (_: string, __: number) => undefined,
                    },
                } as File,
                viewWrapper: new DocumentWrapper({ background: {} }),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    { "w:pStyle": { _attr: { "w:val": "ListParagraph" } } },
                    {
                        "w:numPr": [{ "w:ilvl": { _attr: { "w:val": 1 } } }, { "w:numId": { _attr: { "w:val": "{test-reference-0}" } } }],
                    },
                ],
            });
        });

        it("should write only the removed numbering for a paragraph with a bullet and numbering: false", () => {
            const properties = new ParagraphProperties({ bullet: { level: 1 }, numbering: false });
            const tree = new Formatter().format(properties);

            expect(tree["w:pPr"].filter((property: object) => "w:numPr" in property)).to.deep.equal([
                { "w:numPr": [{ "w:ilvl": { _attr: { "w:val": 0 } } }, { "w:numId": { _attr: { "w:val": 0 } } }] },
            ]);
        });

        it("should write one numbering in the properties a revision keeps, with both a bullet and numbering", () => {
            const properties = new ParagraphProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    bullet: { level: 0 },
                    numbering: { reference: "test-reference", level: 0 },
                },
            });
            const tree = new Formatter().format(properties, {
                file: {
                    Numbering: {
                        createConcreteNumberingInstance: (_: string, __: number) => undefined,
                    },
                } as File,
                viewWrapper: new DocumentWrapper({ background: {} }),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:pPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } },
                            {
                                "w:pPr": [
                                    { "w:pStyle": { _attr: { "w:val": "ListParagraph" } } },
                                    {
                                        "w:numPr": [
                                            { "w:ilvl": { _attr: { "w:val": 0 } } },
                                            { "w:numId": { _attr: { "w:val": "{test-reference-0}" } } },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should not add the ListParagraph style to bullet paragraphs when implicitListParagraphStyle is false", () => {
            const properties = new ParagraphProperties({ bullet: { level: 0 } }, { implicitListParagraphStyle: false });
            const tree = new Formatter().format(properties);

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:numPr": [
                            { "w:ilvl": { _attr: { "w:val": 0 } } },
                            { "w:numId": { _attr: { "w:val": "{default-bullet-numbering-0}" } } },
                        ],
                    },
                ],
            });
        });

        it("should keep an explicitly requested style when implicitListParagraphStyle is false", () => {
            const properties = new ParagraphProperties(
                {
                    style: "MyStyle",
                    numbering: {
                        reference: "test-reference",
                        level: 0,
                    },
                },
                { implicitListParagraphStyle: false },
            );
            const tree = new Formatter().format(properties, {
                file: {
                    Numbering: {
                        createConcreteNumberingInstance: (_: string, __: number) => undefined,
                    },
                } as File,
                viewWrapper: new DocumentWrapper({ background: {} }),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    { "w:pStyle": { _attr: { "w:val": "MyStyle" } } },
                    {
                        "w:numPr": [{ "w:ilvl": { _attr: { "w:val": 0 } } }, { "w:numId": { _attr: { "w:val": "{test-reference-0}" } } }],
                    },
                ],
            });
        });

        it("should skip numbering instance creation when viewWrapper is FontWrapper", () => {
            const properties = new ParagraphProperties({
                numbering: {
                    reference: "test-reference",
                    level: 0,
                    instance: 0,
                },
            });
            const tree = new Formatter().format(properties, {
                file: {} as File,
                viewWrapper: new FontWrapper([]),
                stack: [],
            });

            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:pStyle": {
                            _attr: {
                                "w:val": "ListParagraph",
                            },
                        },
                    },
                    {
                        "w:numPr": [
                            {
                                "w:ilvl": {
                                    _attr: {
                                        "w:val": 0,
                                    },
                                },
                            },
                            {
                                "w:numId": {
                                    _attr: {
                                        "w:val": "{test-reference-0}",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should create with revision", () => {
            const properties = new ParagraphProperties({
                alignment: AlignmentType.CENTER,
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    alignment: AlignmentType.LEFT,
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:jc": {
                            _attr: {
                                "w:val": "center",
                            },
                        },
                    },
                    {
                        "w:pPrChange": [
                            {
                                _attr: {
                                    "w:author": "Firstname Lastname",
                                    "w:date": "123",
                                    "w:id": 1,
                                },
                            },
                            {
                                "w:pPr": [
                                    {
                                        "w:jc": {
                                            _attr: {
                                                "w:val": "left",
                                            },
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave run out of the properties a revision keeps, as CT_PPrBase has no rPr", () => {
            const properties = new ParagraphProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    alignment: AlignmentType.LEFT,
                    run: { bold: true },
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:pPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } },
                            { "w:pPr": [{ "w:jc": { _attr: { "w:val": "left" } } }] },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the earlier properties, as CT_PPrBase has no pPrChange", () => {
            const previous = { alignment: AlignmentType.LEFT, revision: { id: 1, author: "John Doe", date: "122" } };
            const properties = new ParagraphProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:pPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:pPr": [{ "w:jc": { _attr: { "w:val": "left" } } }] },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the paragraph mark's earlier formatting, as CT_ParaRPrOriginal has no rPrChange", () => {
            const previous = { italics: true, revision: { id: 1, author: "John Doe", date: "122" } };
            const properties = new ParagraphProperties({
                run: { revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" } },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:pPr": [
                    {
                        "w:rPr": [
                            {
                                "w:rPrChange": [
                                    { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                                    { "w:rPr": [{ "w:i": {} }, { "w:iCs": {} }] },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write one style in the properties a revision keeps, with both a heading and a style", () => {
            const properties = new ParagraphProperties({
                heading: HeadingLevel.HEADING_2,
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    heading: HeadingLevel.HEADING_1,
                    style: "myFancyStyle",
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:pPr": [
                    { "w:pStyle": { _attr: { "w:val": "Heading2" } } },
                    {
                        "w:pPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 1 } },
                            { "w:pPr": [{ "w:pStyle": { _attr: { "w:val": "myFancyStyle" } } }] },
                        ],
                    },
                ],
            });
        });
    });

    describe("#removeSectionProperties()", () => {
        it("should remove the section properties it was given and keep the others", () => {
            const properties = new ParagraphProperties({ alignment: AlignmentType.CENTER });
            const section = new SectionProperties();
            properties.addSectionProperties(section);

            properties.removeSectionProperties(section);

            expect(new Formatter().format(properties)).to.deep.equal({
                "w:pPr": [{ "w:jc": { _attr: { "w:val": "center" } } }],
            });
        });

        it("should leave the properties as they are when they don't have the section properties", () => {
            const properties = new ParagraphProperties({ alignment: AlignmentType.CENTER });
            properties.addSectionProperties(new SectionProperties());
            const before = new Formatter().format(properties);

            properties.removeSectionProperties(new SectionProperties());

            expect(new Formatter().format(properties)).to.deep.equal(before);
        });
    });

    it.each(["auto", "top", "center", "baseline", "bottom"] as const)(
        "should write verticalAlign %s between the alignment and the outline level, as the schema orders them",
        (verticalAlign) => {
            const options = { outlineLevel: 0, verticalAlign, alignment: AlignmentType.CENTER } as const;
            expect(new Formatter().format(new ParagraphProperties(options))).to.deep.equal({
                "w:pPr": [
                    { "w:jc": { _attr: { "w:val": "center" } } },
                    { "w:textAlignment": { _attr: { "w:val": verticalAlign } } },
                    { "w:outlineLvl": { _attr: { "w:val": 0 } } },
                ],
            });
        },
    );
});
