/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { BorderStyle } from "@file/border";
import { Column, PageOrientation, SectionType } from "@file/document/body/section-properties";
import { AlignmentType, Paragraph, TextRun } from "@file/paragraph";
import { NumberFormat } from "@file/shared/number-format";
import { Table, TableCell, TableRow, WidthType } from "@file/table";
import { MoveFromRangeEnd, MoveToRangeEnd } from "@file/track-revision";
import { type XmlElement as Element, stringifyElement } from "@util/xml";

import { textOf, unzip, zip } from "../tests/zip";
import { type PatchDocumentOptions, PatchType, type SectionsPatch, patchDocument } from "./from-docx";
import { toJson } from "./util";

// A Letter page with narrow sides, a header, a different first page and pages numbered from 1, as a template's might be
const TEMPLATE_SECTION =
    '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="12240" w:h="15840"/>' +
    '<w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>' +
    '<w:pgNumType w:start="1"/><w:titlePg/><w:docGrid w:linePitch="360"/></w:sectPr>';

// The template's section, for the pieces of it after the first: its pages aren't numbered from 1 again, and only its
// first piece has a first page of its own
const LATER_TEMPLATE_SECTION =
    '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="12240" w:h="15840"/>' +
    '<w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>' +
    '<w:docGrid w:linePitch="360"/></w:sectPr>';

// The template's section with its pages turned, after its first piece
const LATER_LANDSCAPE_SECTION =
    '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>' +
    '<w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>' +
    '<w:docGrid w:linePitch="360"/></w:sectPr>';

const paragraph = (text: string, properties = ""): string => `<w:p>${properties}<w:r><w:t>${text}</w:t></w:r></w:p>`;

// Patches a template with this body, and a header if there is one, and returns the patched body
const patchBody = async (
    body: string,
    patches: PatchDocumentOptions["patches"],
    { header }: { readonly header?: string } = {},
): Promise<Element> => {
    const template = zip({
        "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`,
        "word/document.xml": `<w:document><w:body>${body}</w:body></w:document>`,
        ...(header ? { "word/header1.xml": `<w:hdr>${header}</w:hdr>` } : {}),
    });
    const patched = unzip(await patchDocument({ outputType: "uint8array", data: template, patches }));
    return toJson(textOf(patched, "word/document.xml")!).elements![0].elements![0];
};

const textIn = (element: Element): string =>
    element.name === "w:t" ? String(element.elements?.[0]?.text ?? "") : (element.elements ?? []).map(textIn).join("");

const sectionPropertiesOf = (element: Element): Element | undefined =>
    element.name === "w:sectPr" ? element : element.elements?.find((e) => e.name === "w:pPr")?.elements?.find((e) => e.name === "w:sectPr");

/**
 * The body's sections, as the text of their paragraphs and tables, and their properties. Empty paragraphs are left out.
 */
const sectionsOf = (body: Element): readonly { readonly texts: readonly string[]; readonly properties: string }[] => {
    const elements = body.elements ?? [];
    const ends = elements.flatMap((element, index) => (sectionPropertiesOf(element) ? [index] : []));
    return ends.map((end, i) => ({
        texts: elements
            .slice(i === 0 ? 0 : ends[i - 1] + 1, end + 1)
            .map(textIn)
            .filter((text) => text !== ""),
        properties: stringifyElement({ elements: [sectionPropertiesOf(elements[end])!] }),
    }));
};

const LANDSCAPE = { page: { size: { orientation: PageOrientation.LANDSCAPE } } };

