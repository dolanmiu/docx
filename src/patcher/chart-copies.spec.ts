/* eslint-disable @typescript-eslint/naming-convention -- The keys of objects here are paths of parts in a package */
import { describe, expect, it } from "vitest";

import { Packer } from "@export/packer/packer";
import { File } from "@file/file";
import { Footer } from "@file/header";
import { Paragraph, TextRun } from "@file/paragraph";
import { Table, TableCell, TableRow } from "@file/table";

import { ChartRun } from "../charts";
import { relationshipTargetsOf, textOf, unzip, utf16, zip } from "../tests/zip";
import { type IPatch, type PatchDocumentOptions, PatchType, type TableRowsPatch, patchDocument } from "./from-docx";

const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const CHART_EX = "http://schemas.microsoft.com/office/2014/relationships/chartEx";
const CHART_CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";

const relationship = (id: string, type: string, target: string, mode = ""): string =>
    `<Relationship Id="${id}" Type="${type}" Target="${target}"${mode}/>`;
const relationshipsPart = (...relationships: readonly string[]): string =>
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships.join("")}</Relationships>`;
const contentTypes = (...overrides: readonly string[]): string =>
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${overrides.join("")}</Types>`;
const override = (path: string, contentType: string): string => `<Override PartName="${path}" ContentType="${contentType}"/>`;

const drawing = (id = "rId1", element = "c:chart"): string =>
    `<w:drawing><wp:inline><a:graphic><a:graphicData><${element} r:id="${id}"/></a:graphicData></a:graphic></wp:inline></w:drawing>`;
const FIELD = `<w:r><w:t>{{items.name}}</w:t></w:r>`;
const row = (content: string): string => `<w:tr><w:tc><w:p>${FIELD}<w:r>${content}</w:r></w:p></w:tc></w:tr>`;
const documentWith = (content: string): string =>
    `<w:document><w:body><w:tbl><w:tblPr/><w:tblGrid/>${content}</w:tbl><w:p/></w:body></w:document>`;

const text = (value: string): IPatch => ({ type: PatchType.PARAGRAPH, children: [new TextRun(value)] });
const items = (...names: readonly string[]): { readonly items: TableRowsPatch } => ({
    items: { type: PatchType.TABLE_ROWS, rows: names.map((name) => ({ name: text(name) })) },
});

const patch = async (
    data: Uint8Array,
    options: Pick<PatchDocumentOptions, "patches" | "comments">,
): Promise<ReadonlyMap<string, Uint8Array>> => unzip(await patchDocument({ outputType: "uint8array", data, ...options }));

const pathsIn = (files: ReadonlyMap<string, Uint8Array>, folder: string): readonly string[] =>
    [...files.keys()].filter((path) => path.startsWith(folder)).sort();

// The targets of the relationships that the charts in a part's XML refer to, in the order they are in it
const chartsOf = (files: ReadonlyMap<string, Uint8Array>, name = "document.xml"): readonly string[] => {
    const relationships = textOf(files, `word/_rels/${name}.rels`)!;
    return [...textOf(files, `word/${name}`)!.matchAll(/<cx?:chart [^>]*r:id="([^"]+)"/g)].map(([, id]) => {
        const targets = [...relationships.matchAll(/<Relationship [^>]*>/g)].filter(([found]) => found.includes(` Id="${id}"`));
        expect(targets).to.have.length(1);
        return / Target="([^"]+)"/.exec(targets[0][0])![1];
    });
};

const chart = (title: string): ChartRun =>
    new ChartRun({ type: "column", title, categories: ["Jan"], series: [{ name: "Sales", values: [10] }] });

