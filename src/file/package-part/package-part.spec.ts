import { describe, expect, it } from "vitest";

import { Packer } from "@export/packer/packer";
import { File } from "@file/file";
import { FootnoteReferenceRun } from "@file/footnotes";
import { Footer, Header } from "@file/header";
import { ImageRun, Paragraph, Run, TextRun } from "@file/paragraph";
import { BuilderElement, type IContext, type IXmlableObject, XmlComponent } from "@file/xml-components";

import { textOf, unzip } from "../../tests/zip";
import { PackagePart, type PackagePartOptions, type PackagePartRelationshipType, PackageParts } from "./package-part";

const CHART_TYPE = "application/vnd.openxmlformats-officedocument.drawingml.chart+xml";
const CHART_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart";
const PACKAGE_RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package";

// Refers to a part by its relationship id, as a chart's c:chart does, and adds it to the package when it is written
class PartReference extends XmlComponent {
    public constructor(private readonly part: PackagePart<PackagePartRelationshipType>) {
        super("c:chart");
        this.root.push(part.relationshipId);
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        this.part.addTo(context);
        return super.prepForXml(context);
    }
}

// Writes the relationship id addTo returns, as docx's own runs do, and keeps each id it writes
class IdRecordingReference extends XmlComponent {
    public constructor(
        private readonly part: PackagePart,
        private readonly ids: string[],
    ) {
        super("c:chart");
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        const id = this.part.addTo(context);
        // eslint-disable-next-line functional/immutable-data
        this.ids.push(id);
        return new BuilderElement({ name: "c:chart", attributes: { id: { key: "r:id", value: id } } }).prepForXml(context);
    }
}

class IdRecordingRun extends Run {
    public constructor(part: PackagePart, ids: string[]) {
        super({});
        this.root.push(new IdRecordingReference(part, ids));
    }
}

class PartRun extends Run {
    public constructor(part: PackagePart<PackagePartRelationshipType>) {
        super({});
        this.root.push(new PartReference(part));
    }
}

const createChart = (content: XmlComponent = new BuilderElement({ name: "c:chartSpace" })): PackagePart =>
    new PackagePart({
        folder: "charts",
        name: "chart",
        extension: "xml",
        contentType: CHART_TYPE,
        relationshipType: CHART_RELATIONSHIP,
        content,
    });

const createWorkbook = (content: PackagePartOptions["content"] = new Uint8Array([1, 2, 3])): PackagePart =>
    new PackagePart({
        folder: "embeddings",
        name: "Microsoft_Excel_Worksheet",
        extension: "xlsx",
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        relationshipType: PACKAGE_RELATIONSHIP,
        content,
    });

const paragraphWith = (...parts: readonly PackagePart<PackagePartRelationshipType>[]): Paragraph =>
    new Paragraph({ children: parts.map((part) => new PartRun(part)) });

const pack = async (file: File): Promise<ReadonlyMap<string, Uint8Array>> => unzip(await Packer.toBuffer(file));

const read = (zip: ReadonlyMap<string, Uint8Array>, path: string): string | undefined => textOf(zip, path);

const count = (text: string | undefined, search: string): number => (text ?? "").split(search).length - 1;

