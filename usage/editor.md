# Editor

`docx/editor` reads and edits existing documents, such as a contract saved from Word:

- `readDocument` gives a document's paragraphs and tables as plain data, each with an address, such as `p2` or `t1.r3`
- `editDocument` makes changes at those addresses: it replaces text, inserts and removes paragraphs, tables and rows, and puts comments on text

The document needs no placeholders, and everything the edits don't change stays as it was. It comes with the `docx` package:

```ts
import { editDocument, readDocument } from "docx/editor";
```

?> `docx/editor` needs docx 9.20.0.

To fill in a template with `{{placeholders}}`, use the [Patcher](usage/patcher.md). See [Editor or Patcher](usage/patcher.md#editor-or-patcher).

In a page without a bundler, load `dist/editor.umd.cjs` after `dist/index.umd.cjs` (or `dist/editor.iife.js` after `dist/index.iife.js`). It adds a `docxEditor` global, such as `docxEditor.editDocument({ ... })`.

## Example

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/editor/edit-document.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/editor/edit-document.ts_

## Reading a document

`readDocument` takes a document in any of the forms `patchDocument` does, such as a `Buffer`, a `Uint8Array` or a `Blob`:

```ts
const { blocks } = await readDocument(fs.readFileSync("contract.docx"));
```

`blocks` are the paragraphs and tables of the document's body, in order. They are plain data, so they can be written as JSON:

```json
[
    { "type": "paragraph", "at": "p1", "style": "Heading1", "headingLevel": 1, "text": "Payment" },
    { "type": "paragraph", "at": "p2", "text": "Invoices are due within 30 days." },
    {
        "type": "table",
        "at": "t1",
        "style": "TableGrid",
        "rows": [
            {
                "at": "t1.r1",
                "cells": [{ "at": "t1.r1.c1", "blocks": [{ "type": "paragraph", "at": "t1.r1.c1.p1", "text": "Design" }] }]
            }
        ]
    }
]
```

A paragraph has:

| Property       | Type                | Notes    | Description                                                                                                                                             |
| -------------- | ------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`         | `"paragraph"`       | Required |                                                                                                                                                         |
| `at`           | `string`            | Required | Its [address](#addresses)                                                                                                                               |
| `text`         | `string`            | Required | Its text, with a tab as `\t` and a line break as `\n`. Text that a tracked change deletes isn't in it, and nor is its list number, which Word works out |
| `style`        | `string`            | Optional | The id of its style, such as `Heading1`                                                                                                                 |
| `headingLevel` | `number`            | Optional | For a heading, its level, from 1                                                                                                                        |
| `list`         | `{ level: number }` | Optional | For a paragraph in a list, how deep it is, from 0                                                                                                       |

Text under a [phonetic guide](usage/text.md#phonetic-guide-ruby) is in `text`, but the guide isn't.

A table has `rows`, a row has `cells`, and a cell has `blocks`, its own paragraphs and tables. A cell across several columns has a `columnSpan`, and one merged down several rows a `verticalMerge`, as in a [`TableCell`](usage/tables.md).

## Addresses

| Address       | What it is                                                             |
| ------------- | ---------------------------------------------------------------------- |
| `p3`          | The third paragraph of the body, without counting those in tables      |
| `t1`          | The first table of the body                                            |
| `t1.r2`       | The second row of that table                                           |
| `t1.r2.c1`    | The first cell of that row                                             |
| `t1.r2.c1.p1` | The first paragraph in that cell. A table in it would be `t1.r2.c1.t1` |

The addresses in a list of edits are all those the document was read with, so an edit doesn't change the addresses of the ones after it. Once the document is edited they do change, so read the edited document before editing it again.

## Editing a document

| Option       | Type             | Notes    | Description                                                                                                         |
| ------------ | ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------- |
| `outputType` | `string`         | Required | What to give the document as, such as `nodebuffer`, `uint8array` or `blob`                                          |
| `data`       | `Buffer`, etc.   | Required | The document                                                                                                        |
| `edits`      | `DocumentEdit[]` | Required | The edits, which are made in order                                                                                  |
| `numbering`  | `object`         | Optional | The lists of the paragraphs inserted, as a `Document`'s `numbering` gives them. See [Numbering](usage/numbering.md) |

If an edit can't be made, such as one for text that isn't there, `editDocument` throws an error that says which edit and why, and gives no document. A document it gives has every edit in it.

### Replacing text

```ts
{ type: "replaceText", at: "p2", find: "within 30 days", replacement: "within 60 days" }
```

| Property      | Notes    | Description                                                                                                                                                  |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `replacement` | Required | The new text, or `""` to take the text out                                                                                                                   |
| `find`        | Optional | The text to replace, as `readDocument` gives it. Without it, all of the paragraph's text is replaced, and an empty paragraph, such as a form's, is filled in |
| `at`          | Optional | The paragraph, or the table, row or cell, to replace the text in. Without it, the text is replaced all through the body                                      |

Every place that has the text is changed. To change only one of several in a paragraph, give more of the text around it.

The text can be in several runs, as Word often splits it. The words that `find` and `replacement` both start and end with keep the formatting they have, and what is between them is formatted as the first of the text it replaces. Pictures, footnotes and bookmarks among the text stay. A phonetic guide goes when any of the text under it is replaced.

This fills in the cell next to each label of a form:

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/editor/fill-in-a-form.ts ":include")

_Source: https://github.com/dolanmiu/docx/blob/master/demo/editor/fill-in-a-form.ts_

### Inserting

```ts
{ type: "insertAfter", at: "p2", children: [new Paragraph("Late payments bear interest.")] }
```

`insertBefore` and `insertAfter` put `children` next to a paragraph or a table: paragraphs, tables and other content made with docx, as in a `Document`. Next to a row, `children` are `TableRow`s. The styles, pictures, links and notes they use are added to the document. A paragraph in a list with a `reference` needs the list in `numbering`.

A row that goes between the rows of a cell merged down several of them needs a `TableCell` with `verticalMerge: VerticalMergeType.CONTINUE` in that cell's column, and the same `columnSpan`, as the row below has. Without it the row would cut the cell in two, so `editDocument` throws.

### Removing

```ts
{ type: "remove", at: "p4" }
```

It removes a paragraph, a table or a row. To replace one, remove it and insert something at the same address.

- A paragraph that ends a section is emptied rather than removed, as the pages before it would otherwise lose their size and margins
- The paragraphs that a field starts in, has its result from and ends in, such as the first and last of a table of contents, can only be removed together. Its other paragraphs, such as one of its entries, can be removed on their own
- A cell can't be removed without its row. Remove what is in it instead, which leaves an empty paragraph

### Commenting

```ts
{ type: "comment", at: "p3", find: "capped", author: "Jane Doe", children: [new Paragraph("Does the cap include expenses?")] }
```

| Property                     | Notes    | Description                                                                                                                       |
| ---------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `children`                   | Required | What the comment says                                                                                                             |
| `at`                         | Optional | The paragraph, table, row or cell the comment is on. It can be left out if there is a `find`, which is then looked for everywhere |
| `find`                       | Optional | The text to put the comment on. Without it, the comment is on all of what is at `at`                                              |
| `author`, `initials`, `date` | Optional | Who made it and when, as in [Comments](usage/comments.md)                                                                         |

A comment on part of the text under a phonetic guide is put on all of it.

## What it doesn't do

- It reads and edits the document's body. Headers, footers, footnotes, endnotes and text boxes stay as they are, and aren't read
- The edits aren't tracked changes, so Word doesn't show them as suggestions to accept or reject
- It doesn't change the formatting of what is already in the document

?> `docx` itself exports what `docx/editor` is built on, `openDocumentPackage`, which gives a document's body as XML to change in place. It is for what `docx/editor` doesn't do, and needs an understanding of WordprocessingML.
