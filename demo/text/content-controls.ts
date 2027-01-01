// A form to fill in, with a content control of each type, and one around a paragraph and a table
import * as fs from "fs";
import {
    BlockContentControl,
    ContentControl,
    ContentControlLock,
    Document,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
} from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Name: "),
                        new ContentControl({
                            type: "text",
                            alias: "Name",
                            tag: "customer-name",
                            showingPlaceholder: true,
                            children: [new TextRun("Enter your name")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Date: "),
                        new ContentControl({
                            type: "date",
                            date: new Date("2024-01-15"),
                            dateFormat: "yyyy-MM-dd",
                            language: "en-US",
                            children: [new TextRun("2024-01-15")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Size: "),
                        new ContentControl({
                            type: "dropDownList",
                            items: [
                                { text: "Small", value: "S" },
                                { text: "Large", value: "L" },
                            ],
                            children: [new TextRun("Large")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Color, one of these or another: "),
                        new ContentControl({
                            type: "comboBox",
                            items: [{ text: "Red" }, { text: "Blue" }],
                            children: [new TextRun("Green")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Notes: "),
                        new ContentControl({
                            type: "richText",
                            children: [new TextRun("Text with "), new TextRun({ text: "formatting", bold: true })],
                        }),
                    ],
                }),
                new BlockContentControl({
                    alias: "Terms",
                    lock: ContentControlLock.CONTROL_AND_CONTENT,
                    children: [
                        new Paragraph("These terms can't be edited or deleted."),
                        new Table({
                            rows: [
                                new TableRow({
                                    children: [
                                        new TableCell({ children: [new Paragraph("Payment")] }),
                                        new TableCell({ children: [new Paragraph("30 days")] }),
                                    ],
                                }),
                                new TableRow({
                                    children: [
                                        new TableCell({ children: [new Paragraph("Warranty")] }),
                                        new TableCell({ children: [new Paragraph("1 year")] }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
