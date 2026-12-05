// Patch a wide table onto landscape pages in a portrait template, with no section breaks in the template

import * as fs from "fs";
import {
    AlignmentType,
    Document,
    Footer,
    Header,
    HeadingLevel,
    Packer,
    PageNumber,
    PageOrientation,
    Paragraph,
    patchDocument,
    PatchType,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
} from "docx";

// The template, made here as it would be in Word: Letter pages with a header, numbered pages, and a placeholder for the
// report's body
const template = new Document({
    sections: [
        {
            properties: { page: { size: { width: 12240, height: 15840 }, margin: { left: 1080, right: 1080 } } },
            headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, text: "Quarterly report" })] }) },
            footers: {
                default: new Footer({
                    children: [
                        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT] })] }),
                    ],
                }),
            },
            children: [
                new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Quarterly report" }),
                new Paragraph("{{body}}"),
                new Paragraph({ spacing: { before: 240 }, text: "Signed off by the board." }),
            ],
        },
    ],
});

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const sales: Record<string, readonly number[]> = {
    North: [120, 132, 101, 134, 90, 230, 210, 182, 191, 234, 290, 330],
    South: [220, 182, 191, 234, 290, 330, 310, 123, 442, 321, 90, 230],
    East: [150, 232, 201, 154, 190, 330, 410, 132, 101, 134, 90, 230],
};

const cell = (text: string, header = false) =>
    new TableCell({
        shading: header ? { type: ShadingType.CLEAR, fill: "1F4E79" } : undefined,
        children: [
            new Paragraph({
                alignment: header ? AlignmentType.CENTER : AlignmentType.RIGHT,
                children: [new TextRun({ text, bold: header, color: header ? "FFFFFF" : undefined })],
            }),
        ],
    });

// Thirteen columns, too wide for a portrait page
const wideTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
        new TableRow({ tableHeader: true, children: [cell("Region", true), ...months.map((month) => cell(month, true))] }),
        ...Object.entries(sales).map(
            ([region, values]) => new TableRow({ children: [cell(region), ...values.map((value) => cell(String(value)))] }),
        ),
    ],
});

Packer.toBuffer(template)
    .then((data) =>
        patchDocument({
            outputType: "nodebuffer",
            data,
            patches: {
                body: {
                    type: PatchType.SECTIONS,
                    sections: [
                        // Without properties, it carries on the template's portrait pages
                        { children: [new Paragraph("Sales were up in every region. The figures by month follow.")] },
                        // The template's pages, turned: its margins, header and footer are kept
                        {
                            properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } },
                            children: [new Paragraph({ heading: HeadingLevel.HEADING_2, text: "Sales by month" }), wideTable],
                        },
                        { children: [new Paragraph("Back on portrait pages, the outlook for next quarter.")] },
                    ],
                },
            },
        }),
    )
    .then((doc) => {
        fs.writeFileSync("My Document.docx", doc);
    });
