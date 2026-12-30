// HTML from anyone, such as a comment on a web page: with mistakes in it, scripts, links that run code, and values that
// make no sense. Nothing in it is run or downloaded, and none of it is a reason for an error, neither its CSS (#4028) nor
// the types of its lists (#4052). What is left out is told to onWarning, which this document lists in a table after what
// was read. See docs/usage/html.md.

// cspell:ignore notanentity
import * as fs from "fs";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { type HtmlWarning, htmlToContent } from "docx/html";

const comment = `
<style>template { display: block }</style>
<h2>A comment <b>with <i>tags</b> closed</i> in the wrong order</h2>
<p>A paragraph that isn't closed, with an <unknown-element>element nobody knows</unknown-element> &amp; an &notanentity;
<p>A <a href="javascript:alert(1)">link that runs code</a>, and <a href="https://example.com">one that doesn't</a>
<script>document.body.remove()</script>
<template><p>A part for a script to use</p></template>
<p onclick="alert(1)" style="text-indent: var(--nothing,); margin-left: 1e999px; color: rgb(cat)">CSS that means nothing</p>
<ol type="constructor"><li>A list of a type there isn't</li></ol>
<video src="film.mp4" controls></video>
<img src="https://example.com/tracker.gif" alt="A picture on another site">
<table><td>A cell without a row<tr><td>And a row<td>that isn't closed</table>
<div><div><p>The end
`;

const warnings: HtmlWarning[] = [];
const content = htmlToContent(comment, { onWarning: (warning) => warnings.push(warning) });

const heading = (text: string): Paragraph => new Paragraph({ text, heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 } });

const row = (cells: readonly string[], tableHeader = false): TableRow =>
    new TableRow({
        tableHeader,
        children: cells.map(
            (text) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold: tableHeader })] })] }),
        ),
    });

const doc = new Document({
    sections: [
        {
            children: [
                heading("What was read"),
                ...content,
                heading("What was left out"),
                new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    rows: [row(["Code", "Message"], true), ...warnings.map(({ code, message }) => row([code, message]))],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
