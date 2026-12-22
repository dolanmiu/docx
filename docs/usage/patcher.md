# Patcher

The patcher allows you to modify existing documents, and add new content to them.

!> The Patcher requires an understanding of [Paragraphs](usage/paragraph.md).

## Editor or Patcher

Both change an existing document, and leave the rest of it as it was:

- `patchDocument` fills in a **template**: a document someone has put `{{placeholders}}` in, to make many documents from. It also repeats rows of a table, and patches headers, footers, pictures and charts
- `editDocument`, from [`docx/editor`](usage/editor.md), edits **any document**, such as a contract to revise. It needs no placeholders: `readDocument` reads the document first, and gives each paragraph and table an address to edit it at

?> `docx/editor` needs docx 9.20.0, which isn't released yet.

---

## Usage

```ts
import * as fs from "fs";
import { patchDocument } from "docx";

const doc = await patchDocument({
    outputType: "nodebuffer",
    data: fs.readFileSync("My Document.docx"),
    patches: {
        // Patches here
    },
});

fs.writeFileSync("My Patched Document.docx", doc);
```

`data` can be a `Buffer`, `Uint8Array`, `ArrayBuffer`, `Blob`, `JSZip` instance, or a Node.js stream such as `fs.createReadStream("My Document.docx")` or `Packer.toStream(doc)`. A stream can be read only once, so to pass the same template to both `patchDetector` and `patchDocument`, read it into a `Buffer` first.

## Discover placeholders before building patches

Use `patchDetector({ data })` to find the placeholder keys in a template before calling `patchDocument`. It returns distinct keys without the `{{` and `}}` delimiters. This is useful when templates differ: an expensive patch, such as downloading images, only needs to be built when its placeholder is present.

If the template's placeholders have other delimiters, such as `<<name>>`, give `patchDetector` the same `placeholderDelimiters` as `patchDocument`, such as `{ start: "<<", end: ">>" }`.

If the template's placeholders can have spaces inside their braces, such as `{{ name }}`, give both `patchDetector` and `patchDocument` `trimPlaceholders: true`. `patchDetector` then gives the key as `name`, and `patchDocument` patches the placeholder with the patch `name`. See [Spaces inside placeholders](usage/templates.md#spaces-inside-placeholders).

