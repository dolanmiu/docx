// HTML in several languages: Japanese and Chinese with phonetic guides over their characters, from <ruby> (#4131), fonts
// whose names are written as CSS escapes (#4029), Turkish, whose i has a capital of its own (#4073), and English titles,
// which start with a capital after a quotation mark or a dash too (#4013). See docs/usage/html.md.

// cspell:ignore ISPARTA ığdır bibliothèque demanda elle Übung macht Meister sagte
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    p { margin-bottom: 4pt }
    .title { text-transform: capitalize; font-size: 16pt; font-weight: bold }
    /* A phonetic guide needs the size of its text */
    .reading { font-size: 20pt }
    [lang="ja"] { font-family: "\\FF2D\\FF33 \\660E\\671D", "MS Mincho" }
    [lang="zh"] { font-family: "\\5FAE\\8F6F\\96C5\\9ED1", "Microsoft YaHei" }
</style>

<h1>One page, many languages</h1>

<h2>Japanese</h2>
<p lang="ja" class="reading"><ruby>東京<rt>とうきょう</rt></ruby>に<ruby>行<rt>い</rt></ruby>きます。</p>
<p>Without a size, a guide is in brackets after its text:</p>
<p lang="ja"><ruby>東京<rp>(</rp><rt>とうきょう</rt><rp>)</rp></ruby></p>

<h2>Chinese</h2>
<p lang="zh" class="reading"><ruby>你<rt>nǐ</rt></ruby><ruby>好<rt>hǎo</rt></ruby>，<ruby>世<rt>shì</rt></ruby><ruby>界<rt>jiè</rt></ruby>！</p>

<h2>Turkish</h2>
<p lang="tr" class="title">istanbul, izmir ve ığdır</p>
<p lang="tr" style="text-transform: uppercase">istanbul</p>
<p lang="tr" style="text-transform: lowercase">ISPARTA</p>

<h2>English</h2>
<p class="title">the “best” (and 'worst') of 2020–present</p>

<h2>French and German</h2>
<p lang="fr">« Où est la bibliothèque ? », demanda-t-elle.</p>
<p lang="de">„Übung macht den Meister“, sagte er.</p>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(html) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
