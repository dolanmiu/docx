// Put comments on text in an existing document, which needs no placeholders for them

import * as fs from "fs";
import { Paragraph, patchDocument, PatchType, TextRun } from "docx";

patchDocument({
    outputType: "nodebuffer",
    data: fs.readFileSync("demo/assets/simple-template.docx"),
    patches: {
        name: {
            type: PatchType.PARAGRAPH,
            children: [new TextRun("John Doe")],
        },
    },
    comments: [
        // Text the document already has
        {
            text: "Hello World",
            author: "Jane Doe",
            initials: "JD",
            children: [new Paragraph("Could the title say what the letter is about?")],
        },
        // Text a patch inserted, as the comments are put on the text once the patches are in
        {
            text: "John Doe",
            author: "Jane Doe",
            initials: "JD",
            children: [
                new Paragraph({
                    children: [new TextRun({ text: "Check the spelling ", bold: true }), new TextRun("against the order form.")],
                }),
            ],
        },
    ],
}).then((doc) => {
    fs.writeFileSync("My Document.docx", doc);
});
