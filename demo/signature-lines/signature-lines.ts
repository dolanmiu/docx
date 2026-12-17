// Signature lines, ready for the people named on them to sign the document with a digital signature

import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, WidthType } from "docx";
import { SignatureLine } from "docx/signature-lines";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({ text: "Service agreement", heading: HeadingLevel.HEADING_1 }),
                new Paragraph("The parties agree to the terms above, and sign below."),
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [
                        new TableRow({
                            children: [
                                new TableCell({
                                    children: [
                                        new Paragraph({
                                            children: [
                                                new SignatureLine({
                                                    signer: "Jane Doe",
                                                    signerTitle: "Chief Executive Officer",
                                                    signerEmail: "jane@example.com",
                                                }),
                                            ],
                                        }),
                                    ],
                                }),
                                new TableCell({
                                    children: [
                                        new Paragraph({
                                            children: [
                                                new SignatureLine({
                                                    signer: "John Smith",
                                                    signerTitle: "Head of Operations",
                                                    showSignDate: false,
                                                    allowComments: true,
                                                }),
                                            ],
                                        }),
                                    ],
                                }),
                            ],
                        }),
                    ],
                }),
                new Paragraph("Witnessed by:"),
                new Paragraph({ children: [new SignatureLine()] }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
