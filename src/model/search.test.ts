// Copyright (C) 2026 Toit contributors.
// Use of this source code is governed by an MIT-style license that can be
// found in the LICENSE file.

import { expect } from "@jest/globals";
import { ToitClass, ToitFunction, ToitLibraries } from "../generator/doc";
import { modelFrom } from "../generator/convert";
import { flatten } from "./search";

function method(name: string): ToitFunction {
  return {
    object_type: "function",
    name: name,
    parameters: [],
    return_type: { object_type: "reference", is_none: true },
    toitdoc: null,
    is_inherited: false,
    shape: {
      object_type: "shape",
      arity: 0,
      total_block_count: 0,
      named_block_count: 0,
      names: [],
    },
  } as unknown as ToitFunction;
}

function klass(kind: string, name: string, members: object): ToitClass {
  return {
    object_type: "class",
    name: name,
    kind: kind,
    toitdoc: null,
    interfaces: [],
    mixins: [],
    structure: {
      statics: [],
      constructors: [],
      factories: [],
      fields: [],
      methods: [],
      ...members,
    },
  } as unknown as ToitClass;
}

describe("search", () => {
  it("links every method to its own documentation", () => {
    const module = {
      object_type: "module",
      name: "foo.toit",
      classes: [
        klass("class", "C", {
          statics: [method("c-static")],
          methods: [method("c-method")],
        }),
      ],
      interfaces: [
        klass("interface", "I", {
          methods: [method("i-method-1"), method("i-method-2")],
        }),
      ],
      mixins: [klass("mixin", "M", { methods: [method("m-method")] })],
      functions: [method("fun")],
      globals: [],
      export_classes: [],
      export_interfaces: [],
      export_mixins: [],
      export_functions: [],
      export_globals: [],
      category: "misc",
    };
    const libraries = {
      foo: {
        object_type: "library",
        name: "foo",
        path: [],
        libraries: {},
        modules: { "foo.toit": module },
        category: "misc",
      },
    } as unknown as ToitLibraries;

    const model = flatten(modelFrom(libraries, undefined, undefined, undefined));
    const urls = [...model.methods, ...model.functions].map((entry) => [
      entry.name,
      decodeURIComponent(entry.url),
    ]);
    expect(Object.fromEntries(urls)).toEqual({
      "c-static": "/foo/class-C#c-static(0,0,0,)",
      "c-method": "/foo/class-C#c-method(0,0,0,)",
      "i-method-1": "/foo/class-I#i-method-1(0,0,0,)",
      "i-method-2": "/foo/class-I#i-method-2(0,0,0,)",
      "m-method": "/foo/class-M#m-method(0,0,0,)",
      fun: "/foo/library-summary#fun(0,0,0,)",
    });
  });
});
