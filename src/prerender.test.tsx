/** @jest-environment node */
// Copyright (C) 2026 Toit contributors.
// Use of this source code is governed by an MIT-style license that can be
// found in the LICENSE file.

// These tests inspect server-rendered HTML, not Testing Library render results.
/* eslint-disable testing-library/render-result-naming-convention */
import { expect } from "@jest/globals";
import { renderer } from "./prerender";
import { ToitObject } from "./generator/doc";

function fixture(): ToitObject {
  const module = {
    object_type: "module",
    name: "foo",
    is_private: false,
    classes: [
      {
        object_type: "class",
        name: "Public",
        kind: "class",
        is_private: false,
        interfaces: [],
        mixins: [],
        structure: {
          fields: [],
          constructors: [],
          factories: [],
          statics: [],
          methods: [],
        },
      },
    ],
    functions: [],
    globals: [],
    interfaces: [],
    mixins: [],
    export_classes: [],
    export_interfaces: [],
    export_mixins: [],
    export_functions: [],
    export_globals: [],
  };
  return {
    mode: "sdk",
    sdk_version: "test",
    contains_sdk: true,
    libraries: {
      foo: {
        object_type: "library",
        name: "foo",
        path: [],
        libraries: {},
        modules: { foo: module },
      },
    },
  } as unknown as ToitObject;
}

