/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { Document, HeadingLevel, Packer, Paragraph, RubyRun, Table, TableCell, TableRow, TextRun } from "docx";
import { cell, control, emoji, field, paragraph, row, ruby, run, table, wordDocument } from "tests/word-document";
import { zip } from "tests/zip";

import { type DocumentBlock, type ParagraphBlock, readDocument } from "./read-document";

const blocksOf = async (body: string, styles?: string): Promise<readonly DocumentBlock[]> =>
    (await readDocument(wordDocument(body, styles))).blocks;

const textIn = async (content: string): Promise<string> => {
    const [block] = await blocksOf(paragraph(content));
    return (block as ParagraphBlock).text;
};

const style = (id: string, properties: string, { name = id, basedOn = "" } = {}): string =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${basedOn && `<w:basedOn w:val="${basedOn}"/>`}<w:pPr>${properties}</w:pPr></w:style>`;

describe("readDocument", () => {
    it("should read a document made with docx", async () => {
        const document = new Document({
            sections: [
                {
                    children: [
                        new Paragraph({ text: "Payment", heading: HeadingLevel.HEADING_1 }),
                        new Paragraph({ text: "Within 30 days", bullet: { level: 1 } }),
                        new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Fee")] })] })] }),
                    ],
                },
            ],
        });

        expect(await readDocument(await Packer.toBuffer(document))).toEqual({
            blocks: [
                { type: "paragraph", at: "p1", style: "Heading1", headingLevel: 1, text: "Payment" },
                { type: "paragraph", at: "p2", style: "ListParagraph", list: { level: 1 }, text: "Within 30 days" },
                {
                    type: "table",
                    at: "t1",
                    rows: [{ at: "t1.r1", cells: [{ at: "t1.r1.c1", blocks: [{ type: "paragraph", at: "t1.r1.c1.p1", text: "Fee" }] }] }],
                },
            ],
        });
    });

    it("should count paragraphs and tables separately, in the body and in each cell", async () => {
        const nested = cell(paragraph("In a cell") + table(row(cell(paragraph("Nested")))) + paragraph("After it"));

        const blocks = await blocksOf(
            paragraph("One") + table(row(cell(paragraph("A")), nested)) + paragraph("Two") + table(row(cell(paragraph("B")))),
        );

        const addresses = JSON.stringify(blocks)
            .match(/"at":"[^"]*"/g)!
            .map((at) => at.slice(6, -1));
        expect(addresses).toEqual([
            ...["p1", "t1", "t1.r1", "t1.r1.c1", "t1.r1.c1.p1"],
            ...["t1.r1.c2", "t1.r1.c2.p1", "t1.r1.c2.t1", "t1.r1.c2.t1.r1", "t1.r1.c2.t1.r1.c1", "t1.r1.c2.t1.r1.c1.p1", "t1.r1.c2.p2"],
            ...["p2", "t2", "t2.r1", "t2.r1.c1", "t2.r1.c1.p1"],
        ]);
    });

    it("should read what is in content controls and custom XML as if they weren't there", async () => {
        const body = `${control(paragraph("One"))}<w:customXml w:element="note">${paragraph("Two")}</w:customXml>${table(
            control(row(control(cell(control(paragraph("Three")))))),
        )}`;

        expect(await blocksOf(body)).toEqual([
            { type: "paragraph", at: "p1", text: "One" },
            { type: "paragraph", at: "p2", text: "Two" },
            {
                type: "table",
                at: "t1",
                rows: [{ at: "t1.r1", cells: [{ at: "t1.r1.c1", blocks: [{ type: "paragraph", at: "t1.r1.c1.p1", text: "Three" }] }] }],
            },
        ]);
    });

    it("should read how a table's cells are merged, and its style", async () => {
        const merged = table(
            row(cell(paragraph("A"), `<w:gridSpan w:val="2"/>`), cell(paragraph("B"), `<w:vMerge w:val="restart"/>`)),
            row(cell(paragraph("C")), cell(paragraph("D")), cell(paragraph(""), `<w:vMerge/>`)),
        ).replace("<w:tblPr/>", `<w:tblPr><w:tblStyle w:val="TableGrid"/></w:tblPr>`);

        expect(await blocksOf(merged)).toEqual([
            {
                type: "table",
                at: "t1",
                style: "TableGrid",
                rows: [
                    {
                        at: "t1.r1",
                        cells: [
                            { at: "t1.r1.c1", columnSpan: 2, blocks: [{ type: "paragraph", at: "t1.r1.c1.p1", text: "A" }] },
                            { at: "t1.r1.c2", verticalMerge: "restart", blocks: [{ type: "paragraph", at: "t1.r1.c2.p1", text: "B" }] },
                        ],
                    },
                    {
                        at: "t1.r2",
                        cells: [
                            { at: "t1.r2.c1", blocks: [{ type: "paragraph", at: "t1.r2.c1.p1", text: "C" }] },
                            { at: "t1.r2.c2", blocks: [{ type: "paragraph", at: "t1.r2.c2.p1", text: "D" }] },
                            { at: "t1.r2.c3", verticalMerge: "continue", blocks: [{ type: "paragraph", at: "t1.r2.c3.p1", text: "" }] },
                        ],
                    },
                ],
            },
        ]);
    });

    describe("text", () => {
        it("should read the text of every run, in links, content controls and tracked insertions too", async () => {
            const content =
                `${run("The ")}<w:hyperlink w:anchor="a">${run("fees ")}</w:hyperlink>${control(
                    run("are "),
                )}<w:ins w:id="1" w:author="A">${run("due ")}</w:ins>` + `<w:smartTag w:element="date">${run("today")}</w:smartTag>`;

            expect(await textIn(content)).toBe("The fees are due today");
        });

        it("should leave out text that a tracked change deletes or moves from there", async () => {
            const deleted = `<w:del w:id="1" w:author="A"><w:r><w:delText>30</w:delText></w:r></w:del>`;

            expect(await textIn(`${run("In ") + deleted}<w:moveFrom w:id="2" w:author="A">${run("ten ")}</w:moveFrom>${run("days")}`)).toBe(
                "In days",
            );
        });

        it("should read tabs, line breaks and no-break hyphens, but not page and column breaks", async () => {
            const content = `<w:r><w:br w:type="page"/><w:t>1.</w:t><w:tab/><w:t>Co</w:t><w:noBreakHyphen/><w:t>op</w:t><w:br/><w:t>a</w:t><w:cr/><w:t>b</w:t><w:ptab/><w:br w:type="column"/><w:drawing/></w:r>`;

            expect(await textIn(content)).toBe("1.\tCo\u2011op\na\nb\t");
        });

        it("should read a field's result, but not its instruction, or the fields in that", async () => {
            const instruction = `<w:r><w:instrText>IF </w:instrText></w:r>${field("MERGEFIELD Paid", run("yes"))}<w:r><w:instrText> = "yes"</w:instrText></w:r>`;

            expect(await textIn(run("See ") + field(instruction, run("Annex ") + field("PAGE", run("4"))) + run("."))).toBe("See Annex 4.");
        });

        it("should read the text under a phonetic guide, but not the guide", async () => {
            const document = new Document({
                sections: [
                    {
                        children: [
                            new Paragraph({
                                children: [
                                    new TextRun("駅は"),
                                    new RubyRun({ text: "東京", ruby: "とうきょう", size: 24 }),
                                    new TextRun("です"),
                                ],
                            }),
                        ],
                    },
                ],
            });

            expect(await readDocument(await Packer.toBuffer(document))).toEqual({
                blocks: [{ type: "paragraph", at: "p1", text: "駅は東京です" }],
            });
        });

        it("should read the runs under a phonetic guide as others are, without text that a tracked change deletes", async () => {
            const deleted = `<w:del w:id="1" w:author="A"><w:r><w:delText>西</w:delText></w:r></w:del>`;
            const added = `<w:ins w:id="2" w:author="A">${run("東")}</w:ins>`;

            expect(await textIn(ruby("京", "とうきょう").replace("<w:rubyBase>", `$&${deleted}${added}`))).toBe("東京");
        });

        it("should read emoji and symbols that Word writes by their code, with text for older versions or without", async () => {
            const symbol = (code: string): string => `<w:r><w16se:symEx w16se:font="Cambria Math" w16se:char="${code}"/></w:r>`;

            expect(await textIn(run("Fine ") + emoji("👍") + run(" x = ") + symbol("0001D7D8"))).toBe("Fine 👍 x = 𝟘");
            // Codes that no character has, which would otherwise throw
            expect(await textIn(`${symbol("") + symbol("00000000") + symbol("00110000")}<w:r><w16se:symEx/></w:r>`)).toBe("");
        });

        it("should not read a drawing written in two ways as text", async () => {
            const drawing = `<mc:AlternateContent><mc:Choice Requires="wps"><w:drawing/></mc:Choice><mc:Fallback><w:t>[shape]</w:t></mc:Fallback></mc:AlternateContent>`;

            expect(await textIn(`<w:r><w:t>See</w:t>${drawing}</w:r>`)).toBe("See");
        });

        it("should read text written as CDATA, and none for an empty run, text or paragraph", async () => {
            expect(await textIn("<w:r><w:t><![CDATA[a < b]]></w:t></w:r><w:r/><w:r><w:t/></w:r>")).toBe("a < b");
            expect(await blocksOf("<w:p/>")).toEqual([{ type: "paragraph", at: "p1", text: "" }]);
        });
    });

    describe("headings and lists", () => {
        const formatOf = async (properties: string, styles?: string): Promise<DocumentBlock> =>
            (await blocksOf(paragraph("Text", properties), styles))[0];

        it("should read a heading's level from its style, or the styles that is based on", async () => {
            const styles =
                style("berschrift2", `<w:outlineLvl w:val="1"/>`, { name: "heading 2" }) + style("Clause", "", { basedOn: "berschrift2" });

            expect(await formatOf(`<w:pStyle w:val="Clause"/>`, styles)).toEqual({
                type: "paragraph",
                at: "p1",
                style: "Clause",
                headingLevel: 2,
                text: "Text",
            });
        });

        it("should read it from the name of Word's heading styles, which some applications give no level", async () => {
            expect(await formatOf(`<w:pStyle w:val="H3"/>`, style("H3", "", { name: "heading 3" }))).toMatchObject({ headingLevel: 3 });
        });

        it("should read it from the paragraph itself first, where level 9 is body text", async () => {
            const styles = style("Heading1", `<w:outlineLvl w:val="0"/>`, { name: "heading 1" });

            expect(await formatOf(`<w:pStyle w:val="Heading1"/><w:outlineLvl w:val="3"/>`, styles)).toMatchObject({ headingLevel: 4 });
            expect(await formatOf(`<w:pStyle w:val="Heading1"/><w:outlineLvl w:val="9"/>`, styles)).not.toHaveProperty("headingLevel");
        });

        it("should read a list's level from the paragraph, or from its style", async () => {
            const styles =
                style("ListBullet2", `<w:numPr><w:ilvl w:val="1"/><w:numId w:val="4"/></w:numPr>`) +
                style("List", `<w:numPr><w:numId w:val="5"/></w:numPr>`);

            expect(await formatOf(`<w:numPr><w:ilvl w:val="2"/><w:numId w:val="7"/></w:numPr>`)).toMatchObject({ list: { level: 2 } });
            expect(await formatOf(`<w:pStyle w:val="ListBullet2"/>`, styles)).toMatchObject({ list: { level: 1 } });
            expect(await formatOf(`<w:pStyle w:val="List"/>`, styles)).toMatchObject({ list: { level: 0 } });
        });

        it("should not read a paragraph taken out of its style's list as in it", async () => {
            const styles = style("List", `<w:numPr><w:numId w:val="5"/></w:numPr>`);

            expect(await formatOf(`<w:pStyle w:val="List"/><w:numPr><w:numId w:val="0"/></w:numPr>`, styles)).not.toHaveProperty("list");
        });

        it("should read a paragraph without a style, or with one the document doesn't have, as in the default style", async () => {
            const styles = `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style>`;

            expect(await formatOf("", styles)).toEqual({ type: "paragraph", at: "p1", headingLevel: 2, text: "Text" });
            expect(await formatOf(`<w:pStyle w:val="None"/>`, styles)).toMatchObject({ style: "None", headingLevel: 2 });
            expect(await formatOf("", styles.replace("paragraph", "character"))).not.toHaveProperty("headingLevel");
            expect(await formatOf("", styles.replace(`w:default="1"`, `w:default="0"`))).not.toHaveProperty("headingLevel");
        });

        it("should read styles that are based on each other, or that the document doesn't have", async () => {
            const styles = style("A", "", { basedOn: "B" }) + style("B", "", { basedOn: "A" });

            expect(await formatOf(`<w:pStyle w:val="A"/>`, styles)).toEqual({ type: "paragraph", at: "p1", style: "A", text: "Text" });
            expect(await formatOf(`<w:pStyle w:val="None"/>`, styles)).toMatchObject({ style: "None" });
        });
    });

    it("should read a document without styles", async () => {
        const data = zip({
            "word/document.xml": `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraph("Text", `<w:pStyle w:val="Heading1"/>`)}</w:body></w:document>`,
        });

        expect((await readDocument(data)).blocks).toEqual([{ type: "paragraph", at: "p1", style: "Heading1", text: "Text" }]);
    });

    it("should throw for a zip file that isn't a Word document", async () => {
        await expect(readDocument(zip({ "xl/workbook.xml": "<workbook/>" }))).rejects.toThrow(
            "The file isn't a Word document docx can open: it has no body in word/document.xml",
        );
    });
});
