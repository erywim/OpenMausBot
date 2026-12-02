// @vitest-environment happy-dom
// The Open at login card against a fake preload bridge: the main switch, and the background start it adds while on.
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setLocale } from "@/lib/i18n";
import { OpenAtLoginRow } from "./OpenAtLoginRow";

type LoginState = { available: boolean; on: boolean; startHidden?: boolean };

let host: HTMLDivElement;
let root: Root;
const switches = () => [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
const loginState = (over: Partial<LoginState> = {}): LoginState => ({ available: true, on: true, startHidden: false, ...over });

function bridgeFor(initial: LoginState, { withHidden = true } = {}) {
  let current = initial;
  const bridge = {
    state: vi.fn(async () => current),
    set: vi.fn(async (on: boolean) => (current = { ...current, on })),
    ...(withHidden ? { setStartHidden: vi.fn(async (on: boolean) => (current = { ...current, startHidden: on })) } : {}),
  };
  (globalThis as { ogb?: unknown }).ogb = { openAtLogin: bridge };
  return bridge;
}

const show = async (initial: LoginState, options?: { withHidden?: boolean }) => {
  const bridge = bridgeFor(initial, options);
  flushSync(() => root.render(createElement(OpenAtLoginRow)));
  await vi.waitFor(() => expect(host.textContent).toContain("Open at login"));
  return bridge;
};

beforeEach(() => {
  setLocale("en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  delete (globalThis as { ogb?: unknown }).ogb;
});

describe("Open at login", () => {
  it("adds a background start while Open at login is on", async () => {
    const bridge = await show(loginState());
    const [main, background] = switches();
    expect(main!.getAttribute("aria-checked")).toBe("true");
    expect(background!.getAttribute("aria-label")).toBe("Start in the background");
    expect(background!.getAttribute("aria-checked")).toBe("false");
    flushSync(() => background!.click());
    expect(bridge.setStartHidden).toHaveBeenCalledWith(true);
    await vi.waitFor(() => expect(switches()[1]!.getAttribute("aria-checked")).toBe("true"));
  });

  it("hides the background start while Open at login is off", async () => {
    await show(loginState({ on: false }));
    expect(switches()).toHaveLength(1);
  });

  it("draws no background switch against an older app that has no way to set it", async () => {
    await show(loginState(), { withHidden: false });
    expect(switches()).toHaveLength(1);
  });

  it("shows nothing where the app cannot add a login item", () => {
    bridgeFor(loginState({ available: false }));
    flushSync(() => root.render(createElement(OpenAtLoginRow)));
    expect(host.textContent).toBe("");
  });
});