describe("PackagePart", () => {
    describe("#constructor()", () => {
        it("should throw for a folder docx writes parts of its own in, or that isn't a single folder name", () => {
            for (const folder of ["theme", "fonts", "_rels", "", "charts/more", "../charts"]) {
                expect(() => new PackagePart({ ...createChart().options, folder })).to.throw(
                    `Invalid package part folder "${folder}". Expected a folder name docx doesn't use, such as "charts"`,
                );
            }
        });

        it("should throw for a name or extension that isn't a single part of a file name", () => {
            for (const name of ["", "chart/", "../../document", "chart.old"]) {
                expect(() => new PackagePart({ ...createChart().options, name })).to.throw(
                    `Invalid package part name "${name}". Expected letters, digits, "_" and "-", such as "chart"`,
                );
            }
            for (const extension of ["", ".xml", "../../document.xml", "xml/"]) {
                expect(() => new PackagePart({ ...createChart().options, extension })).to.throw(
                    `Invalid package part extension "${extension}". Expected letters, digits, "_" and "-", such as "xml"`,
                );
            }
        });
    });

    describe("#addTo()", () => {
        it("should write the part, its content type, and a relationship to it from the document", async () => {
            const chart = createChart();
            const zip = await pack(new File({ sections: [{ children: [paragraphWith(chart)] }] }));

            expect(read(zip, "word/charts/chart1.xml")).to.equal('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace/>');
            expect(read(zip, "[Content_Types].xml")).to.contain(
                `<Override ContentType="${CHART_TYPE}" PartName="/word/charts/chart1.xml"/>`,
            );
            expect(read(zip, "word/_rels/document.xml.rels")).to.contain(
                `<Relationship Id="${chart.relationshipId}" Type="${CHART_RELATIONSHIP}" Target="charts/chart1.xml"/>`,
            );
            expect(read(zip, "word/document.xml")).to.contain(`<c:chart>${chart.relationshipId}</c:chart>`);
            // A part whose XML refers to nothing has no relationships part
            expect(zip.has("word/charts/_rels/chart1.xml.rels")).to.equal(false);
        });

        it("should write an image part in media/, numbered with docx's own images, so neither takes the other's name", async () => {
            const image = new PackagePart({
                folder: "media",
                name: "image",
                extension: "png",
                contentType: "image/png",
                relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                content: new Uint8Array([1]),
            });
            const zip = await pack(
                new File({
                    sections: [
                        {
                            children: [
                                paragraphWith(image),
                                new Paragraph({
                                    children: [
                                        new ImageRun({ type: "png", data: new Uint8Array([2]), transformation: { width: 1, height: 1 } }),
                                    ],
                                }),
                            ],
                        },
                    ],
                }),
            );

            // The part is added as its paragraph is written, before the image run's media is, so it takes the first number
            expect(zip.get("word/media/image1.png")).to.deep.equal(new Uint8Array([1]));
            expect(zip.get("word/media/image2.png")).to.deep.equal(new Uint8Array([2]));
            expect([...zip.keys()].filter((path) => path.startsWith("word/media/"))).to.have.length(2);
            expect(read(zip, "[Content_Types].xml")).to.contain('<Override ContentType="image/png" PartName="/word/media/image1.png"/>');
            expect(read(zip, "word/_rels/document.xml.rels")).to.contain('Target="media/image2.png"');
        });

        it("should number a document's images by type, in the order they are added, as the parts are", async () => {
            const imageRun = (type: "png" | "jpg", byte: number) =>
                new ImageRun({ type, data: new Uint8Array([byte]), transformation: { width: 1, height: 1 } });
            const zip = await pack(
                new File({
                    sections: [{ children: [new Paragraph({ children: [imageRun("png", 1), imageRun("jpg", 2), imageRun("png", 3)] })] }],
                }),
            );

            expect([...zip.keys()].filter((path) => path.startsWith("word/media/"))).to.deep.equal([
                "word/media/image1.png",
                "word/media/image1.jpg",
                "word/media/image2.png",
            ]);
            expect(zip.get("word/media/image1.png")).to.deep.equal(new Uint8Array([1]));
            expect(zip.get("word/media/image1.jpg")).to.deep.equal(new Uint8Array([2]));
            expect(zip.get("word/media/image2.png")).to.deep.equal(new Uint8Array([3]));
            const relationships = read(zip, "word/_rels/document.xml.rels");
            expect(relationships).to.contain('Target="media/image1.png"');
            expect(relationships).to.contain('Target="media/image1.jpg"');
            expect(relationships).to.contain('Target="media/image2.png"');
        });

        it("should relate a part as an OLE object, which isn't one of the relationship types", async () => {
            const oleObject = new PackagePart({
                folder: "embeddings",
                name: "oleObject",
                extension: "bin",
                contentType: "application/vnd.openxmlformats-officedocument.oleObject",
                relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject",
                content: new Uint8Array([1, 2, 3]),
            });
            const zip = await pack(new File({ sections: [{ children: [paragraphWith(oleObject)] }] }));

            expect(read(zip, "word/_rels/document.xml.rels")).to.contain(
                `<Relationship Id="${oleObject.relationshipId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject" Target="embeddings/oleObject1.bin"/>`,
            );
            expect(zip.get("word/embeddings/oleObject1.bin")).to.deep.equal(new Uint8Array([1, 2, 3]));
        });

        it("should give each part a relationship id of its own", () => {
            expect(createChart().relationshipId).to.match(/^rId/);
            expect(createChart().relationshipId).to.not.equal(createChart().relationshipId);
        });

        it("should number parts by folder and name, in the order they are added", async () => {
            const charts = [createChart(), createChart(), createChart()];
            const workbooks = [createWorkbook(), createWorkbook()];
            const zip = await pack(
                new File({
                    sections: [
                        {
                            headers: { default: new Header({ children: [paragraphWith(charts[2])] }) },
                            children: [paragraphWith(charts[0], workbooks[0], charts[1], workbooks[1])],
                        },
                    ],
                }),
            );
            const relationships = read(zip, "word/_rels/document.xml.rels");

            expect(relationships).to.contain(`Id="${charts[0].relationshipId}" Type="${CHART_RELATIONSHIP}" Target="charts/chart1.xml"`);
            expect(relationships).to.contain(`Id="${charts[1].relationshipId}" Type="${CHART_RELATIONSHIP}" Target="charts/chart2.xml"`);
            expect(relationships).to.contain(
                `Id="${workbooks[0].relationshipId}" Type="${PACKAGE_RELATIONSHIP}" Target="embeddings/Microsoft_Excel_Worksheet1.xlsx"`,
            );
            expect(relationships).to.contain(
                `Id="${workbooks[1].relationshipId}" Type="${PACKAGE_RELATIONSHIP}" Target="embeddings/Microsoft_Excel_Worksheet2.xlsx"`,
            );
            // The header is written after the document
            expect(read(zip, "word/_rels/header1.xml.rels")).to.contain(
                `Id="${charts[2].relationshipId}" Type="${CHART_RELATIONSHIP}" Target="charts/chart3.xml"`,
            );
            expect([...zip.keys()].filter((path) => /^word\/(charts|embeddings)\/[^/]+$/.test(path))).to.deep.equal([
                "word/charts/chart1.xml",
                "word/embeddings/Microsoft_Excel_Worksheet1.xlsx",
                "word/charts/chart2.xml",
                "word/embeddings/Microsoft_Excel_Worksheet2.xlsx",
                "word/charts/chart3.xml",
            ]);
        });

        it("should add a relationship from each part it is written in: the document, headers, footers, notes and comments", async () => {
            const chart = createChart();
            const zip = await pack(
                new File({
                    sections: [
                        {
                            // A header with no other relationships, whose relationships part would otherwise be empty
                            headers: { default: new Header({ children: [paragraphWith(chart)] }) },
                            footers: { default: new Footer({ children: [paragraphWith(chart)] }) },
                            children: [new Paragraph({ children: [new TextRun("Text"), new FootnoteReferenceRun(1)] })],
                        },
                    ],
                    footnotes: { 1: { children: [paragraphWith(chart)] } },
                    endnotes: { 1: { children: [paragraphWith(chart)] } },
                    comments: { children: [{ id: 0, children: [paragraphWith(chart)] }] },
                }),
            );

            for (const relationships of ["header1", "footer1", "footnotes", "endnotes", "comments"]) {
                expect(read(zip, `word/_rels/${relationships}.xml.rels`)).to.contain(
                    `<Relationship Id="${chart.relationshipId}" Type="${CHART_RELATIONSHIP}" Target="charts/chart1.xml"/>`,
                );
            }
            expect(read(zip, "word/_rels/document.xml.rels")).to.not.contain(chart.relationshipId);
            expect(zip.has("word/charts/chart2.xml")).to.equal(false);
            // The endnotes are written after the content types used to be, so the part's content type is written last
            expect(count(read(zip, "[Content_Types].xml"), "/word/charts/chart1.xml")).to.equal(1);
        });

        it("should add a part and its relationships once, however many times it is written, and when packed twice", async () => {
            const chart = createChart();
            const file = new File({
                sections: [
                    {
                        // Headers are formatted twice when a document is packed
                        headers: { default: new Header({ children: [paragraphWith(chart, chart)] }) },
                        children: [paragraphWith(chart), paragraphWith(chart)],
                    },
                ],
            });

            await pack(file);
            const zip = await pack(file);

            expect([...zip.keys()].filter((path) => path.startsWith("word/charts/"))).to.deep.equal(["word/charts/chart1.xml"]);
            expect(count(read(zip, "word/_rels/document.xml.rels"), chart.relationshipId)).to.equal(1);
            expect(count(read(zip, "word/_rels/header1.xml.rels"), chart.relationshipId)).to.equal(1);
            expect(count(read(zip, "[Content_Types].xml"), "/word/charts/chart1.xml")).to.equal(1);
        });

        it("should return the relationship's id, the part's own in each part of the first document it is written to", async () => {
            const chart = createChart();
            const ids: string[] = [];
            const file = new File({
                sections: [
                    {
                        headers: { default: new Header({ children: [paragraphWith(chart)] }) },
                        children: [new Paragraph({ children: [new IdRecordingRun(chart, ids)] }), paragraphWith(chart)],
                    },
                ],
            });

            await pack(file);
            const zip = await pack(file);

            expect(new Set(ids)).to.deep.equal(new Set([chart.relationshipId]));
            expect(read(zip, "word/_rels/document.xml.rels")).to.contain(`Id="${chart.relationshipId}"`);
            expect(read(zip, "word/_rels/header1.xml.rels")).to.contain(`Id="${chart.relationshipId}"`);
        });

        it("should relate a part by a new id in a package written after another, the same id in each of its parts", async () => {
            // A second patchDocument call on the first one's output has the relationships the first one wrote, so the
            // part's own id would be written twice there
            const chart = createChart();
            await pack(new File({ sections: [{ children: [paragraphWith(chart)] }] }));
            const ids: string[] = [];
            const zip = await pack(
                new File({
                    sections: [
                        {
                            headers: { default: new Header({ children: [new Paragraph({ children: [new IdRecordingRun(chart, ids)] })] }) },
                            children: [new Paragraph({ children: [new IdRecordingRun(chart, ids)] })],
                        },
                    ],
                }),
            );
            const [id] = ids;

            expect(id).to.match(/^rId/);
            expect(id).to.not.equal(chart.relationshipId);
            expect(new Set(ids)).to.deep.equal(new Set([id]));
            expect(read(zip, "word/document.xml")).to.contain(`<c:chart r:id="${id}"/>`);
            expect(read(zip, "word/_rels/document.xml.rels")).to.contain(
                `<Relationship Id="${id}" Type="${CHART_RELATIONSHIP}" Target="charts/chart1.xml"/>`,
            );
            expect(read(zip, "word/_rels/header1.xml.rels")).to.contain(
                `<Relationship Id="${id}" Type="${CHART_RELATIONSHIP}" Target="charts/chart1.xml"/>`,
            );
            expect(read(zip, "word/_rels/document.xml.rels")).to.not.contain(chart.relationshipId);
        });

        it("should add the parts a part's XML refers to, with relationships relative to its folder", async () => {
            const workbook = createWorkbook();
            // A part in the same folder, as Word's chart styles are
            const style = new PackagePart({
                folder: "charts",
                name: "style",
                extension: "xml",
                contentType: "application/vnd.ms-office.chartstyle+xml",
                relationshipType: CHART_RELATIONSHIP,
                content: new BuilderElement({ name: "cs:chartStyle" }),
            });
            const chart = createChart(
                new BuilderElement({ name: "c:chartSpace", children: [new PartReference(workbook), new PartReference(style)] }),
            );
            const file = new File({ sections: [{ children: [paragraphWith(chart)] }] });

            await pack(file);
            const zip = await pack(file);
            const relationships = read(zip, "word/charts/_rels/chart1.xml.rels");

            expect(relationships).to.equal(
                `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
                    `<Relationship Id="${workbook.relationshipId}" Type="${PACKAGE_RELATIONSHIP}" Target="../embeddings/Microsoft_Excel_Worksheet1.xlsx"/>` +
                    `<Relationship Id="${style.relationshipId}" Type="${CHART_RELATIONSHIP}" Target="style1.xml"/></Relationships>`,
            );
            expect(read(zip, "word/_rels/document.xml.rels")).to.not.contain(workbook.relationshipId);
            expect(read(zip, "[Content_Types].xml")).to.contain(
                '<Override ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" PartName="/word/embeddings/Microsoft_Excel_Worksheet1.xlsx"/>',
            );
            expect(zip.get("word/embeddings/Microsoft_Excel_Worksheet1.xlsx")).to.deep.equal(new Uint8Array([1, 2, 3]));
            expect(read(zip, "word/charts/style1.xml")).to.contain("<cs:chartStyle/>");
        });

        it("should zip the files of an embedded package, formatting their XML", async () => {
            const workbook = createWorkbook({
                files: [
                    {
                        path: "xl/workbook.xml",
                        content: new BuilderElement({ name: "workbook", children: [new BuilderElement({ name: "sheets" })] }),
                    },
                    { path: "xl/media/image1.png", content: new Uint8Array([4, 5]) },
                ],
            });
            const zip = await pack(new File({ sections: [{ children: [paragraphWith(workbook)] }] }));
            const embedded = unzip(zip.get("word/embeddings/Microsoft_Excel_Worksheet1.xlsx")!);

            expect(textOf(embedded, "xl/workbook.xml")).to.equal(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook><sheets/></workbook>',
            );
            expect(embedded.get("xl/media/image1.png")).to.deep.equal(new Uint8Array([4, 5]));
        });

        it("should prettify a part's XML as the document's", async () => {
            const chart = createChart(new BuilderElement({ name: "c:chartSpace", children: [new BuilderElement({ name: "c:chart" })] }));
            const zip = unzip(await Packer.toBuffer(new File({ sections: [{ children: [paragraphWith(chart)] }] }), true));

            expect(read(zip, "word/charts/chart1.xml")).to.equal(
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<c:chartSpace>\n  <c:chart/>\n</c:chartSpace>',
            );
        });
    });
});

describe("PackageParts", () => {
    describe("#add()", () => {
        it("should give a new part the lowest number that no part of the package has", () => {
            const parts = new PackageParts(
                { addOverride: () => undefined },
                new Set(["charts/chart1.xml", "charts/chart3.xml", "charts/colors7.xml", "charts/_rels/chart9.xml.rels", "document.xml"]),
            );

            expect(parts.add(createChart())).to.equal("charts/chart2.xml");
            expect(parts.add(createChart())).to.equal("charts/chart4.xml");
            expect(parts.add(createWorkbook())).to.equal("embeddings/Microsoft_Excel_Worksheet1.xlsx");
        });
    });

    describe("#takePath()", () => {
        it("should number each folder, name and extension on its own, whatever their case", () => {
            const parts = new PackageParts({ addOverride: () => undefined }, new Set(["media/Image2.PNG"]));

            expect(parts.takePath("media", "image", "png")).to.equal("media/image1.png");
            expect(parts.takePath("media", "image", "jpg")).to.equal("media/image1.jpg");
            expect(parts.takePath("media", "IMAGE", "png")).to.equal("media/IMAGE3.png");
            expect(parts.takePath("media", "image", "png")).to.equal("media/image4.png");
            expect(parts.takePath("charts", "image", "png")).to.equal("charts/image1.png");
        });

        it("should not search all the numbers it has given out for each new path", () => {
            const parts = new PackageParts({ addOverride: () => undefined });
            const pathCount = 10000;
            const paths = Array.from({ length: pathCount }, () => parts.takePath("media", "image", "png"));

            expect(new Set(paths).size).to.equal(pathCount);
            expect(paths[pathCount - 1]).to.equal(`media/image${pathCount}.png`);
        });
    });
});