describe("copyChartsIn", () => {
    it("should give each copy of a repeated row its own copy of the row's chart, with the parts it refers to but its images", async () => {
        const workbook = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
        const files = await patch(
            zip({
                "[Content_Types].xml": contentTypes(
                    `<Default Extension="xlsx" ContentType="application/xlsx"/>`,
                    override("/word/charts/chart1.xml", CHART_CONTENT_TYPE),
                    override("/word/charts/Colors1.xml", "application/colors"),
                ),
                "word/document.xml": documentWith(row(drawing())),
                "word/_rels/document.xml.rels": relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "charts/chart1.xml")),
                "word/charts/chart1.xml": `<c:chartSpace><c:externalData r:id="rId1"/></c:chartSpace>`,
                "word/charts/_rels/chart1.xml.rels": relationshipsPart(
                    relationship("rId1", `${OFFICE}/package`, "../embeddings/Sheet.xlsx"),
                    relationship("rId2", "urn:colors", "colors1.xml"),
                    relationship("rId3", `${OFFICE}/image`, "../media/image1.png"),
                    relationship("rId4", `${OFFICE}/hyperlink`, "https://example.com", ' TargetMode="External"'),
                    relationship("rId5", "urn:missing", "missing.xml"),
                ),
                "word/charts/Colors1.xml": "<colors/>",
                "word/embeddings/Sheet.xlsx": workbook,
                "word/media/image1.png": new Uint8Array([1]),
            }),
            { patches: items("Apples", "Pears", "Figs") },
        );

        expect(chartsOf(files)).to.deep.equal(["charts/chart1.xml", "charts/chart2.xml", "charts/chart3.xml"]);
        expect(pathsIn(files, "word/embeddings/")).to.deep.equal([
            "word/embeddings/Sheet.xlsx",
            "word/embeddings/Sheet1.xlsx",
            "word/embeddings/Sheet2.xlsx",
        ]);
        expect(files.get("word/embeddings/Sheet2.xlsx")).to.deep.equal(workbook);
        expect(pathsIn(files, "word/media/")).to.have.length(1);
        expect(textOf(files, "word/charts/chart3.xml")).to.equal(textOf(files, "word/charts/chart1.xml"));
        expect(textOf(files, "word/charts/_rels/chart3.xml.rels")).to.equal(
            relationshipsPart(
                relationship("rId1", `${OFFICE}/package`, "../embeddings/Sheet2.xlsx"),
                relationship("rId2", "urn:colors", "Colors3.xml"),
                relationship("rId3", `${OFFICE}/image`, "../media/image1.png"),
                relationship("rId4", `${OFFICE}/hyperlink`, "https://example.com", ' TargetMode="External"'),
                relationship("rId5", "urn:missing", "missing.xml"),
            ),
        );
        // The workbooks have the content type of their extension
        const types = textOf(files, "[Content_Types].xml")!;
        for (const index of [1, 2, 3]) {
            expect(types.split(`PartName="/word/charts/chart${index}.xml"`)).to.have.length(2);
            expect(types.split(`PartName="/word/charts/Colors${index}.xml"`)).to.have.length(2);
        }
        expect(types.match(/<Override /g)).to.have.length(6);
        expect(types.split(CHART_CONTENT_TYPE)).to.have.length(4);
    });

    it("should copy docx's own charts, which patches put in a row that is repeated, or in more than one place", async () => {
        const template = await Packer.toBuffer(
            new File({
                sections: [
                    {
                        children: [
                            new Table({
                                rows: [
                                    new TableRow({
                                        children: [new TableCell({ children: [new Paragraph("{{orders.sales}} {{orders.items.name}}")] })],
                                    }),
                                ],
                            }),
                            new Paragraph("{{chart}}"),
                            new Paragraph("{{chart}}"),
                        ],
                    },
                ],
            }),
        );
        const files = await patch(template, {
            patches: {
                chart: { type: PatchType.PARAGRAPH, children: [chart("Twice")] },
                orders: {
                    type: PatchType.TABLE_ROWS,
                    rows: [{ sales: { type: PatchType.PARAGRAPH, children: [chart("Order")] }, ...items("Apples", "Pears") }],
                },
            },
        });

        const charts = chartsOf(files);
        expect(charts.map((path) => />(Order|Twice)</.exec(textOf(files, `word/${path}`)!)![1])).to.deep.equal([
            "Order",
            "Order",
            "Twice",
            "Twice",
        ]);
        const workbooks = charts.map(
            (path) => /Target="\.\.\/([^"]+\.xlsx)"/.exec(textOf(files, `word/${path.replace("charts/", "charts/_rels/")}.rels`)!)![1],
        );
        const types = textOf(files, "[Content_Types].xml")!;
        expect(new Set(charts).size).to.equal(4);
        expect(new Set(workbooks).size).to.equal(4);
        for (const path of [...charts, ...workbooks]) {
            expect(files.has(`word/${path}`)).to.equal(true);
            expect(types.split(`PartName="/word/${path}"`)).to.have.length(2);
        }
    });

    it("should copy the chart in a comment for each place the comment is on", async () => {
        const template = await Packer.toBuffer(new File({ sections: [{ children: [new Paragraph("here and here")] }] }));
        const files = await patch(template, {
            patches: {},
            comments: [{ text: "here", children: [new Paragraph({ children: [chart("Sales")] })] }],
        });

        expect(chartsOf(files, "comments.xml")).to.deep.equal(["charts/chart1.xml", "charts/chart2.xml"]);
    });

    it("should give a chart that a patch puts in more than one part a chart of its own in each", async () => {
        const template = await Packer.toBuffer(
            new File({
                sections: [
                    {
                        footers: { default: new Footer({ children: [new Paragraph("{{chart}} {{chart}}")] }) },
                        children: [new Paragraph("{{chart}}")],
                    },
                ],
            }),
        );
        const files = await patch(template, { patches: { chart: { type: PatchType.PARAGRAPH, children: [chart("Sales")] } } });

        expect(chartsOf(files)).to.deep.equal(["charts/chart1.xml"]);
        expect(chartsOf(files, "footer1.xml")).to.deep.equal(["charts/chart2.xml", "charts/chart3.xml"]);
        // Nothing in the footer refers to the first chart
        expect(textOf(files, "word/_rels/footer1.xml.rels")).not.to.contain("charts/chart1.xml");
        expect(pathsIn(files, "word/embeddings/")).to.have.length(3);
    });

    it("should leave a chart that the document itself draws more than once shared", async () => {
        const relationships = relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "charts/chart1.xml"));
        const files = await patch(
            zip({
                "word/document.xml": documentWith(row(drawing() + drawing())),
                "word/_rels/document.xml.rels": relationships,
                "word/charts/chart1.xml": "<c:chartSpace/>",
            }),
            { patches: items("Apples") },
        );

        expect(chartsOf(files)).to.deep.equal(["charts/chart1.xml", "charts/chart1.xml"]);
        expect(textOf(files, "word/_rels/document.xml.rels")).to.equal(relationships);
    });

    it("should name a copy as no other part is named, whatever its case, and copy relationships that are in UTF-16", async () => {
        const relationships = relationshipsPart(relationship("rId1", `${OFFICE}/package`, "../embeddings/book"));
        const files = await patch(
            zip({
                "[Content_Types].xml": contentTypes(
                    override("/word/charts/chart.xml", CHART_CONTENT_TYPE),
                    override("/word/embeddings/book", "application/xlsx"),
                    // Of a part that the package doesn't have
                    override("/word/charts/chart2.xml", CHART_CONTENT_TYPE),
                ),
                "word/document.xml": documentWith(row(drawing())),
                "word/_rels/document.xml.rels": utf16(relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "charts/chart.xml"))),
                "word/charts/chart.xml": "<c:chartSpace/>",
                "word/charts/_rels/chart.xml.rels": utf16(relationships),
                "word/charts/Chart1.xml": "<other/>",
                "word/embeddings/book": new Uint8Array([1]),
            }),
            { patches: items("Apples", "Pears") },
        );

        expect(chartsOf(files)).to.deep.equal(["charts/chart.xml", "charts/chart2.xml"]);
        expect(textOf(files, "word/charts/_rels/chart2.xml.rels")).to.contain('Target="../embeddings/book1.bin"');
        expect(textOf(files, "[Content_Types].xml")!.match(/PartName="\/word\/charts\/chart2.xml"/g)).to.have.length(1);
    });

    it("should copy a chart once for a choice and its fallback, which are the same drawing", async () => {
        const both = (content: string): string =>
            `<ve:AlternateContent><ve:Choice>${content}</ve:Choice><ve:Fallback>${content}</ve:Fallback></ve:AlternateContent>`;
        // A text box with a table, which Word writes twice, here with the prefix that Word 2008 for Mac uses
        const table = `<w:tbl><w:tblPr/><w:tblGrid/>${row(drawing())}</w:tbl>`;
        const files = await patch(
            zip({
                "word/document.xml": `<w:document><w:body><w:p><w:r>${both(table)}</w:r></w:p></w:body></w:document>`,
                "word/_rels/document.xml.rels": relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "charts/chart1.xml")),
                "word/charts/chart1.xml": "<c:chartSpace/>",
            }),
            { patches: items("Apples", "Pears", "Figs") },
        );

        const charts = ["charts/chart1.xml", "charts/chart2.xml", "charts/chart3.xml"];
        expect(chartsOf(files)).to.deep.equal([...charts, ...charts]);
        expect(pathsIn(files, "word/charts/")).to.have.length(3);
    });

    it("should copy a chart once for a choice and its fallback in another, and for those that refer to it by different ids", async () => {
        const alternatives = (choice: string, fallback: string): string =>
            `<mc:AlternateContent><mc:Choice>${choice}</mc:Choice><mc:Fallback>${fallback}</mc:Fallback></mc:AlternateContent>`;
        const template = (content: string): Uint8Array =>
            zip({
                "word/document.xml": documentWith(row(content)),
                "word/_rels/document.xml.rels": relationshipsPart(
                    relationship("rId1", `${OFFICE}/chart`, "charts/chart1.xml"),
                    relationship("rId2", `${OFFICE}/chart`, "/word/charts/chart1.xml"),
                ),
                "word/charts/chart1.xml": "<c:chartSpace/>",
            });

        const nested = await patch(template(alternatives(alternatives(drawing(), drawing()), drawing())), {
            patches: items("Apples", "Pears"),
        });
        expect(chartsOf(nested)).to.deep.equal([1, 1, 1, 2, 2, 2].map((index) => `charts/chart${index}.xml`));

        const ids = await patch(template(alternatives(drawing("rId1"), drawing("rId2"))), { patches: items("Apples", "Pears") });
        expect(chartsOf(ids)).to.deep.equal([
            "charts/chart1.xml",
            // The template's own drawing keeps the id it has
            "/word/charts/chart1.xml",
            "charts/chart2.xml",
            "charts/chart2.xml",
        ]);
    });

    it("should pair the charts of a choice and its fallback in a header when the body has the first of them", async () => {
        const paragraph = "<w:p><w:r><w:t>{{chart}}</w:t></w:r></w:p>";
        const files = await patch(
            zip({
                "[Content_Types].xml": contentTypes(),
                "word/document.xml": `<w:document><w:body>${paragraph}</w:body></w:document>`,
                "word/header1.xml": `<w:hdr><w:p><w:r><mc:AlternateContent><mc:Choice>${paragraph}${paragraph}</mc:Choice><mc:Fallback>${paragraph}${paragraph}</mc:Fallback></mc:AlternateContent></w:r></w:p></w:hdr>`,
            }),
            { patches: { chart: { type: PatchType.PARAGRAPH, children: [chart("Sales")] } } },
        );

        expect(chartsOf(files, "header1.xml")).to.deep.equal([2, 3, 2, 3].map((index) => `charts/chart${index}.xml`));
    });

    it("should name a copy as no part in a folder in other case is named, and give it the content type of the chart", async () => {
        const files = await patch(
            zip({
                "[Content_Types].xml": contentTypes(
                    override("/WORD/charts/chart1.xml", CHART_CONTENT_TYPE),
                    // Of a part that the package doesn't have
                    override("/word/charts/chart2.xml", "application/colors"),
                ),
                "word/document.xml": documentWith(row(drawing())),
                "word/_rels/document.xml.rels": relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "/WORD/charts/chart1.xml")),
                "WORD/charts/chart1.xml": "<c:chartSpace/>",
            }),
            { patches: items("Apples", "Pears") },
        );

        expect(chartsOf(files)).to.deep.equal(["/WORD/charts/chart1.xml", "charts/chart2.xml"]);
        const types = [...textOf(files, "[Content_Types].xml")!.matchAll(/<Override [^>]*>/g)].map(([found]) => found);
        const [type, ...others] = types.filter((found) => found.includes('PartName="/word/charts/chart2.xml"'));
        expect(others).to.have.length(0);
        expect(type).to.contain(CHART_CONTENT_TYPE);
    });

    it("should copy the kinds of charts Office 2016 added, and what a chart refers to twice once, wherever the package keeps them", async () => {
        const files = await patch(
            zip({
                "word/document.xml": documentWith(row(drawing("rId1", "cx:chart"))),
                "word/_rels/document.xml.rels": relationshipsPart(relationship("rId1", CHART_EX, "/chartEx1.xml")),
                "chartEx1.xml": "<cx:chartSpace/>",
                "_rels/chartEx1.xml.rels": relationshipsPart(
                    relationship("rId1", `${OFFICE}/package`, "book.xlsx"),
                    relationship("rId2", `${OFFICE}/package`, "book.xlsx"),
                ),
                "book.xlsx": new Uint8Array([1]),
            }),
            { patches: items("Apples", "Pears") },
        );

        expect(chartsOf(files)).to.deep.equal(["/chartEx1.xml", "charts/chartEx1.xml"]);
        expect(textOf(files, "word/charts/_rels/chartEx1.xml.rels")!.match(/Target="[^"]+"/g)).to.deep.equal([
            'Target="book1.xlsx"',
            'Target="book1.xlsx"',
        ]);
    });

    it("should leave the drawings of a chart that the package doesn't have, and a document without charts, as they are", async () => {
        const template = (relationships: string): Uint8Array =>
            zip({ "word/document.xml": documentWith(row(drawing())), "word/_rels/document.xml.rels": relationships });

        for (const relationships of [
            relationshipsPart(relationship("rId1", `${OFFICE}/chart`, "charts/chart1.xml")),
            relationshipsPart(relationship("rId1", `${OFFICE}/settings`, "settings.xml")),
        ]) {
            const files = await patch(template(relationships), { patches: items("Apples", "Pears") });
            expect(textOf(files, "word/_rels/document.xml.rels")).to.equal(relationships);
            expect(textOf(files, "word/document.xml")!.match(/r:id="rId1"/g)).to.have.length(2);
        }
    });

    describe("SmartArt", () => {
        const DIAGRAM = "application/vnd.openxmlformats-officedocument.drawingml.diagram";
        const DIAGRAM_DRAWING = "http://schemas.microsoft.com/office/2007/relationships/diagramDrawing";
        const KINDS = ["data", "layout", "quickStyle", "colors", "drawing"];
        const smartArt = (first = 1): string =>
            `<w:drawing><wp:inline><a:graphic><a:graphicData><dgm:relIds r:dm="rId${first}" r:lo="rId${first + 1}" r:qs="rId${first + 2}" r:cs="rId${first + 3}"/></a:graphicData></a:graphic></wp:inline></w:drawing>`;
        // The data names the picture Word keeps of the SmartArt by an id of the document's relationships, not its own
        const dataOf = (relId: string): string =>
            `<dgm:dataModel><dgm:ptLst/><dgm:extLst><a:ext><dsp:dataModelExt relId="${relId}"/></a:ext></dgm:extLst></dgm:dataModel>`;
        const template = (content: string, data = dataOf("rId5")): Readonly<Record<string, string | Uint8Array>> => ({
            "[Content_Types].xml": contentTypes(
                ...["Data", "Layout", "Style", "Colors"].map((name, index) =>
                    override(`/word/diagrams/${KINDS[index]}1.xml`, `${DIAGRAM}${name}+xml`),
                ),
                override("/word/diagrams/drawing1.xml", "application/vnd.ms-office.drawingml.diagramDrawing+xml"),
            ),
            "word/document.xml": documentWith(content),
            "word/_rels/document.xml.rels": relationshipsPart(
                relationship("rId1", `${OFFICE}/diagramData`, "diagrams/data1.xml"),
                relationship("rId2", `${OFFICE}/diagramLayout`, "diagrams/layout1.xml"),
                relationship("rId3", `${OFFICE}/diagramQuickStyle`, "diagrams/quickStyle1.xml"),
                relationship("rId4", `${OFFICE}/diagramColors`, "diagrams/colors1.xml"),
                relationship("rId5", DIAGRAM_DRAWING, "diagrams/drawing1.xml"),
            ),
            "word/diagrams/data1.xml": data,
            "word/diagrams/_rels/data1.xml.rels": relationshipsPart(relationship("rId1", `${OFFICE}/image`, "../media/image1.png")),
            "word/diagrams/layout1.xml": "<dgm:layoutDef/>",
            "word/diagrams/quickStyle1.xml": "<dgm:styleDef/>",
            "word/diagrams/colors1.xml": "<dgm:colorsDef/>",
            "word/diagrams/drawing1.xml": "<dsp:drawing/>",
            "word/diagrams/_rels/drawing1.xml.rels": relationshipsPart(relationship("rId1", `${OFFICE}/image`, "../media/image1.png")),
            "word/media/image1.png": new Uint8Array([1]),
        });
        // The parts of each SmartArt in the document, in order: the four its drawing refers to, and the one its data does
        const smartArtOf = (files: ReadonlyMap<string, Uint8Array>): readonly (readonly (string | undefined)[])[] => {
            const targets = relationshipTargetsOf(files, "word/_rels/document.xml.rels");
            const targetOf = (id: string | undefined): string | undefined => {
                const found = id === undefined ? [] : targets.get(id)!;
                expect(found.length).to.be.lessThan(2);
                return found[0];
            };
            return [
                ...textOf(files, "word/document.xml")!.matchAll(/<dgm:relIds r:dm="(\w+)" r:lo="(\w+)" r:qs="(\w+)" r:cs="(\w+)"/g),
            ].map(([, ...ids]) => {
                const parts = ids.map(targetOf);
                return [...parts, targetOf(/ relId="(\w+)"/.exec(textOf(files, `word/${parts[0]}`)!)?.[1])];
            });
        };
        const partsOf = (index: number, kinds: readonly string[] = KINDS): readonly string[] =>
            kinds.map((kind) => `diagrams/${kind}${index}.xml`);

        it("should give each copy of a repeated row its own copy of the row's SmartArt, with the picture Word keeps of it", async () => {
            const files = await patch(zip(template(row(smartArt()))), { patches: items("Apples", "Pears", "Figs") });

            expect(smartArtOf(files)).to.deep.equal([partsOf(1), partsOf(2), partsOf(3)]);
            const overrides = textOf(files, "[Content_Types].xml")!.match(/<Override [^>]+>/g)!;
            const typesOf = (path: string): readonly (string | undefined)[] =>
                overrides
                    .filter((element) => element.includes(`PartName="/word/${path}"`))
                    .map((element) => /ContentType="([^"]+)"/.exec(element)?.[1]);
            for (const index of [2, 3]) {
                expect(partsOf(index).filter((path) => !files.has(`word/${path}`))).to.deep.equal([]);
                // Each has one content type, that of the part it is a copy of
                expect(partsOf(index).map(typesOf)).to.deep.equal(partsOf(1).map(typesOf));
            }
            expect(partsOf(1).flatMap(typesOf)).to.have.length(KINDS.length);
            // The pictures in it are shared
            expect(pathsIn(files, "word/media/")).to.have.length(1);
            for (const kind of ["data", "drawing"]) {
                expect(textOf(files, `word/diagrams/_rels/${kind}3.xml.rels`)).to.contain('Target="../media/image1.png"');
            }
        });

        it("should copy SmartArt that Word 2007 saved, which has no picture of it, or whose picture isn't in the package", async () => {
            const parts = KINDS.slice(0, 4);
            const word2007 = await patch(zip(template(row(smartArt()), "<dgm:dataModel><dgm:ptLst/></dgm:dataModel>")), {
                patches: items("Apples", "Pears"),
            });
            expect(smartArtOf(word2007)).to.deep.equal([
                [...partsOf(1, parts), undefined],
                [...partsOf(2, parts), undefined],
            ]);

            const withoutPicture = Object.fromEntries(
                Object.entries(template(row(smartArt()))).filter(([path]) => path !== "word/diagrams/drawing1.xml"),
            );
            const missing = await patch(zip(withoutPicture), { patches: items("Apples", "Pears") });
            expect(smartArtOf(missing)).to.deep.equal([partsOf(1), [...partsOf(2, parts), "diagrams/drawing1.xml"]]);
        });

        it("should leave SmartArt that is in one place as it is", async () => {
            const before = template(row(smartArt()));
            const files = await patch(zip(before), { patches: items("Apples") });

            expect(smartArtOf(files)).to.deep.equal([partsOf(1)]);
            expect(textOf(files, "word/_rels/document.xml.rels")).to.equal(before["word/_rels/document.xml.rels"]);
            expect(pathsIn(files, "word/diagrams/")).to.deep.equal(
                Object.keys(before)
                    .filter((path) => path.startsWith("word/diagrams/"))
                    .sort(),
            );
        });
    });
});
