// Numbered headings from the styles.xml and numbering.xml of a document made in Word

import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph } from "docx";

const doc = new Document({
    // Its Heading 1 to Heading 3 styles are numbered 1, 1.1 and 1.1.1, in a list of its numbering.xml
    externalStyles: fs.readFileSync("./demo/assets/numbered-headings/styles.xml", "utf-8"),
    externalNumbering: fs.readFileSync("./demo/assets/numbered-headings/numbering.xml", "utf-8"),
    sections: [
        {
            children: [
                new Paragraph({ text: "Introduction", heading: HeadingLevel.HEADING_1 }),
                new Paragraph({ text: "Background", heading: HeadingLevel.HEADING_2 }),
                new Paragraph("Some normal text"),
                new Paragraph({ text: "Scope", heading: HeadingLevel.HEADING_2 }),
                new Paragraph({ text: "A bullet point, in a list of its own", bullet: { level: 0 } }),
                new Paragraph({ text: "Method", heading: HeadingLevel.HEADING_1 }),
                new Paragraph({ text: "Sampling", heading: HeadingLevel.HEADING_2 }),
                new Paragraph({ text: "Details", heading: HeadingLevel.HEADING_3 }),
                new Paragraph({ text: "Results", heading: HeadingLevel.HEADING_1 }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
