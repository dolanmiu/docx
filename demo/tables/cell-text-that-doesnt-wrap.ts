// Example of a table cell whose text stays on one line, with Word's "Wrap text" cell option turned off

import * as fs from "fs";
import { Document, Packer, Paragraph, Table, TableCell, TableRow } from "docx";

const notes = "Ships in two to three working days. Returns are free within thirty days of delivery, as long as the kettle is unused.";

const row = (item: string, description: string, wrapText: boolean) =>
    new TableRow({
        children: [
            new TableCell({ children: [new Paragraph(item)] }),
            new TableCell({ children: [new Paragraph(description)], wrapText }),
            new TableCell({ children: [new Paragraph(notes)] }),
        ],
    });

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph("The description wraps, as a cell's text does unless it says otherwise:"),
                new Table({ rows: [row("K-17", "Deluxe stainless steel kettle, 1.7 litres", true)] }),
                new Paragraph("The description doesn't wrap, so Word widens its column and wraps the notes more:"),
                new Table({ rows: [row("K-17", "Deluxe stainless steel kettle, 1.7 litres", false)] }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