The following example uses the existing [simple-template.docx](https://github.com/dolanmiu/docx/blob/master/demo/assets/simple-template.docx). Keep patch builders as functions so that discovering placeholders does not run every builder. Reuse the same template data for detection and patching.

```ts live
import * as fs from "fs";
import { type IPatch, Paragraph, patchDetector, patchDocument, PatchType, TextRun } from "docx";

const data = fs.readFileSync("./demo/assets/simple-template.docx");
const builders: Readonly<Record<string, () => Promise<IPatch>>> = {
    name: async () => ({ type: PatchType.PARAGRAPH, children: [new TextRun("John Doe")] }),
    paragraph_replace: async () => ({
        type: PatchType.DOCUMENT,
        children: [new Paragraph("This content is built only if the template requests it.")],
    }),
};

const keys = await patchDetector({ data });
const entries = await Promise.all(
    keys.filter((key) => Object.hasOwn(builders, key)).map(async (key) => [key, await builders[key]()] as const),
);
const doc = await patchDocument({ outputType: "nodebuffer", data, patches: Object.fromEntries(entries) });

fs.writeFileSync("My Patched Document.docx", doc);
```

This example patches only keys with a registered builder; other placeholders remain in the document. To find patches whose placeholder isn't in the template, which `patchDocument` leaves out without an error, see [A placeholder isn't replaced](usage/templates.md#a-placeholder-isnt-replaced). If every placeholder must be resolved, validate the detected keys against your builders and report unsupported keys before patching. Detection discovers keys; it does not generate replacement content or call `patchDocument` for you.

## Patches

The patcher takes in a `patches` object, which is a map of `string` to `Patch`:

```ts
interface Patch {
    type: PatchType;
    children: FileChild[] | ParagraphChild[];
}
```

| Property | Type                              | Notes    | Possible Values                                                                                                                      |
| -------- | --------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| type     | `PatchType`                       | Required | `DOCUMENT`, `PARAGRAPH`                                                                                                              |
| children | `FileChild[] or ParagraphChild[]` | Required | The contents to replace with. A `FileChild` is a `Paragraph` or `Table`, whereas a `ParagraphChild` is typical `Paragraph` children. |

A patch can also repeat the rows of a table in the template, once for each row of data, keeping the table's look: `{ type: PatchType.TABLE_ROWS, rows: [...] }`, where each row gives the patches for its copy's fields, such as `{{items.name}}`. See [TABLE_ROWS Type](usage/templates.md#table_rows-type).

A patch can put its content in sections of its own, such as a wide table on landscape pages: `{ type: PatchType.SECTIONS, sections: [{ properties, children }] }`, where each section's `properties` change what they give in the template's section. See [SECTIONS Type](usage/templates.md#sections-type). It needs docx 9.17.0.

A paragraph in a patch can be a heading. Its style is added to a template that doesn't have it yet. See [Headings and styles](usage/templates.md#headings-and-styles).

The patcher also takes in a `keepOriginalStyles` boolean, which will preserve the styles of the patched text when set to true.

It also takes in `placeholderDelimiters`, for a template whose placeholders aren't in double curly braces, such as `{ start: "<<", end: ">>" }` for `<<name>>`.

It also takes in a `trimPlaceholders` boolean, which patches a placeholder with spaces inside its delimiters, such as `{{ name }}`, as if it had none. See [Spaces inside placeholders](usage/templates.md#spaces-inside-placeholders).

It also takes in `footnotes` and `endnotes`, for the notes that patches refer to with a `FootnoteReferenceRun` or an `EndnoteReferenceRun`. See [Footnotes and endnotes](usage/templates.md#footnotes-and-endnotes).

It takes in `numbering` too, for the lists that the paragraphs in patches use with `numbering: { reference, level }`, as in a `Document`. See [Lists](usage/templates.md#lists).

Given `estimatePageNumbers` from `docx/layout` as its `pageNumbers`, it writes the page numbers of the template's tables of contents and page references, and its numbers of pages, once the patches are in. See [Page numbers](usage/templates.md#page-numbers).

It also takes in `properties`, such as the document's title, tags and comments, which replace the template's. See [Document Properties](usage/templates.md#document-properties).

It also takes in `customProperties`, as a `Document` takes them, which replace the template's custom properties of the same names. See [Custom Properties](usage/templates.md#custom-properties). It needs docx 9.18.0.

It also takes in `comments`, to put on text in the document, wherever it has the text, so the document needs no placeholders for them. See [Comments](usage/templates.md#comments).

?> `comments` needs docx 9.18.0.

A patch can also be for a drawing whose alt text holds the placeholder, rather than for text: `ImagePatch` gives a picture in the template a new image, keeping its size, position and border (see [Replacing a Picture](usage/templates.md#replacing-a-picture)), and `ChartDataPatch` from `docx/charts` gives a chart made in Word new data, keeping its look (see [Charts in Templates](usage/chart-templates.md)).

### How to patch existing document

1. Open your existing word document in your favorite Word Processor
2. Write tags in the document where you want to patch in a mustache style notation. For example, `{{my_patch}}` and `{{my_second_patch}}`.
3. Run the patcher with the patches as a key value pair.

## Example

### Word Document

![Word Document screenshot](https://i.imgur.com/ybkvw6Z.png)

### Patcher

?> Notice how there is no handlebar notation in the key.

The patch can be as simple as a string, or as complex as a table. Images, hyperlinks, charts from `docx/charts` (see [Charts in Templates](usage/chart-size-and-position.md#in-templates)), and other complex elements within the `docx` library are also supported.

This example patches `{{name}}` and `{{paragraph_replace}}` in [simple-template.docx](https://github.com/dolanmiu/docx/blob/master/demo/assets/simple-template.docx):

```ts live
import * as fs from "fs";
import { ExternalHyperlink, ImageRun, Paragraph, patchDocument, PatchType, TextRun } from "docx";

const doc = await patchDocument({
    outputType: "nodebuffer",
    data: fs.readFileSync("./demo/assets/simple-template.docx"),
    patches: {
        name: {
            type: PatchType.PARAGRAPH,
            children: [new TextRun("Sir. "), new TextRun("John Doe"), new TextRun("(The Conqueror)")],
        },
        paragraph_replace: {
            type: PatchType.DOCUMENT,
            children: [
                new Paragraph("Lorem ipsum paragraph"),
                new Paragraph("Another paragraph"),
                new Paragraph({
                    children: [
                        new TextRun("This is a "),
                        new ExternalHyperlink({
                            children: [
                                new TextRun({
                                    text: "Google Link",
                                }),
                            ],
                            link: "https://www.google.co.uk",
                        }),
                        new ImageRun({
                            type: "png",
                            data: fs.readFileSync("./demo/assets/images/dog.png"),
                            transformation: { width: 100, height: 100 },
                        }),
                    ],
                }),
            ],
        },
    },
});

fs.writeFileSync("My Document.docx", doc);
```

---

## Demo

_Source: https://github.com/dolanmiu/docx/blob/master/demo/templates/patch-document.ts_

[Example](https://raw.githubusercontent.com/dolanmiu/docx/master/demo/templates/patch-document.ts ":include :type=code typescript")
