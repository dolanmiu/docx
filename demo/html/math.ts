// The math of web pages as Word's own equations, which can be edited in Word: MathML, with the numbers before the symbol
// of an isotope and the indices of a tensor (#4075), LaTeX in the scripts that MathJax reads, in a line of text or on a
// line of its own (#4101), and the LaTeX that editors and KaTeX keep. See docs/usage/html.md.

// cspell:ignore katex mathml mmultiscripts mrow
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    p { margin-bottom: 6pt }
    .equation, math[display="block"] { text-align: center }
</style>
<h1>Dating with carbon</h1>
<p>A living thing takes in
<math><mmultiscripts><mi mathvariant="normal">C</mi><mprescripts/><mn>6</mn><mn>14</mn></mmultiscripts></math>
for as long as it lives. After that, half of what is left decays into nitrogen every 5,730 years:</p>
<math display="block">
    <mrow>
        <mmultiscripts><mi mathvariant="normal">C</mi><mprescripts/><mn>6</mn><mn>14</mn></mmultiscripts>
        <mo>→</mo>
        <mmultiscripts><mi mathvariant="normal">N</mi><mprescripts/><mn>7</mn><mn>14</mn></mmultiscripts>
        <mo>+</mo><msup><mi>e</mi><mo>−</mo></msup><mo>+</mo><msub><mover><mi>ν</mi><mo>¯</mo></mover><mi>e</mi></msub>
    </mrow>
</math>
<p>What is left after a time <script type="math/tex">t</script> is <script type="math/tex">N(t) = N_0 e^{-\\lambda t}</script>, where
<script type="math/tex">\\lambda = \\frac{\\ln 2}{5730}</script>, so the age of what is found is</p>
<div class="equation"><script type="math/tex; mode=display">t = \\frac{1}{\\lambda} \\ln \\left( \\frac{N_0}{N} \\right)</script></div>

<h2>From an editor</h2>
<p>The mean of the samples is <span data-latex="\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i"></span>, and their matrix</p>
<div class="equation" data-type="block-math" data-latex="A = \\begin{pmatrix} a &amp; b \\\\ c &amp; d \\end{pmatrix}"></div>

<h2>From KaTeX</h2>
<p>The two short sides of a right-angled triangle give its long one,
<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>c</mi><mo>=</mo><msqrt><mrow><msup><mi>a</mi><mn>2</mn></msup><mo>+</mo><msup><mi>b</mi><mn>2</mn></msup></mrow></msqrt></mrow><annotation encoding="application/x-tex">c = \\sqrt{a^2 + b^2}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true">c = √(a² + b²)</span></span>.</p>

<h2>A tensor</h2>
<p>Each pair of its indices is written, before and after it:</p>
<math display="block">
    <mmultiscripts><mi>R</mi><mi>i</mi><none/><none/><mi>j</mi><mprescripts/><mi>k</mi><mi>l</mi></mmultiscripts>
</math>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(html) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
