import { afterAll, beforeEach } from "bun:test";
import { Window } from "happy-dom";
import { setCurrentLocale } from "../src/lib/i18n";

// Base UI chooses its layout hook at import time, before individual tests run.
const dom = new Window({ url: "http://localhost" });

const globals = {
  cancelAnimationFrame: dom.cancelAnimationFrame.bind(dom),
  DOMRect: dom.DOMRect,
  DocumentFragment: dom.DocumentFragment,
  document: dom.document,
  Element: dom.Element,
  getComputedStyle: dom.getComputedStyle.bind(dom),
  HTMLElement: dom.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
  KeyboardEvent: dom.KeyboardEvent,
  localStorage: dom.localStorage,
  MouseEvent: dom.MouseEvent,
  MutationObserver: dom.MutationObserver,
  Node: dom.Node,
  navigator: dom.navigator,
  ResizeObserver: dom.ResizeObserver,
  requestAnimationFrame: dom.requestAnimationFrame.bind(dom),
  window: dom,
};

const originals = new Map(
  Object.keys(globals).map((key) => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key),
  ])
);

for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value,
    writable: true,
  });
}

// Tests assert English text. The app defaults to Indonesian; a test that
// checks Indonesian sets the locale itself.
dom.localStorage.setItem("airin-locale", "en");

// A test that switches the language must not leak it into the next one.
beforeEach(() => {
  dom.localStorage.setItem("airin-locale", "en");
  dom.document.documentElement.lang = "en";
  setCurrentLocale("en");
});

afterAll(() => {
  dom.happyDOM.abort();

  for (const [key, descriptor] of originals) {
    if (descriptor) {
      Object.defineProperty(globalThis, key, descriptor);
    } else {
      Reflect.deleteProperty(globalThis, key);
    }
  }
});
