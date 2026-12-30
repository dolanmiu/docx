// What people move and resize in an editor stays where they put it, at the size they gave it: CKEditor 5's tables on
// either side of the page (#4108), with the columns they dragged (#4113) and images they resized (#4112) and aligned
// (#4111), TinyMCE's tables, and Word's tables and the lines and boxes around its paragraphs (#4038). See
// docs/usage/html.md.

import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import { htmlToContent } from "docx/html";

const ckeditor = `
<p>A table on the right of the page, 60% as wide as it, with columns of 50%, 30% and 20%:</p>
<figure class="table" style="float:right;width:60%;">
    <table class="ck-table-resized">
        <colgroup><col style="width:50%;"><col style="width:30%;"><col style="width:20%;"></colgroup>
        <thead><tr><th>Item</th><th>Colour</th><th>Left</th></tr></thead>
        <tbody>
            <tr><td>Reading lamp</td><td>Green</td><td>12</td></tr>
            <tr><td>Desk</td><td>Oak</td><td>3</td></tr>
        </tbody>
    </table>
</figure>
<p>A picture made half as wide as the page, and one made 25% as wide, on the right:</p>
<figure class="image image_resized" style="width:50%;"><img style="aspect-ratio:1000/600;" src="cat.jpg" alt="A cat" width="1000" height="600"></figure>
<figure class="image image-style-block-align-right image_resized" style="width:25%;"><img src="dog.png" alt="A dog"></figure>
<p>In a line, <img class="image_resized" style="width:10%;" src="logo.png" alt="The logo" width="120" height="40"> keeps its shape.</p>
`;

const tinymce = `
<p>A table on the right, whose first column was dragged to be wider:</p>
<table style="border-collapse: collapse; width: 50%; float: right;" border="1">
    <colgroup><col style="width: 70%;"><col style="width: 30%;"></colgroup>
    <tbody>
        <tr><td>Reading lamp</td><td>12</td></tr>
        <tr><td>Desk</td><td>3</td></tr>
    </tbody>
</table>
<p>A table in the middle:</p>
<table style="border-collapse: collapse; width: 40%; margin-left: auto; margin-right: auto; border-color: #4472c4;" border="1">
    <tbody><tr><td>Total</td><td>15</td></tr></tbody>
</table>
`;

const word = `
<div style='border:none;border-bottom:solid windowtext 1.0pt;padding:0in 0in 1.0pt 0in'>
    <p class=MsoNormal style='border:none;padding:0in'>A paragraph with a line below it, in Word's automatic colour</p>
</div>
<p class=MsoNormal>&nbsp;</p>
<div style='border:solid windowtext 1.5pt;padding:4.0pt 4.0pt 4.0pt 4.0pt;background:#FFF2CC'>
    <p class=MsoNormal style='border:none;padding:0in'>A paragraph in a box</p>
</div>
<p class=MsoNormal>&nbsp;</p>
<table class=MsoTableGrid border=1 cellspacing=0 cellpadding=0 align=right style='border-collapse:collapse;border:none;margin-left:6.75pt;margin-right:6.75pt'>
    <tr>
        <td width=160 valign=top style='width:120.0pt;border:solid windowtext 1.0pt;padding:0in 5.4pt 0in 5.4pt'><p class=MsoNormal>Reading lamp</p></td>
        <td width=80 valign=top style='width:60.0pt;border:solid windowtext 1.0pt;border-left:none;padding:0in 5.4pt 0in 5.4pt'><p class=MsoNormal>12</p></td>
    </tr>
</table>
`;

const images = {
    "logo.png": fs.readFileSync("./demo/assets/html/logo.png"),
    "dog.png": fs.readFileSync("./demo/assets/images/dog.png"),
    "cat.jpg": fs.readFileSync("./demo/assets/images/cat.jpg"),
};

const heading = (text: string): Paragraph => new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } });

const doc = new Document({
    sections: [
        {
            children: [
                heading("From CKEditor 5"),
                ...htmlToContent(ckeditor, { images }),
                heading("From TinyMCE"),
                ...htmlToContent(tinymce),
                heading("From Word"),
                ...htmlToContent(word),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
