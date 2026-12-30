// An article styled with CSS of many kinds: underlines with a thickness and slanted text (#4030), borders on the
// logical sides (#4031) and in ems (#4016), sizes worked out with calc() (#4051), also in the font shorthand (#4067),
// kept spaces and new lines (#4104), a badge that isn't underlined with the text it is in (#4092), parts that are
// hidden (#4091), and custom properties. See docs/usage/html.md.

// cspell:ignore speling
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    :root { --accent: hsl(217 60% 40%); --gap: 6pt }
    article { font: 11pt / 1.4 Georgia, serif; color: #262626 }
    h1 { font: bold calc(44pt / 2) / 1.2 Arial, sans-serif; color: var(--accent) }
    h2 { font: bold 14pt Arial, sans-serif; color: var(--accent); border-block-end: 1px solid var(--accent) }
    p, h1 { margin: 0 0 6pt }
    h2 { margin: 14pt 0 6pt }
    .lead { font-size: calc(11pt + 3pt); font-style: oblique 14deg; color: rgb(89 89 89) }
    .key { text-decoration: underline 2px #c00000 }
    .wavy { text-decoration: underline wavy red }
    .badge { display: inline-block; background: var(--accent); color: white; font: bold 9pt Arial, sans-serif }
    .note { border-inline-start: .25em solid var(--accent); background: #eef3fb; padding: var(--gap) calc((4pt * 6) / 2) }
    .rules { border-block: 1.5pt solid #7f7f7f; text-align: center; font-variant: small-caps; letter-spacing: 1pt }
    .indented { margin-left: calc(10pt * (2 + 1)); text-indent: var(--first-line, 1.5em); text-align: justify }
    .poem { white-space-collapse: preserve; font-family: "Courier New", monospace }
    .todo { visibility: hidden }
</style>
<article>
    <h1>How bread rises</h1>
    <p class="lead">Flour, water, salt and yeast: four things, and a little time.</p>
    <p>The yeast feeds on the sugar in the flour, and gives off <span class="key">carbon dioxide</span>. The gas can't leave the
    dough, as <span class="key">gluten</span> holds it in, so the dough <mark>grows to twice its size</mark>. Water is
    H<sub>2</sub>O, and an oven at 230&nbsp;°C is 446&nbsp;°F, or 5.03&nbsp;×&nbsp;10<sup>2</sup>&nbsp;K.</p>
    <p class="note"><b>A cold night helps.</b> Dough that rises slowly, in the fridge, tastes of more.</p>
    <h2>What to watch for</h2>
    <p class="indented">Dough that is <s>wet</s> <ins>sticky</ins> is as it should be. Fold it rather than adding flour, and wait for half
    an hour between the folds. It is ready when a finger pressed into it leaves a mark that fills slowly.</p>
    <p><u>Read more in the baker's handbook <span class="badge"> NEW </span></u>, though it has a <span class="wavy">speling</span> mistake or two.</p>
    <p class="rules">Knead &middot; Rest &middot; Shape &middot; Bake</p>
    <p class="poem">Flour    500 g
Water    350 g
Salt      10 g
Yeast      5 g</p>
    <p class="todo">A picture of the bread goes here. <img src="bread.jpg" alt="Bread"><input type="checkbox"> Take it.</p>
</article>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(html) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
