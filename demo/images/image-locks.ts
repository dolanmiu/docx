// Locked images: a logo that can't be selected, so it can't be dragged out of place, and a picture whose handles
// won't resize or rotate it, and which can't be cropped. See docs/usage/images.md.

import * as fs from "fs";
import {
    Document,
    HorizontalPositionAlign,
    HorizontalPositionRelativeFrom,
    ImageRun,
    Packer,
    Paragraph,
    TextRun,
    VerticalPositionAlign,
    VerticalPositionRelativeFrom,
} from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new ImageRun({
                            type: "png",
                            data: fs.readFileSync("./demo/assets/images/linux-png.png"),
                            transformation: { width: 80, height: 96 },
                            altText: { name: "Logo", description: "The company logo", title: "Logo" },
                            floating: {
                                horizontalPosition: {
                                    relative: HorizontalPositionRelativeFrom.MARGIN,
                                    align: HorizontalPositionAlign.RIGHT,
                                },
                                verticalPosition: {
                                    relative: VerticalPositionRelativeFrom.MARGIN,
                                    align: VerticalPositionAlign.TOP,
                                },
                                lockAnchor: true,
                            },
                            locks: { selection: true },
                        }),
                        new TextRun("The logo in the top right can't be selected, so it can't be dragged, resized or formatted."),
                    ],
                }),
                new Paragraph({
                    children: [
                        new ImageRun({
                            type: "jpg",
                            data: fs.readFileSync("./demo/assets/images/cat.jpg"),
                            transformation: { width: 300, height: 200 },
                            altText: { name: "Cat", description: "A cat", title: "Cat" },
                            locks: { size: true, rotation: true, cropping: true },
                        }),
                    ],
                }),
                new Paragraph("The cat can be selected and moved, but its handles won't resize or rotate it, and it can't be cropped."),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
