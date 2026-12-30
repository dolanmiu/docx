// HTML's tables as Word's: a report whose tables have a shaded head and vertical alignment from their row groups (#4088),
// a caption below (#4089), columns in centimetres, points and inches from a style sheet (#4090) and in percent (#4113), a
// line under each row (#4093), borders in the colour of the table's (#4102), and stripes. See docs/usage/html.md.

// cspell:ignore EMEA APAC
import * as fs from "fs";
import { Document, Packer } from "docx";
import { htmlToContent } from "docx/html";

const html = `
<style>
    h1 { margin-bottom: 6pt }
    h2 { margin: 14pt 0 6pt }
    table { width: 100%; border-collapse: collapse; caption-side: bottom }
    caption { color: #595959; font-size: 9pt; text-align: left; padding-top: 4pt }
    th { text-align: left }
    th, td { padding: 4pt 6pt }
    .number { text-align: right }

    .ruled thead { background: #1f3864; color: white }
    .ruled tbody tr { border-bottom: 1px solid #d9d9d9 }
    .ruled tfoot { background: #dae3f3; font-weight: bold }

    .plan { width: auto }
    .plan .week { width: 2.5cm }
    .plan .task { width: 3in }
    .plan .owner { width: 90pt }
    .plan tbody { vertical-align: middle }

    .striped tbody tr:nth-child(odd) { background: #f2f2f2 }
</style>

<h1>Quarterly report</h1>

<h2>Sales</h2>
<table class="ruled">
    <caption>Table 1. Sales by region, in thousands of pounds</caption>
    <colgroup><col style="width: 40%"><col style="width: 20%"><col style="width: 20%"><col style="width: 20%"></colgroup>
    <thead><tr><th>Region</th><th class="number">Q1</th><th class="number">Q2</th><th class="number">Change</th></tr></thead>
    <tbody>
        <tr><td>EMEA</td><td class="number">1,050</td><td class="number">1,200</td><td class="number" style="color: green">+14%</td></tr>
        <tr><td>APAC</td><td class="number">880</td><td class="number">900</td><td class="number" style="color: green">+2%</td></tr>
        <tr><td>Americas</td><td class="number">760</td><td class="number">730</td><td class="number" style="color: #c00000">−4%</td></tr>
    </tbody>
    <tfoot><tr><td>Total</td><td class="number">2,690</td><td class="number">2,830</td><td class="number">+5%</td></tr></tfoot>
</table>

<h2>Next quarter</h2>
<table class="plan" border="1" style="border-color: #4472c4">
    <caption>Table 2. The plan, with columns as wide as the style sheet makes them</caption>
    <colgroup><col class="week"><col class="task"><col class="owner"></colgroup>
    <thead style="background: #dae3f3"><tr><th>Week</th><th>Task</th><th>Owner</th></tr></thead>
    <tbody>
        <tr><td rowspan="2">1 to 4</td><td>Open the new shop, hire its staff, and tell the customers who live near it</td><td>Ada</td></tr>
        <tr><td>Order the stock</td><td>Grace</td></tr>
        <tr><td>5 to 8</td><td>Start the sale</td><td>Alan</td></tr>
    </tbody>
</table>

<h2>Stock</h2>
<table class="striped" border="1" bordercolor="#bfbfbf">
    <caption>Table 3. What is left in each shop, with one column's width given and the others sharing what is left</caption>
    <colgroup><col style="width: 50%"><col><col></colgroup>
    <thead><tr><th>Item</th><th class="number">London</th><th class="number">Paris</th></tr></thead>
    <tbody>
        <tr><td>Apples</td><td class="number">120</td><td class="number">95</td></tr>
        <tr><td>Oranges</td><td class="number">80</td><td class="number">110</td></tr>
        <tr><td>Pears</td><td class="number">64</td><td class="number">70</td></tr>
        <tr><td>Plums</td><td class="number">31</td><td class="number">12</td></tr>
    </tbody>
</table>
`;

const doc = new Document({
    sections: [{ children: htmlToContent(html) }],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
