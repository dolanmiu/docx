// Footnotes and endnotes with tables: a note's children can be tables as well as paragraphs. A note's number starts its
// first paragraph, or, when the note starts with a table, is in a paragraph of its own before it. See
// docs/usage/footnotes.md.

import * as fs from "fs";
import { Document, EndnoteReferenceRun, FootnoteReferenceRun, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";

const tableOf = (rows: readonly (readonly string[])[]): Table =>
    new Table({
        rows: rows.map((cells) => new TableRow({ children: cells.map((text) => new TableCell({ children: [new Paragraph(text)] })) })),
    });

const doc = new Document({
    footnotes: {
        // Starts with a table, so its number is in a paragraph of its own above the table
        1: {
            children: [
                tableOf([
                    ["Quarter", "Sales"],
                    ["Q1", "120"],
                    ["Q2", "134"],
                ]),
                new Paragraph("From the quarterly figures."),
            ],
        },
        // Starts with a paragraph, which its number starts
        2: {
            children: [
                new Paragraph("The costs, by year:"),
                tableOf([
                    ["2025", "80"],
                    ["2026", "72"],
                ]),
            ],
        },
    },
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Sales were up 12%"),
                        new FootnoteReferenceRun(1),
                        new TextRun(", and costs fell"),
                        new FootnoteReferenceRun(2),
                        new TextRun("."),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("The method is described elsewhere"),
                        new EndnoteReferenceRun({
                            children: [
                                tableOf([
                                    ["Step", "Year"],
                                    ["Survey", "2025"],
                                    ["Analysis", "2026"],
                                ]),
                            ],
                        }),
                        new TextRun("."),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
