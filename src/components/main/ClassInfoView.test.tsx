// Copyright (C) 2026 Toit contributors.
// Use of this source code is governed by an MIT-style license that can be
// found in the LICENSE file.

import { expect } from "@jest/globals";
import { act, render, screen } from "@testing-library/react";
import { createMemoryHistory } from "history";
import { Provider } from "react-redux";
import { Route, Router } from "react-router-dom";
import { createStore } from "redux";
import { theme } from "../../assets/theme";
import { Class, CLASS_KIND_CLASS, Libraries } from "../../model/model";
import ThemeProvider from "../ThemeProvider";
import ClassInfoView from "./ClassInfoView";

function klass(name: string, members: object): Class {
  return {
    name: name,
    id: { name: name, libraryRef: { name: "foo", baseUrl: "", path: ["foo"] } },
    kind: CLASS_KIND_CLASS,
    interfaces: [],
    mixins: [],
    fields: [],
    constructors: [],
    statics: [],
    methods: [],
    ...members,
  } as unknown as Class;
}

function member(name: string): object {
  return { name: name, parameters: [], returnType: { isNone: true } };
}

test("the overview of a class is shown after coming from another class", () => {
  const libraries = {
    foo: {
      name: "foo",
      libraries: {},
      classes: {
        A: klass("A", { constructors: [member("constructor")] }),
        B: klass("B", { methods: [member("b-method")] }),
      },
      exportedClasses: {},
      interfaces: {},
      exportedInterfaces: {},
      mixins: {},
      exportedMixins: {},
    },
  } as unknown as Libraries;
  const history = createMemoryHistory({ initialEntries: ["/foo/class-A"] });
  render(
    <Provider store={createStore(() => ({ doc: { libraries } }))}>
      <ThemeProvider theme={theme}>
        <Router history={history}>
          <Route
            path="/:libraryName+/class-:className"
            render={(props) => <ClassInfoView {...props} libraries={libraries} />}
          />
        </Router>
      </ThemeProvider>
    </Provider>
  );
  expect(screen.getByRole("table", { name: "Constructors" })).toBeTruthy();
  act(() => history.push("/foo/class-B"));
  expect(screen.getByRole("table", { name: "Methods" })).toBeTruthy();
});
