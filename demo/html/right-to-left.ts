// Arabic and Hebrew HTML as right-to-left text and tables: a quotation in Arabic, with paragraphs indented from the right
// (#4076) and a table whose columns, borders, padding and place on the page are on the sides its HTML says (#4105), and
// comments in several languages, each in the direction of its own first letter with dir="auto" and <bdi> (#4095). See
// docs/usage/html.md.

// The words in Arabic and Hebrew
// cspell:ignoreRegExp /[\u0590-\u06ff]+/g
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const quotation = `
<style>
    h1, p, ul, table { margin-bottom: 8pt }
    table { width: 80%; border-collapse: collapse }
    thead { background: #1f3864; color: white }
    td, th { padding: 4pt 8pt; border-bottom: 1px solid #bfbfbf }
    .item { border-right: 4px solid #c00000; padding-right: 16px }
</style>
<div dir="rtl" lang="ar">
    <h1>عرض أسعار</h1>
    <p>السيدة ليلى المحترمة،</p>
    <p style="padding-right: 40px">يسرنا أن نقدم لكم أسعار الفواكه لهذا الشهر. الأسعار بالدولار، وتشمل التوصيل إلى المنزل.</p>
    <table>
        <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th></tr></thead>
        <tbody>
            <tr><td class="item">تفاح</td><td>10</td><td>25</td></tr>
            <tr><td class="item">برتقال</td><td>20</td><td>40</td></tr>
            <tr><td class="item"><b>المجموع</b></td><td>30</td><td><b>65</b></td></tr>
        </tbody>
    </table>
    <p>ملاحظات:</p>
    <ul>
        <li>العرض صالح لمدة أسبوع.</li>
        <li>الدفع عند الاستلام.</li>
    </ul>
    <blockquote style="border-inline-start: 3px solid #4472c4; padding-inline-start: 10pt">شكرا لثقتكم بنا.</blockquote>
    <table align="left" style="width: 40%"><tr><td>التوقيع</td><td>ليلى</td></tr></table>
</div>
`;

const comments = `
<style>h2 { margin: 14pt 0 6pt } p { margin-bottom: 6pt }</style>
<h2>Comments</h2>
<p dir="auto">The prices look good to me.</p>
<p dir="auto">תודה, ההצעה נראית מצוין!</p>
<p dir="auto">شكرا، سأرسل الطلب غدا.</p>
<h2>Orders by customer</h2>
<ul>
    <li><bdi>Ada</bdi>: 3 orders</li>
    <li><bdi>ليلى</bdi>: 5 orders</li>
    <li><bdi>דוד</bdi>: 2 orders</li>
</ul>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(quotation) }, { children: htmlToContent(comments) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