describe("static documentation", () => {
  it("renders documentation, navigation, code, and styles without a browser", () => {
    const site = renderer(fixture(), "https://libs.toit.io/");
    const page = site.render("/foo/library-summary");
    expect(page.body).toContain("Library ");
    expect(page.body).toContain("Public");
    expect(page.body).toContain("import foo");
    expect(page.body).toContain('href="/foo/class-Public"');
    expect(page.css).toContain("box-sizing:border-box");
    expect(page.title).toBe("Library foo | Standard libraries — Toit");
    expect(page.canonical).toBe("https://libs.toit.io/foo/library-summary");
    expect(site.paths).toEqual([
      "/",
      "/foo/library-summary",
      "/foo/class-Public",
    ]);
  });

  it("maps directory/module aliases to the same canonical page", () => {
    const site = renderer(fixture(), "https://libs.toit.io/");
    expect(site.redirects["/foo/foo/library-summary"]).toBe(
      "/foo/library-summary"
    );
    expect(site.render("/foo/foo/class-Public").canonical).toBe(
      "https://libs.toit.io/foo/class-Public"
    );
    expect(site.render("/foo/foo/library-summary").body).toContain(
      "import foo"
    );
    expect(site.render("/foo/foo/foo/class-Public").canonical).toBeUndefined();
  });

  it("redirects legacy SDK paths only to pages that still exist", () => {
    const site = renderer(fixture(), "https://libs.toit.io/");
    expect(site.redirects["/toit/lib/foo/class-Public"]).toBe(
      "/foo/class-Public"
    );
    expect(site.redirects["/toit/lib/foo/class-Removed"]).toBeUndefined();
    const data = fixture();
    data.mode = "package";
    expect(
      renderer(data, "https://pkg.toit.io/foo/docs/").redirects[
        "/toit/lib/foo/class-Public"
      ]
    ).toBeUndefined();
  });

  it("keeps real same-name child libraries separate", () => {
    const data = fixture();
    data.libraries.foo.libraries.foo = fixture().libraries.foo;
    const site = renderer(data, "https://libs.toit.io/");
    expect(site.redirects["/foo/foo/library-summary"]).toBeUndefined();
    expect(site.render("/foo/foo/library-summary").canonical).toBe(
      "https://libs.toit.io/foo/foo/library-summary"
    );
  });

  it("explains omitted private classes without publishing missing pages", () => {
    const site = renderer(fixture(), "https://libs.toit.io/");
    const missing = site.render("/foo/class-Hidden_");
    expect(missing.body).toContain(
      "Documentation for private classes is not included"
    );
    expect(missing.canonical).toBeUndefined();
    expect(site.paths).not.toContain("/foo/class-Hidden_");
    expect(site.render("/missing/class-Hidden_").body).not.toContain(
      "Private class"
    );
    expect(site.render("/nonsense").canonical).toBeUndefined();
  });

  it("links private classes only when their documentation is included", () => {
    const data = fixture();
    const module = data.libraries.foo.modules.foo;
    module.classes[0].extends = {
      object_type: "reference",
      name: "Hidden_",
      path: ["foo.toit"],
    };
    let page = renderer(data, "https://libs.toit.io/").render(
      "/foo/class-Public"
    );
    expect(page.body).toContain("Hidden_");
    expect(page.body).not.toContain('href="/foo/class-Hidden_"');
    module.classes.push({ ...module.classes[0], name: "Hidden_" });
    page = renderer(data, "https://libs.toit.io/").render("/foo/class-Public");
    expect(page.body).toContain('href="/foo/class-Hidden_"');
  });

  it("shows functions and globals of a module next to its directory", () => {
    // A package with 'foo.toit', and a directory 'foo' with 'bar.toit'.
    const none = { object_type: "reference", is_none: true };
    const data = fixture();
    const root = data.libraries.foo;
    root.name = "root";
    data.libraries = { root };
    root.modules.foo.functions = [
      { name: "add", parameters: [], return_type: none },
    ] as unknown as typeof root.modules.foo.functions;
    root.modules.foo.globals = [
      { name: "LIMIT" },
    ] as unknown as typeof root.modules.foo.globals;
    const directory = fixture().libraries.foo;
    directory.modules = { bar: { ...fixture().libraries.foo.modules.foo, name: "bar" } };
    root.libraries = { foo: directory };
    const page = renderer(data, "https://libs.toit.io/").render(
      "/root/foo/library-summary"
    );
    expect(page.body).toContain("Public");
    expect(page.body).toContain("add");
    expect(page.body).toContain("LIMIT");
  });

  it("renders all statements of a list item in the same item", () => {
    const paragraph = (text: string): object => ({
      object_type: "statement_paragraph",
      expressions: [{ object_type: "expression_text", text }],
    });
    const data = fixture();
    data.libraries.foo.modules.foo.toitdoc = [
      {
        object_type: "section",
        title: null,
        level: 1,
        statements: [
          {
            object_type: "statement_itemized",
            items: [
              {
                object_type: "statement_item",
                statements: [paragraph("first"), paragraph("more of first")],
              },
              { object_type: "statement_item", statements: [paragraph("second")] },
            ],
          },
        ],
      },
    ] as unknown as typeof data.libraries.foo.modules.foo.toitdoc;
    const { body } = renderer(data, "https://libs.toit.io/").render(
      "/foo/library-summary"
    );
    const list = /<ul>.*?more of first.*?<\/ul>/.exec(body)![0];
    expect(list.match(/<li>/g)).toHaveLength(2);
  });

  it("links to packages with pre-release versions", () => {
    const data = fixture();
    data.mode = "package";
    data.packages_path = [".packages"];
    data.package_names = { "github.com/example/bar": "bar" };
    data.libraries.foo.modules.foo.classes[0].extends = {
      object_type: "reference",
      name: "Bar",
      path: [
        ".packages", "github.com", "example", "bar", "1.0.0-alpha.1", "src",
        "bar.toit",
      ],
    };
    const page = renderer(data, "https://pkg.toit.io/foo/docs/").render(
      "/foo/class-Public"
    );
    expect(page.body).toContain(
      "https://pkg.toit.io/github.com/example/bar@1.0.0-alpha.1/docs/bar/class-Bar"
    );
  });

  it("renders package links and canonicals under the deployment prefix", () => {
    const data = fixture();
    data.mode = "package";
    data.pkg_name = "foo";
    const site = renderer(data, "https://pkg.toit.io/example/foo@1.0/docs/");
    const page = site.render("/foo/class-Public");
    expect(page.body).toContain(
      'href="/example/foo@1.0/docs/foo/library-summary"'
    );
    expect(page.canonical).toBe(
      "https://pkg.toit.io/example/foo@1.0/docs/foo/class-Public"
    );
    expect(site.redirects["/"]).toBe("/foo/library-summary");
    expect(site.paths).not.toContain("/");
  });
});
