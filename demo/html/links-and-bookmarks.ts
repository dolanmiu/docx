// The README of a project, as Markdown writes it in HTML, whose links go to the same places in Word: to headings, to
// anchors alone in their paragraph (#4114), and to tables, their cells and images by their ids (#4120). A table on a new
// page stays on it when its first cell is empty (#4119). Relative links and images are resolved against the project's
// address. See docs/usage/html.md.

import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const readme = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    p, ul, pre { margin-bottom: 6pt }
    pre { background: #f2f2f2 }
</style>
<h1>Paint</h1>
<p>Mixes colours. See <a href="docs/guide.md" title="The guide, on the project's site">the guide</a> for more.</p>
<ul>
    <li><a href="#install">Install it</a></li>
    <li><a href="#setup">Set it up</a></li>
    <li><a href="#options">Its options</a>, of which <a href="#gamma">gamma</a> is the one to know</li>
    <li><a href="#logo">Its logo</a></li>
</ul>

<h2 id="install">Install</h2>
<pre><code>npm install paint</code></pre>

<p><a name="setup"></a></p>
<h2>Set-up</h2>
<p>Say which colours to mix:</p>
<pre><code>import { mix } from "paint";

mix("red", "blue"); // purple</code></pre>
<p>The options are <a href="#options">on the next page</a>.</p>

<div style="break-before: page">
    <table id="options" border="1" style="border-collapse: collapse; width: 100%">
        <tr><td></td><th>What it does</th><th>Default</th></tr>
        <tr><th>steps</th><td>How many colours there are between the two</td><td>1</td></tr>
        <tr><th id="gamma">gamma</th><td>How bright the colours between them are</td><td>2.2</td></tr>
    </table>
</div>

<h2>Logo</h2>
<p><img id="logo" src="images/logo.png" alt="The project's logo"></p>
<p><a href="#top">Back to the top</a></p>
`;

const doc = new Document({
    sections: [
        {
            children: htmlToContent(readme, {
                baseUrl: "https://example.com/paint/",
                images: { "https://example.com/paint/images/logo.png": fs.readFileSync("./demo/assets/html/logo.png") },
            }),
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
