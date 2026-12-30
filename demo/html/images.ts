// HTML's images as Word's, given by a function: sized by the width of the box they are in (#4112), placed by their
// margins when they are blocks, whatever the alignment of the text around them (#4111), with text around those that
// float, and left out when they are hidden (#4091). An SVG has a PNG for where Word can't show it. See
// docs/usage/html.md.

import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    p { margin-bottom: 6pt }
    img { display: block }
    .card { max-width: 260px }
    .card img { width: 100% }
    .center { margin: 0 auto }
    .right { margin-left: auto }
    .inline { display: inline; height: 1.5em }
    .draft { visibility: hidden }
</style>

<h1>The animals of the shop</h1>
<img src="images/dog.png" alt="A dog" style="float: right; width: 160px; margin: 0 0 8px 12px">
<p>This dog floats on the right, and the text flows around it, as it does in a browser. Its picture is 160 pixels wide, and
its height follows from its own shape. The margin on its left keeps the text away from it.</p>
<p>A picture that floats is held by the paragraph it is in, so it moves with that paragraph when text is added above it in Word.
It can be dragged somewhere else too, and the text makes room for it there.</p>
<p>Pictures in a line, such as <img class="inline" src="images/linux.svg" alt="A penguin"> this one, are as tall as the
text's size says.</p>

<h2>As wide as their box</h2>
<div class="card">
    <img src="images/cat.jpg" alt="A cat">
    <p>The cat's picture fills a card that is 260 pixels wide.</p>
</div>
<table border="1" style="border-collapse: collapse">
    <tr>
        <td width="200"><img src="images/dog.png" alt="A dog" width="100%"></td>
        <td width="100"><img src="images/dog.png" alt="A smaller dog" width="100%"></td>
        <td width="200"><img src="images/dog.png" alt="A dog half as wide as its cell" style="width: 50%"></td>
    </tr>
</table>

<h2>Placed by their margins</h2>
<div style="text-align: center">
    <p>This text is centred. The logos are blocks, so their margins place them:</p>
    <img src="logo.png" alt="The logo on the left">
    <img class="center" src="logo.png" alt="The logo in the middle">
    <img class="right" src="logo.png" alt="The logo on the right">
</div>
<div class="draft"><img src="images/cat.jpg" alt="A picture that isn't ready">Hidden, so it isn't in the document.</div>

<h2>Drawn in the HTML</h2>
<svg width="200" height="60" viewBox="0 0 200 60" role="img" aria-label="Three bars">
    <rect x="0" y="30" width="50" height="30" fill="#4472c4" />
    <rect x="60" y="15" width="50" height="45" fill="#ed7d31" />
    <rect x="120" y="0" width="50" height="60" fill="#70ad47" />
</svg>
`;

// Only the images the HTML may have: reading any path that it names would let it have any file
const FILES: Readonly<Record<string, string>> = {
    "logo.png": "./demo/assets/html/logo.png",
    "images/cat.jpg": "./demo/assets/images/cat.jpg",
    "images/dog.png": "./demo/assets/images/dog.png",
};

const doc = new Document({
    sections: [
        {
            children: htmlToContent(html, {
                images: (source) => {
                    if (source === "images/linux.svg") {
                        return {
                            data: fs.readFileSync("./demo/assets/images/linux-svg.svg"),
                            fallback: fs.readFileSync("./demo/assets/images/linux-png.png"),
                        };
                    }

                    return Object.hasOwn(FILES, source) ? fs.readFileSync(FILES[source]) : undefined;
                },
            }),
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
