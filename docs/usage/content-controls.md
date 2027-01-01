# Content Controls

!> Content controls require an understanding of [Paragraphs](usage/paragraph.md).

Content controls mark the parts of a document to fill in, such as the blanks of a form or a contract. People fill them in in Word, and programs find them by their `tag`. To let people change nothing else, [protect the document](usage/document-protection.md) with `DocumentProtectionType.FORMS`.

?> Content controls need docx 9.25.0, which isn't released yet.

## In a Paragraph

A `ContentControl` goes in a paragraph. Its `type` is how it is filled in:

```ts live
import { ContentControl, Document, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Name: "),
                        new ContentControl({
                            type: "text",
                            alias: "Name",
                            tag: "customer-name",
                            showingPlaceholder: true,
                            children: [new TextRun("Enter your name")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Date: "),
                        new ContentControl({
                            type: "date",
                            date: new Date("2024-01-15"),
                            dateFormat: "yyyy-MM-dd",
                            language: "en-US",
                            children: [new TextRun("2024-01-15")],
                        }),
                    ],
                }),
                new Paragraph({
                    children: [
                        new TextRun("Size: "),
                        new ContentControl({
                            type: "dropDownList",
                            items: [{ text: "Small" }, { text: "Large" }],
                            children: [new TextRun("Large")],
                        }),
                    ],
                }),
            ],
        },
    ],
});
```

| Type           | Options                            | Holds                               |
| -------------- | ---------------------------------- | ----------------------------------- |
| `richText`     |                                    | Any content. The default            |
| `text`         | `multiLine`                        | Text with one format                |
| `date`         | `date`, `dateFormat`, `language`   | A date, picked from a calendar      |
| `dropDownList` | `items`, each a `text` and `value` | One of the items                    |
| `comboBox`     | `items`, each a `text` and `value` | One of the items, or any text typed |

Word can't open a `text` content control with anything but text in it, such as a link or a picture.

For a checkbox, see [Checkboxes](usage/checkboxes.md).

## Around Paragraphs and Tables

A `BlockContentControl` goes in the `children` of a section, and has paragraphs and tables in it:

```ts live
import { BlockContentControl, ContentControlLock, Document, Paragraph } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new BlockContentControl({
                    alias: "Terms",
                    lock: ContentControlLock.CONTROL_AND_CONTENT,
                    children: [new Paragraph("These terms can't be edited or deleted.")],
                }),
            ],
        },
    ],
});
```

In a table cell, a header or a footer, use a `ContentControl` in a paragraph instead.

## Options

| Property           | Type                 | Description                                                                |
| ------------------ | -------------------- | -------------------------------------------------------------------------- |
| children           | `Array`              | What is in the content control                                             |
| alias              | `string`             | The title Word shows on it                                                 |
| tag                | `string`             | A name for programs to find it by                                          |
| lock               | `ContentControlLock` | Whether it can be deleted, and what is in it edited                        |
| showingPlaceholder | `boolean`            | Whether what is in it is a placeholder, replaced when it is filled in      |
| temporary          | `boolean`            | Whether it is removed once what is in it is edited, leaving what was typed |
