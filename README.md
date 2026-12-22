# Welcome to docx

## What is docx?

**docx** is a TypeScript/JavaScript library for generating Word documents (.docx files) programmatically. It provides a declarative API that works seamlessly in both Node.js and browser environments.

## Why docx?

- **Declarative API** - Define what you want (objects/config), not how to build it step-by-step
- **TypeScript First** - Full type definitions with IntelliSense support
- **Universal** - Works in Node.js, browsers, and serverless environments
- **No Dependencies** - Zero external runtime dependencies
- **Full Featured** - Tables, images, shapes, charts, headers, footers, styles, and more

## Quick Navigation

| I want to...             | Go to...                                                        |
| ------------------------ | --------------------------------------------------------------- |
| Get started quickly      | [Quickstart Guide](quickstart.md)                               |
| Learn a specific feature | [Usage Guides](#usage-guides)                                   |
| See working examples     | [Demo Files](https://github.com/dolanmiu/docx/tree/master/demo) |
| Browse the API           | [API Documentation](https://docx.js.org/api/)                   |
| Fill in a template       | [Patcher](usage/patcher.md)                                     |
| Edit existing documents  | [Editor](usage/editor.md)                                       |

## Installation

```terminal
npm install --save docx
```

Then you can `require` or `import` as usual:

```ts
const docx = require("docx");
```

```ts
import * as docx from "docx";
// or
import { Document, Packer, Paragraph, TextRun } from "docx";
```

[Shapes](usage/shapes.md), [watermarks](usage/watermarks.md) and [charts](usage/charts.md) come with the package too, from `docx/shapes`, `docx/watermarks` and `docx/charts`:

```ts
import { ShapeRun } from "docx/shapes";
import { TextWatermark } from "docx/watermarks";
import { ChartRun } from "docx/charts";
```

## Basic Usage

```ts live
import * as fs from "fs";
import { Document, Packer, Paragraph, TextRun } from "docx";

const doc = new Document({
    sections: [
        {
            children: [
                new Paragraph({
                    children: [
                        new TextRun("Hello World"),
                        new TextRun({
                            text: " - Bold text",
                            bold: true,
                        }),
                    ],
                }),
            ],
        },
    ],
});

Packer.toBuffer(doc).then((buffer) => {
    fs.writeFileSync("My Document.docx", buffer);
});
```

<p align="center">
<!-- cspell:disable-next-line -->
    <img alt="clippy the assistant" src="./clippy.png">
</p>

---

Made with 💖
