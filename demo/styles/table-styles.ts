// Table styles defined in JavaScript, which tables take by their id

import * as fs from "fs";
import { BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow } from "docx";

const border = { style: BorderStyle.SINGLE, size: 4, color: "auto" };

const row = (...texts: readonly string[]): TableRow =>
    new TableRow({ children: texts.map((text) => new TableCell({ children: [new Paragraph(text)] })) });

const doc = new Document({
    styles: {
        tableStyles: [
            {
                // Word's own Table Grid: thin single lines all round and between the cells
                id: "TableGrid",
                name: "Table Grid",
                // Normal Table gives the cells the margins Word gives the tables it makes
                basedOn: "TableNormal",
                uiPriority: 39,
                paragraph: { spacing: { after: 0 } },
                table: {
                    borders: {
                        top: border,
                        left: border,
                        bottom: border,
                        right: border,
                        insideHorizontal: border,
                        insideVertical: border,
                    },
                },
            },
            {
                // Table Grid's borders, with shading, wider cell margins and blue text
                id: "ShadedGrid",
                name: "Shaded Grid",
                basedOn: "TableGrid",
                run: { color: "1F4E79" },
                table: {
                    shading: { fill: "D9E2F3" },
                    margins: { top: 60, bottom: 60, left: 180, right: 180 },
                },
            },
            {
                // A dark header row, shading behind every other row, and a double line above the last row
                id: "Banded",
                name: "Banded",
                basedOn: "TableGrid",
                conditionalFormats: {
                    firstRow: { run: { bold: true, color: "FFFFFF" }, cell: { shading: { fill: "1F4E79" }, verticalAlign: "center" } },
                    lastRow: { run: { bold: true }, cell: { borders: { top: { style: BorderStyle.DOUBLE, size: 4, color: "auto" } } } },
                    evenRows: { cell: { shading: { fill: "D9E2F3" } } },
                },
            },
        ],
    },
    sections: [
        {
            children: [
                new Paragraph("A table in the Table Grid style:"),
                new Table({ style: "TableGrid", rows: [row("Fruit", "Price"), row("Apple", "£1.00"), row("Pear", "£1.20")] }),
                new Paragraph(""),
                new Paragraph("A table in the Shaded Grid style, which is based on Table Grid:"),
                new Table({ style: "ShadedGrid", rows: [row("Vegetable", "Price"), row("Carrot", "£0.40"), row("Leek", "£0.90")] }),
                new Paragraph(""),
                new Paragraph("A table in the Banded style, whose first, last and even rows have their own formatting:"),
                new Table({
                    style: "Banded",
                    tableLook: { firstRow: true, lastRow: true },
                    rows: [
                        row("Fruit", "Price"),
                        row("Apple", "£1.00"),
                        row("Pear", "£1.20"),
                        row("Plum", "£0.80"),
                        row("Fig", "£0.50"),
                        row("Total", "£3.50"),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
