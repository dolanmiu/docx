// HTML's lists as Word's: numbered in several formats and from any number, in each other, with the bullets that CSS
// gives, written as they are or as escapes (#4029), or a list-style that only says where the bullets go (#4072), with more
// than one paragraph or a table in an item, and lists of to-dos. See docs/usage/html.md.

import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    ol, ul { margin-bottom: 6pt }
    li ol, li ul { margin-bottom: 0 }
    .steps { list-style-type: upper-roman }
    .steps ol { list-style-type: lower-alpha }
    .inside { list-style: inside }
    .dashes { list-style-type: "\\2013  " }
    .ticks { list-style-type: "✓ " }
    .squares { list-style: square outside }
    .none { list-style: none }
</style>

<h1>Moving house</h1>

<h2>In order</h2>
<ol class="steps">
    <li>Before the move
        <ol>
            <li>Find a van
                <ul>
                    <li>Ask three companies</li>
                    <li>Compare what each charges</li>
                </ul>
            </li>
            <li>Pack the kitchen last</li>
        </ol>
    </li>
    <li>
        <p>On the day</p>
        <p>Start early. A second paragraph in an item is indented to its text.</p>
    </li>
    <li>Afterwards
        <table border="1" style="border-collapse: collapse; width: 60%">
            <tr><th>Who to tell</th><th>By</th></tr>
            <tr><td>The bank</td><td>Monday</td></tr>
            <tr><td>The dentist</td><td>Friday</td></tr>
        </table>
    </li>
</ol>

<h2>Any number</h2>
<ol start="8"><li>From eight</li><li>Nine</li><li value="20">Then twenty</li><li>Twenty-one</li></ol>
<ol reversed><li>Three</li><li>Two</li><li>One</li></ol>
<ol style="list-style-type: decimal-leading-zero"><li>With a zero before it</li><li>And again</li></ol>

<h2>Any bullet</h2>
<ul class="inside"><li>A disc, as the list doesn't say which</li><li>Another</li></ul>
<ul class="squares"><li>Lamps</li><li>Chairs</li></ul>
<ul class="dashes"><li>Plates</li><li>Glasses</li></ul>
<ul class="ticks"><li>Keys</li><li>Papers</li></ul>
<ul class="none"><li>No bullet</li><li>None here either</li></ul>

<h2>To do</h2>
<ul class="contains-task-list">
    <li class="task-list-item"><input type="checkbox" checked disabled> Find a house</li>
    <li class="task-list-item"><input type="checkbox" disabled> Move into it</li>
</ul>

<h2>Words and what they mean</h2>
<dl><dt>Van</dt><dd>What the furniture goes in.</dd><dt>Box</dt><dd>What everything else goes in.</dd></dl>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(html) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
