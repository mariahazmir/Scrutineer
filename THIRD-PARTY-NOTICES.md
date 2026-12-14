# Third-party notices

Scrutineer's own code is under the [MIT licence](LICENSE). The app also ships, or the repository
contains, code and fonts by others under their own licences, listed here. Each package's full
licence text is in its folder under `node_modules/` after `npm install`.

## In the repository

| Files             | From                                                  | Licence                                                                                                      |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `build/.specify/` | [GitHub Spec Kit](https://github.com/github/spec-kit) | MIT, copyright GitHub, Inc. ([text](build/.specify/LICENSE)). `memory/constitution.md` is this project's own |

## In the deployed app

The custom UI bundles (`ui/admin/dist`, `ui/panel/dist`) contain the packages below, found from
the bundles' source maps on 14 Dec 2026. The back end (`src/`) adds `fflate`, React and the
Forge packages.

| Packages                                                                                                                                                                                                                                                                | Licence                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Atlassian Design System: 46 `@atlaskit/*` packages (button, form, select, tabs, icon, tokens, primitives and their helpers) and `@compiled/react`                                                                                                                       | Apache-2.0, copyright Atlassian                                                                                             |
| React, React DOM, scheduler, react-is, prop-types                                                                                                                                                                                                                       | MIT, copyright Facebook, Inc. and its affiliates                                                                            |
| [fflate](https://github.com/101arrowz/fflate) (reads .docx drafts in the back end)                                                                                                                                                                                      | MIT, copyright Arjun Barrett                                                                                                |
| Emotion (`@emotion/*`, stylis), Floating UI, Popper (`@popperjs/core`, react-popper), `@babel/runtime`, lodash, memoize-one, raf-schd, css-box-model, bind-event-listener, eventemitter3, hash-wasm, iframe-resizer 4, react-fast-compare, tiny-invariant, use-memo-one | MIT, copyright their authors                                                                                                |
| hoist-non-react-statics                                                                                                                                                                                                                                                 | BSD-3-Clause, copyright Yahoo! Inc.                                                                                         |
| `@statsig/client-core`, `@statsig/js-client`                                                                                                                                                                                                                            | ISC, copyright Statsig, Inc.                                                                                                |
| tslib                                                                                                                                                                                                                                                                   | 0BSD, copyright Microsoft Corporation                                                                                       |
| `@forge/bridge`, `@forge/api`, `@forge/kvs`, `@forge/react`, `@forge/resolver` and their helpers                                                                                                                                                                        | Atlassian Developer Terms (see each package's `LICENSE.txt`)                                                                |
| [Inter](https://rsms.me/inter/) font, via `@fontsource-variable/inter`                                                                                                                                                                                                  | SIL Open Font License 1.1, copyright The Inter Project Authors. The licence ships next to the UI as `Inter-OFL-LICENSE.txt` |

Apache-2.0 requires that a copy of the licence goes with the code; it is at
<https://www.apache.org/licenses/LICENSE-2.0> and in each `@atlaskit` package folder. No
`@atlaskit` package ships a NOTICE file.

## Tools used to build it, not shipped

TypeScript, Vite, Vitest, ESLint and Prettier (development dependencies, see `package.json`).
