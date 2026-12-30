// The page of an event, laid out with flex and grid containers. Word has neither, so each of their items that has text is
// a paragraph of its own, with its links kept (#4056), while a picture, a checkbox or a badge stays in line with the text
// beside it. An item keeps the line through its container (#4103), a badge in underlined text isn't underlined (#4092),
// and an empty block ends the line (#4096). See docs/usage/html.md.

import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1, h2 { margin: 0 }
    h2 { margin-top: 16pt }
    p { margin-bottom: 6pt }
    header, .tickets, nav { display: flex; justify-content: space-between; gap: 1rem }
    header { color: #595959 }
    .talks { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem }
    .talk { margin-top: 8pt; border-left: 3px solid #4472c4; padding-left: 8pt }
    .when { color: #595959; font-size: 9pt }
    .speaker, .check { display: flex; align-items: center; gap: .5rem }
    .badge { display: inline-block; background: #70ad47; color: white; font-weight: bold }
    .sold-out { text-decoration: line-through; color: #7f7f7f }
    .wrapper { display: contents }
    .gap { height: 4px }
</style>

<h1>Baking Day</h1>
<header><span>Saturday 13 March 2027</span><span>The Old Mill, Bristol</span></header>

<h2>Talks</h2>
<section class="talks">
    <div class="talk">
        <span class="when">10:00</span><div class="gap"></div><b>How bread rises</b>
        <div class="speaker"><img src="dog.png" alt="" width="32"> <span>Ada Baker</span></div>
    </div>
    <div class="talk">
        <span class="when">11:30</span><div class="gap"></div><u><b>Baking without an oven</b> <span class="badge"> New </span></u>
        <div class="speaker"><img src="cat.jpg" alt="" width="32"> <span>Grace Miller</span></div>
    </div>
    <div class="talk">
        <span class="when">14:00</span><div class="gap"></div><b>A cake for a hundred people</b>
        <div class="speaker"><img src="dog.png" alt="" width="32"> <span>Alan Cook</span></div>
    </div>
</section>

<h2>Tickets</h2>
<div class="tickets sold-out">
    <span class="wrapper"><span style="display: inline-block">Early tickets, £20</span><span>Sold out in January</span></span>
</div>
<div class="tickets"><b>Tickets, £30</b><span>With lunch, and bread to take home</span></div>

<h2>What to bring</h2>
<label class="check"><input type="checkbox" checked> <span>An apron</span></label>
<label class="check"><input type="checkbox"> <span>A box for what you bake</span></label>

<h2>More</h2>
<nav>
    <a href="https://example.com/tickets">Buy a ticket</a>
    <a href="https://example.com/travel">How to get there</a>
    <a href="mailto:hello@example.com">Ask us something</a>
</nav>
`;

const images = {
    "dog.png": fs.readFileSync("./demo/assets/images/dog.png"),
    "cat.jpg": fs.readFileSync("./demo/assets/images/cat.jpg"),
};

const doc = new Document({
    sections: [{ children: htmlToContent(html, { images }) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
