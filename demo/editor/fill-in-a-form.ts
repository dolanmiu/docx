// Read a form, find the cell next to each label, and fill it in

import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, WidthType } from "docx";
import { type DocumentEdit, editDocument, readDocument } from "docx/editor";

// The form to fill in. It can be any .docx, such as one saved from Word, and needs no placeholders
const form = await Packer.toBuffer(
    new Document({
        sections: [
            {
                children: [
                    new Paragraph({ text: "Expense Claim", heading: HeadingLevel.HEADING_1 }),
                    new Table({
                        width: { size: 100, type: WidthType.PERCENTAGE },
                        rows: ["Name", "Department", "Amount"].map(
                            (label) =>
                                new TableRow({
                                    children: [label, ""].map((text) => new TableCell({ children: [new Paragraph(text)] })),
                                }),
                        ),
                    }),
                ],
            },
        ],
    }),
);

const answers = new Map([
    ["Name", "Jane Doe"],
    ["Department", "Research"],
    ["Amount", "£125.40"],
]);

const { blocks } = await readDocument(form);
const edits = blocks.flatMap((block): readonly DocumentEdit[] =>
    block.type === "paragraph"
        ? []
        : block.rows.flatMap(({ cells: [label, value] }) => {
              const [labelText] = label.blocks;
              const answer = labelText.type === "paragraph" ? answers.get(labelText.text) : undefined;
              // Without find, the text is all of the paragraph's, so an empty one can be filled in
              return answer === undefined ? [] : [{ type: "replaceText", at: value.blocks[0].at, replacement: answer }];
          }),
);

fs.writeFileSync("My Document.docx", await editDocument({ outputType: "nodebuffer", data: form, edits }));
