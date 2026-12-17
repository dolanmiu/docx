// Example of how to print a document's pages with mirrored margins, two to a sheet, or folded as a booklet, as Word's
// Page Setup does under Margins > Pages > Multiple pages

import * as fs from "fs";
import { Document, MultiplePagesType, Packer, PageBreak, Paragraph, TextRun, convertInchesToTwip } from "docx";

const doc = new Document({
    // Pages printed on both sides of the paper, facing each other: the wider inside margin and the gutter are on the left of
    // odd pages and on the right of even ones
    multiplePages: { type: MultiplePagesType.MIRROR_MARGINS },
    sections: [
        {
            properties: {
                page: {
                    margin: {
                        // The inside margin, next to the binding
                        left: convertInchesToTwip(1.25),
                        // The outside margin
                        right: convertInchesToTwip(0.75),
                        gutter: convertInchesToTwip(0.5),
                    },
                },
            },
            children: [
                new Paragraph({ children: [new TextRun("Page 1: a right-hand page, with its gutter and inside margin on the left.")] }),
                new Paragraph({ children: [new PageBreak()] }),
                new Paragraph({ children: [new TextRun("Page 2: a left-hand page, with its gutter and inside margin on the right.")] }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
