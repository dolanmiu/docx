// Edit an existing document: replace text, insert and remove paragraphs and rows of a table, and put a comment on text

import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun } from "docx";
import { editDocument, readDocument } from "docx/editor";

const row = (...texts: readonly string[]) =>
    new TableRow({ children: texts.map((text) => new TableCell({ children: [new Paragraph(text)] })) });

// The document to edit. It can be any .docx, such as a contract saved from Word
const contract = await Packer.toBuffer(
    new Document({
        sections: [
            {
                children: [
                    new Paragraph({ text: "Services Agreement", heading: HeadingLevel.HEADING_1 }),
                    new Paragraph({
                        children: [
                            new TextRun("The "),
                            new TextRun({ text: "Client", bold: true }),
                            new TextRun(" shall pay each invoice within "),
                            new TextRun({ text: "30 days", bold: true }),
                            new TextRun(" of receiving it."),
                        ],
                    }),
                    new Paragraph("The fees are capped at the total of the table below."),
                    new Paragraph("This clause is no longer needed."),
                    new Table({ rows: [row("Work", "Fee"), row("Design", "£4,000"), row("Build", "£9,000")] }),
                ],
            },
        ],
    }),
);

// Each paragraph, table, row and cell has an address, such as "p2" or "t1.r3", to edit it at
const { blocks } = await readDocument(contract);
console.log(JSON.stringify(blocks, undefined, 2));

const edited = await editDocument({
    outputType: "nodebuffer",
    data: contract,
    edits: [
        // Only "30" changes, so the words around it keep their formatting
        { type: "replaceText", at: "p2", find: "within 30 days", replacement: "within 60 days" },
        { type: "insertAfter", at: "p2", children: [new Paragraph("Late payments bear interest at 4% a year.")] },
        {
            type: "comment",
            at: "p3",
            find: "capped",
            author: "Jane Doe",
            initials: "JD",
            children: [new Paragraph("Does the cap include expenses?")],
        },
        // An address is always the one the document was read with, so this is still the fourth paragraph
        { type: "remove", at: "p4" },
        { type: "insertAfter", at: "t1.r3", children: [row("Testing", "£2,000")] },
    ],
});

fs.writeFileSync("My Document.docx", edited);