describe("sections", () => {
    describe("PatchType.DOCUMENT", () => {
        it("should keep the section break of the placeholder's paragraph, in the last paragraph of the patch", async () => {
            const body = await patchBody(
                `${paragraph("Intro")}${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}${paragraph("Appendix")}<w:sectPr/>`,
                { body: { type: PatchType.DOCUMENT, children: [new Paragraph("First"), new Paragraph("Second")] } },
            );

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Intro", "First", "Second"], properties: TEMPLATE_SECTION },
                { texts: ["Appendix"], properties: "<w:sectPr/>" },
            ]);
            expect(body.elements!.map((e) => e.name)).to.deep.equal(["w:p", "w:p", "w:p", "w:p", "w:sectPr"]);
        });

        it("should keep the section break in the patch's last paragraph when the end of a move to there is after it", async () => {
            const body = await patchBody(
                paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`) + paragraph("After") + TEMPLATE_SECTION,
                {
                    body: { type: PatchType.DOCUMENT, children: [new Paragraph("Moved"), new MoveToRangeEnd(1)] },
                },
            );

            expect(body.elements!.map(({ name }) => name)).to.deep.equal(["w:p", "w:moveToRangeEnd", "w:p", "w:sectPr"]);
            expect(sectionsOf(body)[0]).to.deep.equal({ texts: ["Moved"], properties: TEMPLATE_SECTION });
        });

        it("should keep the section break in a paragraph of its own when the patch's last paragraph was moved away", async () => {
            const body = await patchBody(
                paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`) + paragraph("After") + TEMPLATE_SECTION,
                {
                    body: { type: PatchType.DOCUMENT, children: [new Paragraph("Moved"), new MoveFromRangeEnd(1)] },
                },
            );

            expect(body.elements!.map(({ name }) => name)).to.deep.equal(["w:p", "w:moveFromRangeEnd", "w:p", "w:p", "w:sectPr"]);
            expect(sectionPropertiesOf(body.elements![0])).to.equal(undefined);
            expect(sectionsOf(body)[0]).to.deep.equal({ texts: ["Moved"], properties: TEMPLATE_SECTION });
        });

        it("should keep the section break in a paragraph of its own when the patch's last paragraph is tracked as deleted", async () => {
            const deletion = { id: 1, author: "Author", date: "2024-05-01T00:00:00Z" };
            const body = await patchBody(`${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}<w:sectPr/>`, {
                body: { type: PatchType.DOCUMENT, children: [new Paragraph({ text: "Deleted", run: { deletion } })] },
            });

            expect(body.elements!.map(({ name }) => name)).to.deep.equal(["w:p", "w:p", "w:sectPr"]);
            expect(sectionPropertiesOf(body.elements![0])).to.equal(undefined);
            expect(sectionsOf(body)[0]).to.deep.equal({ texts: ["Deleted"], properties: TEMPLATE_SECTION });
        });

        it("should keep the section break in a paragraph of its own when the patch ends with a table, or is empty", async () => {
            const table = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Cell")] })] })] });
            const withTable = await patchBody(`${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}<w:sectPr/>`, {
                body: { type: PatchType.DOCUMENT, children: [table] },
            });
            const empty = await patchBody(`${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}<w:sectPr/>`, {
                body: { type: PatchType.DOCUMENT, children: [] },
            });

            expect(withTable.elements!.map((e) => e.name)).to.deep.equal(["w:tbl", "w:p", "w:sectPr"]);
            expect(sectionsOf(withTable)).to.deep.equal([
                { texts: ["Cell"], properties: TEMPLATE_SECTION },
                { texts: [], properties: "<w:sectPr/>" },
            ]);
            expect(sectionsOf(empty)).to.deep.equal([
                { texts: [], properties: TEMPLATE_SECTION },
                { texts: [], properties: "<w:sectPr/>" },
            ]);
        });
    });

    describe("PatchType.SECTIONS", () => {
        it("should put a section between two pieces of the template's section, ending the first with a copy of its properties", async () => {
            const table = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Wide")] })] })] });
            const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}${paragraph("After")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [table] }] },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before"], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: ["After"], properties: LATER_TEMPLATE_SECTION },
            ]);
            // The template's paragraph ends its section, and the table is followed by a paragraph to end its own
            expect(body.elements!.map((e) => e.name)).to.deep.equal(["w:p", "w:tbl", "w:p", "w:p", "w:sectPr"]);
        });

        it("keeps the template's other-pages tray when a patch changes the first-page tray", async () => {
            const template = '<w:sectPr><w:pgMar w:top="1440"/><w:paperSrc w:first="1" w:other="2"/><w:pgBorders/></w:sectPr>';
            const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}${paragraph("After")}${template}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        {
                            properties: { page: { paperSource: { first: 4 } } },
                            children: [new Paragraph("Letter")],
                        },
                    ],
                },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before"], properties: template },
                {
                    texts: ["Letter"],
                    properties: '<w:sectPr><w:pgMar w:top="1440"/><w:paperSrc w:first="4" w:other="2"/><w:pgBorders/></w:sectPr>',
                },
                { texts: ["After"], properties: template },
            ]);
        });

        it("should put the content of a section without properties in the template's section, next to the template's content", async () => {
            const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}${paragraph("After")}${TEMPLATE_SECTION}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        { children: [new Paragraph("Intro")] },
                        { properties: LANDSCAPE, children: [new Paragraph("Wide")] },
                        { children: [new Paragraph("Outro")] },
                    ],
                },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before", "Intro"], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: ["Outro", "After"], properties: LATER_TEMPLATE_SECTION },
            ]);
            // Each section ends in its last paragraph, as Word ends them
            expect(body.elements).to.have.length(6);
        });

        it("should start the template's section with the patch's first section when nothing comes before it", async () => {
            const body = await patchBody(`${paragraph("{{body}}")}${paragraph("After")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });

            // The first section keeps the template's first page and page numbers, rather than an empty section having them
            expect(sectionsOf(body)).to.deep.equal([
                {
                    texts: ["Wide"],
                    properties: TEMPLATE_SECTION.replace(
                        '<w:pgSz w:w="12240" w:h="15840"/>',
                        '<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>',
                    ),
                },
                { texts: ["After"], properties: LATER_TEMPLATE_SECTION },
            ]);
        });

        it("should start the template's section with the patch's first section after a section break of the template", async () => {
            const body = await patchBody(
                `${paragraph("Cover", "<w:pPr><w:sectPr/></w:pPr>")}${paragraph("{{body}}")}${paragraph("After")}${TEMPLATE_SECTION}`,
                { body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] } },
            );

            expect(sectionsOf(body).map(({ texts }) => texts)).to.deep.equal([["Cover"], ["Wide"], ["After"]]);
            expect(body.elements).to.have.length(4);
        });

        it("should end the template's section in a paragraph of its own when a table comes before the placeholder", async () => {
            const body = await patchBody(`<w:tbl/>${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });

            expect(body.elements!.map((e) => e.name)).to.deep.equal(["w:tbl", "w:p", "w:p", "w:sectPr"]);
            expect(sectionsOf(body)).to.deep.equal([
                { texts: [], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: [], properties: LATER_TEMPLATE_SECTION },
            ]);
        });

        it("should end the template's section in its last paragraph when the end of a move to there is after it", async () => {
            const body = await patchBody(`${paragraph("Before")}<w:moveToRangeEnd w:id="1"/>${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });

            expect(body.elements!.map(({ name }) => name)).to.deep.equal(["w:p", "w:moveToRangeEnd", "w:p", "w:sectPr"]);
            expect(sectionsOf(body)[0]).to.deep.equal({ texts: ["Before"], properties: TEMPLATE_SECTION });
        });

        it("should end the template's section in a paragraph of its own when its last paragraph is tracked as removed", async () => {
            for (const removal of ["w:del", "w:moveFrom"]) {
                const removed = paragraph("Removed", `<w:pPr><w:rPr><${removal} w:id="1"/></w:rPr></w:pPr>`);
                const body = await patchBody(paragraph("Before") + removed + paragraph("{{body}}") + TEMPLATE_SECTION, {
                    body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
                });

                expect(body.elements!.map(({ name }) => name)).to.deep.equal(["w:p", "w:p", "w:p", "w:p", "w:sectPr"]);
                expect(sectionPropertiesOf(body.elements![1])).to.equal(undefined);
                expect(sectionsOf(body)[0]).to.deep.equal({ texts: ["Before", "Removed"], properties: TEMPLATE_SECTION });
            }
        });

        it("should end the last section with the template's section when the placeholder's paragraph ended it", async () => {
            const body = await patchBody(
                `${paragraph("Before")}${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}${paragraph("Appendix")}<w:sectPr/>`,
                {
                    body: {
                        type: PatchType.SECTIONS,
                        sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }, { children: [new Paragraph("Outro")] }],
                    },
                },
            );

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before"], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: ["Outro"], properties: LATER_TEMPLATE_SECTION },
                { texts: ["Appendix"], properties: "<w:sectPr/>" },
            ]);
        });

        it("should keep the section break of the placeholder's paragraph when there are no sections", async () => {
            const body = await patchBody(`${paragraph("{{body}}", `<w:pPr>${TEMPLATE_SECTION}</w:pPr>`)}<w:sectPr/>`, {
                body: { type: PatchType.SECTIONS, sections: [] },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: [], properties: TEMPLATE_SECTION },
                { texts: [], properties: "<w:sectPr/>" },
            ]);
        });

        it("should remove the placeholder, and leave the template's section as it is, for no sections", async () => {
            const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [] },
            });

            expect(sectionsOf(body)).to.deep.equal([{ texts: ["Before"], properties: TEMPLATE_SECTION }]);
            expect(body.elements).to.have.length(2);
        });

        it("should take what a section's properties leave out from the template's section", async () => {
            const body = await patchBody(`${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        {
                            properties: {
                                type: SectionType.CONTINUOUS,
                                page: { margin: { left: 720, right: "0.5in" }, pageNumbers: { start: 5 } },
                                column: { count: 2, space: 708 },
                                titlePage: false,
                                grid: { charSpace: 100 },
                            },
                            children: [new Paragraph("Columns")],
                        },
                    ],
                },
            });

            expect(sectionsOf(body)[0].properties).to.equal(
                '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:type w:val="continuous"/><w:pgSz w:w="12240" w:h="15840"/>' +
                    '<w:pgMar w:top="1440" w:right="0.5in" w:bottom="1440" w:left="720" w:header="720" w:footer="720" w:gutter="0"/>' +
                    '<w:pgNumType w:start="5"/><w:cols w:space="708" w:num="2"/><w:titlePg w:val="false"/>' +
                    '<w:docGrid w:linePitch="360" w:charSpace="100"/></w:sectPr>',
            );
        });

        describe("document grid character spacing", () => {
            const gridSection = (charSpace: string, linePitch = 360): string =>
                `<w:sectPr><w:docGrid w:type="linesAndChars" w:linePitch="${linePitch}" w:charSpace="${charSpace}"/></w:sectPr>`;
            const template = gridSection("4096");

            it("should override the template with zero and keep the grid type and line pitch", async () => {
                const body = await patchBody(`${paragraph("{{body}}")}${template}`, {
                    body: {
                        type: PatchType.SECTIONS,
                        sections: [{ properties: { grid: { charSpace: 0 } }, children: [new Paragraph("Patched")] }],
                    },
                });

                expect(sectionsOf(body)).to.deep.equal([
                    { texts: ["Patched"], properties: gridSection("0") },
                    { texts: [], properties: template },
                ]);
            });

            it("should update line pitch and preserve malformed template charSpace", async () => {
                const malformed = gridSection("invalid");
                const body = await patchBody(`${paragraph("{{body}}")}${malformed}`, {
                    body: {
                        type: PatchType.SECTIONS,
                        sections: [{ properties: { grid: { linePitch: 480 } }, children: [new Paragraph("Patched")] }],
                    },
                });

                expect(sectionsOf(body)).to.deep.equal([
                    { texts: ["Patched"], properties: gridSection("invalid", 480) },
                    { texts: [], properties: malformed },
                ]);
            });

            it.each([
                { placement: "separate template paragraphs", chained: false, secondCharSpace: "4096" },
                { placement: "a placeholder inserted by the first patch", chained: true, secondCharSpace: "0" },
            ])("should inherit charSpace for the second patch at $placement", async ({ chained, secondCharSpace }) => {
                const body = await patchBody(
                    `${paragraph("{{first}}")}${chained ? "" : paragraph("{{second}}")}${paragraph("After")}${template}`,
                    {
                        first: {
                            type: PatchType.SECTIONS,
                            sections: [
                                {
                                    properties: { grid: { charSpace: 0 } },
                                    children: chained ? [new Paragraph("First"), new Paragraph("{{second}}")] : [new Paragraph("First")],
                                },
                            ],
                        },
                        second: {
                            type: PatchType.SECTIONS,
                            sections: [{ properties: { grid: { linePitch: 480 } }, children: [new Paragraph("Second")] }],
                        },
                    },
                );

                expect(sectionsOf(body)).to.deep.equal([
                    { texts: ["First"], properties: gridSection("0") },
                    { texts: ["Second"], properties: gridSection(secondCharSpace, 480) },
                    { texts: ["After"], properties: template },
                ]);
            });
        });

        it("should keep what a section's properties leave out of each element of the template's that they change", async () => {
            const template =
                '<w:sectPr><w:footnotePr><w:pos w:val="beneathText"/><w:numStart w:val="3"/></w:footnotePr>' +
                '<w:pgBorders w:offsetFrom="page"><w:top w:val="single" w:sz="4" w:space="24" w:color="auto"/>' +
                '<w:bottom w:val="single" w:sz="4" w:space="24" w:color="auto"/></w:pgBorders>' +
                '<w:lnNumType w:countBy="5" w:restart="newSection"/>' +
                '<w:cols w:num="2" w:space="720" w:equalWidth="0"><w:col w:w="3000" w:space="720"/><w:col w:w="5000"/></w:cols>' +
                '<w:titlePg w:val="0"/><w:bidi w:val="0"/></w:sectPr>';
            const body = await patchBody(`${paragraph("{{body}}")}${template}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        {
                            properties: {
                                footnoteProperties: { numberFormat: { type: NumberFormat.LOWER_ROMAN } },
                                page: {
                                    borders: {
                                        pageBorderTop: { style: BorderStyle.DOUBLE, size: 6, color: "FF0000" },
                                        pageBorderLeft: { style: BorderStyle.DOUBLE, size: 6, color: "FF0000" },
                                    },
                                },
                                lineNumbers: { countBy: 1 },
                                column: { space: 1000 },
                                titlePage: true,
                                bidirectional: true,
                            },
                            children: [new Paragraph("Changed")],
                        },
                    ],
                },
            });

            // Each element keeps the template's attributes and elements that the options don't write, in CT_SectPr's order, and
            // titlePage and bidirectional turn the template's on, rather than keeping their w:val
            expect(sectionsOf(body)[0].properties).to.equal(
                '<w:sectPr><w:footnotePr><w:pos w:val="beneathText"/><w:numFmt w:val="lowerRoman"/><w:numStart w:val="3"/></w:footnotePr>' +
                    '<w:pgBorders w:offsetFrom="page"><w:top w:val="double" w:color="FF0000" w:sz="6"/>' +
                    '<w:left w:val="double" w:color="FF0000" w:sz="6"/><w:bottom w:val="single" w:sz="4" w:space="24" w:color="auto"/></w:pgBorders>' +
                    '<w:lnNumType w:countBy="1" w:restart="newSection"/>' +
                    '<w:cols w:num="2" w:space="1000" w:equalWidth="0"><w:col w:w="3000" w:space="720"/><w:col w:w="5000"/></w:cols>' +
                    "<w:titlePg/><w:bidi/></w:sectPr>",
            );
        });

        it("should make the columns equal for a count of columns without their widths, as in a document", async () => {
            // Word lays out the w:col elements of columns of unequal widths, whatever w:num says
            const unequal =
                '<w:cols w:num="2" w:space="720" w:equalWidth="0"><w:col w:w="3000" w:space="720"/><w:col w:w="5000"/></w:cols>';
            const columnsOf = async (
                column: NonNullable<NonNullable<SectionsPatch["sections"][number]["properties"]>["column"]>,
                columns = unequal,
            ): Promise<string> =>
                sectionsOf(
                    await patchBody(`${paragraph("{{body}}")}<w:sectPr>${columns}</w:sectPr>`, {
                        body: { type: PatchType.SECTIONS, sections: [{ properties: { column }, children: [new Paragraph("Columns")] }] },
                    }),
                )[0].properties;

            expect(await columnsOf({ count: 1 })).to.equal('<w:sectPr><w:cols w:num="1" w:space="720"/></w:sectPr>');
            expect(await columnsOf({ count: 3 }, "<w:cols/>")).to.equal('<w:sectPr><w:cols w:num="3"/></w:sectPr>');
            // Given with their widths, the columns take the place of the template's
            expect(
                await columnsOf({
                    count: 2,
                    equalWidth: false,
                    children: [new Column({ width: 4000, space: 360 }), new Column({ width: 4000 })],
                }),
            ).to.equal(
                '<w:sectPr><w:cols w:num="2" w:space="720" w:equalWidth="false"><w:col w:w="4000" w:space="360"/><w:col w:w="4000"/></w:cols></w:sectPr>',
            );
            // Also when the template's columns are equal, and only the widths are given
            expect(
                await columnsOf(
                    { children: [new Column({ width: 4000, space: 360 }), new Column({ width: 4000 })] },
                    '<w:cols w:num="3" w:space="720"/>',
                ),
            ).to.equal(
                '<w:sectPr><w:cols w:num="2" w:space="720" w:equalWidth="false"><w:col w:w="4000" w:space="360"/><w:col w:w="4000"/></w:cols></w:sectPr>',
            );
        });

        it("should turn the template's paper, and keep the other attributes of its page numbers", async () => {
            const template =
                '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape" w:code="9"/>' +
                '<w:pgNumType w:fmt="lowerRoman" w:chapStyle="1"/></w:sectPr>';
            const body = await patchBody(`${paragraph("{{body}}")}${template}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        {
                            properties: {
                                page: { size: { orientation: PageOrientation.PORTRAIT }, pageNumbers: { start: 3 } },
                            },
                            children: [new Paragraph("Tall")],
                        },
                    ],
                },
            });

            expect(sectionsOf(body)[0].properties).to.equal(
                '<w:sectPr><w:pgSz w:w="11906" w:h="16838" w:orient="portrait" w:code="9"/>' +
                    '<w:pgNumType w:fmt="lowerRoman" w:chapStyle="1" w:start="3"/></w:sectPr>',
            );
        });

        it("should give a section of a template without section properties only those given", async () => {
            const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before"], properties: "<w:sectPr/>" },
                { texts: ["Wide"], properties: '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/></w:sectPr>' },
            ]);
        });

        it("should give a section of a template with empty section properties only those given", async () => {
            for (const template of ["<w:sectPr/>", "<w:sectPr><w:pgNumType/><w:titlePg/></w:sectPr>"]) {
                const body = await patchBody(`${paragraph("Before")}${paragraph("{{body}}")}${paragraph("After")}${template}`, {
                    body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
                });

                // The pieces of the template's section after its first have no first page or page numbers of their own
                expect(sectionsOf(body).map(({ properties }) => properties)).to.deep.equal([
                    template,
                    '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/></w:sectPr>',
                    "<w:sectPr/>",
                ]);
            }

            // And when the patch starts the section
            const first = await patchBody(`${paragraph("{{body}}")}<w:sectPr/>`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });
            expect(sectionsOf(first)[0].properties).to.equal('<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/></w:sectPr>');
        });

        it("should put what a section's properties give where CT_SectPr puts it, keeping the template's page", async () => {
            const body = await patchBody(`${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [{ properties: { lineNumbers: { countBy: 1 } }, children: [new Paragraph("Numbered")] }],
                },
            });

            expect(sectionsOf(body)[0].properties).to.equal(
                TEMPLATE_SECTION.replace('<w:pgNumType w:start="1"/>', '<w:lnNumType w:countBy="1"/><w:pgNumType w:start="1"/>'),
            );
        });

        it("should keep the template's measures that have a unit", async () => {
            const body = await patchBody(
                `${paragraph("{{body}}")}<w:sectPr><w:pgSz w:w="8.5in" w:h="11in"/>` +
                    '<w:pgMar w:top="1in" w:right="1in" w:bottom="1in" w:left="1in" w:header="0.5in" w:footer="0.5in" w:gutter="0"/></w:sectPr>',
                {
                    body: {
                        type: PatchType.SECTIONS,
                        sections: [
                            {
                                properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 720 } } },
                                children: [new Paragraph("Wide")],
                            },
                        ],
                    },
                },
            );

            expect(sectionsOf(body)[0].properties).to.equal(
                '<w:sectPr><w:pgSz w:w="11in" w:h="8.5in" w:orient="landscape"/>' +
                    '<w:pgMar w:top="720" w:right="1in" w:bottom="1in" w:left="1in" w:header="0.5in" w:footer="0.5in" w:gutter="0"/></w:sectPr>',
            );
        });

        it("should put a section's properties after a paragraph's own properties, and before their revision", async () => {
            const revision = '<w:pPrChange w:id="1" w:author="Ada" w:date="2026-01-01T00:00:00Z"><w:pPr/></w:pPrChange>';
            const body = await patchBody(
                `${paragraph("Before", `<w:pPr><w:jc w:val="center"/>${revision}</w:pPr>`)}${paragraph("{{body}}")}${TEMPLATE_SECTION}`,
                {
                    body: {
                        type: PatchType.SECTIONS,
                        sections: [{ properties: LANDSCAPE, children: [new Paragraph({ text: "Wide", alignment: AlignmentType.CENTER })] }],
                    },
                },
            );

            const [before, wide] = body.elements!;
            expect(stringifyElement({ elements: [before.elements![0]] })).to.equal(
                `<w:pPr><w:jc w:val="center"/>${TEMPLATE_SECTION}${revision}</w:pPr>`,
            );
            expect(stringifyElement({ elements: [wide.elements![0]] })).to.equal(
                `<w:pPr><w:jc w:val="center"/>${LATER_LANDSCAPE_SECTION}</w:pPr>`,
            );
        });

        it("should end the template's section in an empty paragraph before the placeholder", async () => {
            for (const empty of ["<w:p/>", "<w:p><w:pPr/></w:p>"]) {
                const body = await patchBody(`${empty}${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                    body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
                });

                expect(body.elements!.map((e) => e.name)).to.deep.equal(["w:p", "w:p", "w:sectPr"]);
                expect(stringifyElement({ elements: [body.elements![0]] })).to.equal(`<w:p><w:pPr>${TEMPLATE_SECTION}</w:pPr></w:p>`);
            }
        });

        it("should work out the width of a table from the section it is in", async () => {
            const table = (): Table =>
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [new TableRow({ children: [new TableCell({ children: [] }), new TableCell({ children: [] })] })],
                });
            // Letter pages with 0.75in sides, and one column, as Word writes it
            const template =
                '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
                '<w:pgMar w:top="1440" w:right="1080" w:bottom="1440" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>' +
                '<w:cols w:space="720"/></w:sectPr>';
            const body = await patchBody(`${paragraph("{{body}}")}${template}`, {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        { children: [table()] },
                        { properties: LANDSCAPE, children: [table()] },
                        { properties: { column: { count: 2 } }, children: [table()] },
                    ],
                },
            });

            const gridsOfTables = body
                .elements!.filter((element) => element.name === "w:tbl")
                .map((tbl) =>
                    tbl.elements!.find((e) => e.name === "w:tblGrid")!.elements!.map((gridColumn) => Number(gridColumn.attributes!["w:w"])),
                );
            // The text is 12240 - 2 × 1080 = 10080 twips wide on a portrait page, 15840 - 2 × 1080 = 13680 on a landscape
            // one, and each of two columns 0.5in apart is (10080 - 720) / 2 = 4680
            expect(gridsOfTables).to.deep.equal([
                [5040, 5040],
                [6840, 6840],
                [2340, 2340],
            ]);
        });

        it("should patch every occurrence, each from the section it is in", async () => {
            const body = await patchBody(
                `${paragraph("One")}${paragraph("{{body}}")}${paragraph("Two")}${paragraph("{{body}}")}${paragraph("Three")}${TEMPLATE_SECTION}`,
                { body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] } },
            );

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["One"], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: ["Two"], properties: LATER_TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: ["Three"], properties: LATER_TEMPLATE_SECTION },
            ]);
        });

        it("should patch the placeholders in its content with the other patches", async () => {
            const body = await patchBody(`${paragraph("{{body}}")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Dear {{name}}")] }] },
                name: { type: PatchType.PARAGRAPH, children: [new TextRun("Ada")] },
            });

            expect(sectionsOf(body).map(({ texts }) => texts)).to.deep.equal([["Dear Ada"], []]);
        });

        it("should replace the whole paragraph when the placeholder is in a content control in it, as a document patch does", async () => {
            const control = (text: string): string =>
                `<w:p><w:sdt><w:sdtPr/><w:sdtContent><w:r><w:t>${text}</w:t></w:r></w:sdtContent></w:sdt></w:p>`;
            const body = await patchBody(`${paragraph("Before")}${control("{{body}}")}${TEMPLATE_SECTION}`, {
                body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE, children: [new Paragraph("Wide")] }] },
            });

            expect(sectionsOf(body)).to.deep.equal([
                { texts: ["Before"], properties: TEMPLATE_SECTION },
                { texts: ["Wide"], properties: LATER_LANDSCAPE_SECTION },
                { texts: [], properties: LATER_TEMPLATE_SECTION },
            ]);
            expect(JSON.stringify(body)).not.to.contain("w:sdt");
        });

        it("should throw for a placeholder in a content control that holds its paragraph", async () => {
            await expect(
                patchBody(`<w:sdt><w:sdtPr/><w:sdtContent>${paragraph("{{body}}")}</w:sdtContent></w:sdt>${TEMPLATE_SECTION}`, {
                    body: { type: PatchType.SECTIONS, sections: [{ children: [new Paragraph("Wide")] }] },
                }),
            ).rejects.toThrow(`The placeholder "{{body}}" of a PatchType.SECTIONS patch is in a content control`);
        });

        it("should throw for a placeholder in a table, as a section can't start there", async () => {
            await expect(
                patchBody(`<w:tbl><w:tr><w:tc>${paragraph("{{body}}")}</w:tc></w:tr></w:tbl>${TEMPLATE_SECTION}`, {
                    body: { type: PatchType.SECTIONS, sections: [{ children: [new Paragraph("Wide")] }] },
                }),
            ).rejects.toThrow(`The placeholder "{{body}}" of a PatchType.SECTIONS patch is in a table`);
        });

        it("should throw for a placeholder in a header", async () => {
            await expect(
                patchBody(
                    `${paragraph("Body")}${TEMPLATE_SECTION}`,
                    { body: { type: PatchType.SECTIONS, sections: [] } },
                    {
                        header: paragraph("{{body}}"),
                    },
                ),
            ).rejects.toThrow(`The placeholder "{{body}}" of a PatchType.SECTIONS patch is in a header`);
        });

        it("should throw for a placeholder in another element of the body, naming it", async () => {
            await expect(
                patchBody(`<w:customXml w:element="report">${paragraph("{{body}}")}</w:customXml>${TEMPLATE_SECTION}`, {
                    body: { type: PatchType.SECTIONS, sections: [{ children: [new Paragraph("Wide")] }] },
                }),
            ).rejects.toThrow(
                `The placeholder "{{body}}" of a PatchType.SECTIONS patch is in a "w:customXml" element, where a section can't start`,
            );
        });

        it("should throw for a sections patch without its sections, or a section without its children", async () => {
            await expect(
                patchBody(paragraph("{{body}}"), { body: { type: PatchType.SECTIONS } as unknown as SectionsPatch }),
            ).rejects.toThrow('Invalid patch "body"');
            await expect(
                patchBody(paragraph("{{body}}"), {
                    body: { type: PatchType.SECTIONS, sections: [{ properties: LANDSCAPE }] } as unknown as SectionsPatch,
                }),
            ).rejects.toThrow('Invalid patch "body". Expected each of its sections to be { properties?, children: [...] }');
        });
    });
});
